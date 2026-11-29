import { api } from './api';
import { auth } from './firebase';
import {
  base64ToFloat32Pcm,
  buildLiveWebSocketUrl,
  classifyLiveMediaError,
  computeRmsLevel,
  downsampleFloat32ToInt16,
  INPUT_SAMPLE_RATE,
  int16ToBase64,
  OUTPUT_SAMPLE_RATE,
} from './liveAudio';
import type { LanguageCode, ParsedCommand } from './types';

export type LiveVoiceState =
  | 'idle'
  | 'connecting'
  | 'listening'
  | 'thinking'
  | 'speaking'
  | 'reconnecting'
  | 'error';

export interface LiveSessionCallbacks {
  onStateChange: (state: LiveVoiceState) => void;
  onAudioLevel: (level: number, source: 'mic' | 'ai') => void;
  onMicAudioConfirmed: () => void;
  onInputTranscript: (chunk: string) => void;
  onOutputTranscript: (chunk: string) => void;
  onTurnComplete: () => void;
  onInterrupted: () => void;
  onPendingAction: (command: ParsedCommand) => void;
  onToolActivity: (toolName: string) => void;
  onSessionMeta: (meta: { model: string; voice: string }) => void;
  onError: (message: string) => void;
}

interface ServerLiveEvent {
  type:
    | 'session_ready'
    | 'audio'
    | 'input_transcript'
    | 'output_transcript'
    | 'interrupted'
    | 'turn_complete'
    | 'tool_status'
    | 'pending_action'
    | 'session_closed'
    | 'error'
    | 'pong';
  data?: string;
  text?: string;
  model?: string;
  voice?: string;
  tool?: string;
  command?: ParsedCommand;
  message?: string;
  reason?: string;
  code?: string;
}

const MAX_RECONNECT_ATTEMPTS = 2;

export class LiveVoiceController {
  private shopId: string;
  private language: LanguageCode;
  private callbacks: LiveSessionCallbacks;

  private ws: WebSocket | null = null;
  private mediaStream: MediaStream | null = null;
  private inputCtx: AudioContext | null = null;
  private outputCtx: AudioContext | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private muteGainNode: GainNode | null = null;

  private activeSources = new Set<AudioBufferSourceNode>();
  private nextStartTime = 0;

  private running = false;
  private intentionallyStopped = false;
  private micMuted = false;
  private speakerMuted = false;
  private micConfirmed = false;
  private isAiSpeaking = false;
  private reconnectAttempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeatTimer: ReturnType<typeof setInterval> | null = null;

  constructor(
    shopId: string,
    language: LanguageCode,
    callbacks: LiveSessionCallbacks,
  ) {
    this.shopId = shopId;
    this.language = language;
    this.callbacks = callbacks;
  }

  isRunning(): boolean {
    return this.running;
  }

  setMicMuted(muted: boolean): void {
    this.micMuted = muted;
    if (muted) {
      this.callbacks.onAudioLevel(0, 'mic');
      this.sendJson({ type: 'audio_stream_end' });
    }
  }

  setSpeakerMuted(muted: boolean): void {
    this.speakerMuted = muted;
    if (muted) {
      this.stopAllPlayback();
    }
  }

  sendTextMessage(text: string): boolean {
    const clean = text.trim();
    if (!clean || !this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return false;
    }
    this.stopAllPlayback();
    this.callbacks.onStateChange('thinking');
    this.sendJson({ type: 'text', text: clean });
    return true;
  }

  notifyActionConfirmed(summary: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.sendJson({ type: 'action_confirmed', summary });
  }

  async start(): Promise<void> {
    if (this.running) return;
    this.running = true;
    this.intentionallyStopped = false;
    this.micConfirmed = false;
    this.reconnectAttempts = 0;
    this.callbacks.onStateChange('connecting');

    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      this.failAndCleanup(
        'You are currently offline. Live Gemini voice needs an internet connection — you can still type commands to save offline.',
      );
      return;
    }

    if (
      typeof window === 'undefined' ||
      !window.isSecureContext ||
      !navigator.mediaDevices?.getUserMedia
    ) {
      this.failAndCleanup(
        'Live microphone streaming requires HTTPS or localhost in a modern browser. Use Type Instead below.',
      );
      return;
    }

    // 1. Acquire real microphone permission & stream ONLY after user tap
    try {
      this.mediaStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      });
    } catch (err) {
      const classified = classifyLiveMediaError(err);
      this.failAndCleanup(classified.message);
      return;
    }

    if (this.intentionallyStopped) {
      this.cleanupAllResources();
      return;
    }

    // 2. Initialize separate 16kHz input and 24kHz output AudioContexts (per Gemini Live spec)
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;

      this.inputCtx = new AudioCtx({ sampleRate: INPUT_SAMPLE_RATE });
      this.outputCtx = new AudioCtx({ sampleRate: OUTPUT_SAMPLE_RATE });

      if (this.inputCtx.state === 'suspended') {
        await this.inputCtx.resume();
      }
      if (this.outputCtx.state === 'suspended') {
        await this.outputCtx.resume();
      }

      this.setupMicPipeline();
    } catch (err) {
      const classified = classifyLiveMediaError(err);
      this.failAndCleanup(classified.message);
      return;
    }

    // 3. Connect to secure backend WebSocket bridge with short-lived session ticket
    await this.openLiveSocket(false);
  }

  private setupMicPipeline(): void {
    if (!this.inputCtx || !this.mediaStream) return;

    this.sourceNode = this.inputCtx.createMediaStreamSource(this.mediaStream);
    this.processorNode = this.inputCtx.createScriptProcessor(4096, 1, 1);

    // Connect through a zero-gain node so mic audio never echoes into speakers
    this.muteGainNode = this.inputCtx.createGain();
    this.muteGainNode.gain.value = 0;

    this.processorNode.onaudioprocess = (event: AudioProcessingEvent) => {
      if (!this.running || this.intentionallyStopped) return;
      const inputBuffer = event.inputBuffer.getChannelData(0);

      // Verify real microphone samples arrived before claiming active mic
      if (!this.micConfirmed) {
        for (let i = 0; i < inputBuffer.length; i += 1) {
          if (Math.abs(inputBuffer[i]) > 0.0001) {
            this.micConfirmed = true;
            this.callbacks.onMicAudioConfirmed();
            break;
          }
        }
      }

      if (this.micMuted) {
        this.callbacks.onAudioLevel(0, 'mic');
        return;
      }

      const rms = computeRmsLevel(inputBuffer);
      if (!this.isAiSpeaking) {
        this.callbacks.onAudioLevel(rms, 'mic');
      }

      if (this.ws && this.ws.readyState === WebSocket.OPEN) {
        const pcm16 = downsampleFloat32ToInt16(
          inputBuffer,
          this.inputCtx?.sampleRate ?? INPUT_SAMPLE_RATE,
          INPUT_SAMPLE_RATE,
        );
        const base64 = int16ToBase64(pcm16);
        this.sendJson({ type: 'audio', data: base64 });
      }
    };

    this.sourceNode.connect(this.processorNode);
    this.processorNode.connect(this.muteGainNode);
    this.muteGainNode.connect(this.inputCtx.destination);
  }

  private async openLiveSocket(isReconnect: boolean): Promise<void> {
    if (this.intentionallyStopped) return;
    if (isReconnect) {
      this.callbacks.onStateChange('reconnecting');
    }

    try {
      const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
      const session = await api.createLiveSession(
        this.shopId,
        this.language,
        idToken,
      );

      if (this.intentionallyStopped) return;

      const wsUrl = buildLiveWebSocketUrl(
        window.location,
        session.wsPath,
        session.ticket,
      );

      const ws = new WebSocket(wsUrl);
      this.ws = ws;

      ws.onopen = () => {
        if (this.intentionallyStopped) {
          ws.close();
          return;
        }
        this.reconnectAttempts = 0;
        this.startHeartbeat();
      };

      ws.onmessage = (ev) => {
        if (this.intentionallyStopped) return;
        try {
          const msg = JSON.parse(String(ev.data)) as ServerLiveEvent;
          this.handleServerEvent(msg);
        } catch {
          // Ignore malformed JSON frames
        }
      };

      ws.onerror = () => {
        // Let onclose handle reconnection or error transition cleanly
      };

      ws.onclose = (closeEvent) => {
        this.stopHeartbeat();
        if (this.ws === ws) {
          this.ws = null;
        }
        if (this.intentionallyStopped) {
          return;
        }

        // Non-recoverable auth/config errors: do not auto-retry
        if (
          closeEvent.code === 4401 ||
          closeEvent.code === 4503 ||
          closeEvent.code === 4404 ||
          closeEvent.code === 1000
        ) {
          if (closeEvent.code === 1000 && this.running) {
            this.stop();
          }
          return;
        }

        // Unexpected drop while online: attempt automatic reconnection
        if (
          this.running &&
          navigator.onLine !== false &&
          this.reconnectAttempts < MAX_RECONNECT_ATTEMPTS
        ) {
          this.reconnectAttempts += 1;
          const delayMs = this.reconnectAttempts * 1200;
          this.callbacks.onStateChange('reconnecting');
          this.reconnectTimer = setTimeout(() => {
            void this.openLiveSocket(true);
          }, delayMs);
          return;
        }

        this.failAndCleanup(
          navigator.onLine === false
            ? 'Internet connection lost. Live voice paused — tap the mic to reconnect once online.'
            : 'Connection to Gemini Live dropped. Please tap the mic button to reconnect.',
        );
      };
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Could not start Gemini Live session. Please try again.';
      this.failAndCleanup(msg);
    }
  }

  private handleServerEvent(msg: ServerLiveEvent): void {
    switch (msg.type) {
      case 'session_ready':
        this.callbacks.onSessionMeta({
          model: msg.model || 'gemini-3.8-live',
          voice: msg.voice || 'Kore',
        });
        this.callbacks.onStateChange('listening');
        break;

      case 'input_transcript':
        if (msg.text) {
          this.callbacks.onInputTranscript(msg.text);
        }
        break;

      case 'output_transcript':
        if (msg.text) {
          this.callbacks.onOutputTranscript(msg.text);
        }
        break;

      case 'tool_status':
        if (msg.tool) {
          this.callbacks.onStateChange('thinking');
          this.callbacks.onToolActivity(msg.tool);
        }
        break;

      case 'pending_action':
        if (msg.command) {
          this.callbacks.onPendingAction(msg.command);
        }
        break;

      case 'audio':
        if (msg.data) {
          this.isAiSpeaking = true;
          this.callbacks.onStateChange('speaking');
          if (!this.speakerMuted) {
            this.scheduleOutputAudioChunk(msg.data);
          }
        }
        break;

      case 'interrupted':
        // Immediately stop AI playback on user barge-in
        this.stopAllPlayback();
        this.callbacks.onInterrupted();
        this.callbacks.onStateChange('listening');
        break;

      case 'turn_complete':
        this.callbacks.onTurnComplete();
        if (this.activeSources.size === 0) {
          this.isAiSpeaking = false;
          this.callbacks.onAudioLevel(0, 'ai');
          if (this.running) {
            this.callbacks.onStateChange('listening');
          }
        }
        break;

      case 'error':
        this.failAndCleanup(
          msg.message || 'Gemini Live returned an error. Please retry.',
        );
        break;

      case 'session_closed':
        if (this.running && !this.intentionallyStopped) {
          this.stop();
        }
        break;

      case 'pong':
      default:
        break;
    }
  }

  private scheduleOutputAudioChunk(base64Pcm: string): void {
    if (!this.outputCtx) return;

    const float32 = base64ToFloat32Pcm(base64Pcm);
    if (float32.length === 0) return;

    const rms = computeRmsLevel(float32);
    this.callbacks.onAudioLevel(rms, 'ai');

    const audioBuffer = this.outputCtx.createBuffer(
      1,
      float32.length,
      OUTPUT_SAMPLE_RATE,
    );
    audioBuffer.copyToChannel(float32 as Float32Array<ArrayBuffer>, 0);

    const source = this.outputCtx.createBufferSource();
    source.buffer = audioBuffer;
    source.connect(this.outputCtx.destination);

    const now = this.outputCtx.currentTime;
    const startAt = Math.max(now + 0.015, this.nextStartTime);
    this.nextStartTime = startAt + audioBuffer.duration;

    this.activeSources.add(source);
    source.onended = () => {
      this.activeSources.delete(source);
      if (this.activeSources.size === 0) {
        this.isAiSpeaking = false;
        this.callbacks.onAudioLevel(0, 'ai');
        if (this.running && !this.intentionallyStopped) {
          this.callbacks.onStateChange('listening');
        }
      }
    };

    try {
      source.start(startAt);
    } catch {
      this.activeSources.delete(source);
    }
  }

  private stopAllPlayback(): void {
    for (const src of this.activeSources) {
      try {
        src.onended = null;
        src.stop();
        src.disconnect();
      } catch {
        // Ignore already-stopped nodes
      }
    }
    this.activeSources.clear();
    this.nextStartTime = 0;
    this.isAiSpeaking = false;
    this.callbacks.onAudioLevel(0, 'ai');
  }

  private startHeartbeat(): void {
    this.stopHeartbeat();
    this.heartbeatTimer = setInterval(() => {
      this.sendJson({ type: 'ping' });
    }, 20_000);
  }

  private stopHeartbeat(): void {
    if (this.heartbeatTimer) {
      clearInterval(this.heartbeatTimer);
      this.heartbeatTimer = null;
    }
  }

  private sendJson(payload: Record<string, unknown>): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  private failAndCleanup(message: string): void {
    this.intentionallyStopped = true;
    this.running = false;
    this.cleanupAllResources();
    this.callbacks.onError(message);
    this.callbacks.onStateChange('error');
  }

  stop(): void {
    this.intentionallyStopped = true;
    this.running = false;
    this.cleanupAllResources();
    this.callbacks.onAudioLevel(0, 'mic');
    this.callbacks.onStateChange('idle');
  }

  private cleanupAllResources(): void {
    this.stopHeartbeat();
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }

    this.stopAllPlayback();

    if (this.processorNode) {
      this.processorNode.onaudioprocess = null;
      try {
        this.processorNode.disconnect();
      } catch {
        // Ignore
      }
      this.processorNode = null;
    }

    if (this.sourceNode) {
      try {
        this.sourceNode.disconnect();
      } catch {
        // Ignore
      }
      this.sourceNode = null;
    }

    if (this.muteGainNode) {
      try {
        this.muteGainNode.disconnect();
      } catch {
        // Ignore
      }
      this.muteGainNode = null;
    }

    if (this.mediaStream) {
      for (const track of this.mediaStream.getTracks()) {
        track.stop();
      }
      this.mediaStream = null;
    }

    if (this.inputCtx) {
      void this.inputCtx.close().catch(() => {});
      this.inputCtx = null;
    }

    if (this.outputCtx) {
      void this.outputCtx.close().catch(() => {});
      this.outputCtx = null;
    }

    if (this.ws) {
      try {
        if (
          this.ws.readyState === WebSocket.OPEN ||
          this.ws.readyState === WebSocket.CONNECTING
        ) {
          this.ws.close(1000, 'Ended by user');
        }
      } catch {
        // Ignore
      }
      this.ws = null;
    }
  }
}

/**
 * Helper to convert a recorded audio Blob into base64 and transcribe via gemini-3.5-transcribe.
 */
export async function transcribeBlobWithGemini(
  shopId: string,
  blob: Blob,
  language: LanguageCode,
): Promise<{ transcript: string; model: string }> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  const audioBase64 = btoa(binary);
  const idToken = auth.currentUser ? await auth.currentUser.getIdToken() : null;
  return api.transcribeAudio(
    shopId,
    {
      audioBase64,
      mimeType: blob.type || 'audio/webm',
      language,
    },
    idToken,
  );
}
