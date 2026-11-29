import type http from 'node:http';
import { GoogleGenAI, Modality, type LiveServerMessage } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import type { LanguageCode, Product } from '../src/lib/types';
import { consumeLiveSessionTicket } from './authVerify';
import type { AwaazDatabase } from './db';
import {
  buildShopkeeperSystemInstruction,
  buildTranscriptionPrompt,
  executeShopkeeperTool,
  LIVE_AUDIO_MODEL,
  LIVE_VOICE_NAME,
  SHOPKEEPER_LIVE_TOOLS,
  TRANSCRIBE_MODEL,
} from './livePrompt';

export function createServerGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.',
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function isGeminiConfigured(): boolean {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  return Boolean(apiKey && apiKey !== 'MY_GEMINI_API_KEY');
}

/**
 * Dedicated high-accuracy audio transcription powered by gemini-3.5-transcribe.
 */
export async function transcribeAudioWithGemini(input: {
  audioBase64: string;
  mimeType: string;
  language: LanguageCode;
  catalog: Product[];
}): Promise<{ transcript: string; model: string }> {
  const ai = createServerGeminiClient();
  const safeMime = /^audio\/[a-zA-Z0-9.+-]+(?:;\s*codecs=[a-zA-Z0-9.,_-]+)?$/.test(
    input.mimeType.trim(),
  )
    ? input.mimeType.trim().split(';')[0]
    : 'audio/webm';

  const prompt = buildTranscriptionPrompt(input.language, input.catalog);

  const response = await ai.models.generateContent({
    model: TRANSCRIBE_MODEL,
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: safeMime,
            data: input.audioBase64,
          },
        },
        { text: prompt },
      ],
    },
  });

  const transcript = (response.text ?? '').trim();
  return {
    transcript,
    model: TRANSCRIBE_MODEL,
  };
}

interface ClientLiveMessage {
  type: 'audio' | 'audio_stream_end' | 'text' | 'action_confirmed' | 'ping';
  data?: string;
  text?: string;
  summary?: string;
}

function sendJsonSafe(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

/**
 * Attaches the real-time Gemini Live WebSocket bridge at /api/live-voice on
 * the existing HTTP server using noServer mode so it never conflicts with Vite.
 */
export function attachLiveVoiceWebSocket(
  httpServer: http.Server,
  db: AwaazDatabase,
): WebSocketServer {
  const wss = new WebSocketServer({
    noServer: true,
    maxPayload: 2 * 1024 * 1024, // 2 MB frame safety cap
  });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const host = req.headers.host || 'localhost:3000';
      const url = new URL(req.url || '/', `http://${host}`);
      if (url.pathname !== '/api/live-voice') {
        return; // Let other upgrade listeners handle non-live paths
      }

      wss.handleUpgrade(req, socket, head, (ws) => {
        wss.emit('connection', ws, req, url);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', async (clientWs: WebSocket, _req: http.IncomingMessage, url: URL) => {
    const ticketToken = url.searchParams.get('ticket') || '';
    const ticket = consumeLiveSessionTicket(ticketToken);

    if (!ticket) {
      sendJsonSafe(clientWs, {
        type: 'error',
        code: 'INVALID_SESSION_TICKET',
        message: 'Live voice session expired or unauthorized. Please tap the mic to reconnect.',
      });
      clientWs.close(4401, 'Unauthorized');
      return;
    }

    if (!isGeminiConfigured()) {
      sendJsonSafe(clientWs, {
        type: 'error',
        code: 'GEMINI_NOT_CONFIGURED',
        message:
          'Gemini API key is not configured on the server. Please configure GEMINI_API_KEY in Settings > Secrets.',
      });
      clientWs.close(4503, 'Gemini API key missing');
      return;
    }

    let snapshot;
    try {
      snapshot = db.getShopSnapshot(ticket.shopId);
    } catch {
      sendJsonSafe(clientWs, {
        type: 'error',
        code: 'SHOP_NOT_READY',
        message: 'Could not load your shop data for the voice session. Please retry.',
      });
      clientWs.close(4404, 'Shop not found');
      return;
    }

    let closed = false;
    let liveSession: Awaited<ReturnType<GoogleGenAI['live']['connect']>> | null = null;
    const pendingClientMessages: ClientLiveMessage[] = [];

    const cleanup = () => {
      if (closed) return;
      closed = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
      liveSession = null;
    };

    const forwardToGemini = (msg: ClientLiveMessage) => {
      if (!liveSession || closed) return;
      try {
        if (msg.type === 'audio' && typeof msg.data === 'string' && msg.data.length > 0) {
          liveSession.sendRealtimeInput({
            audio: {
              data: msg.data,
              mimeType: 'audio/pcm;rate=16000',
            },
          });
        } else if (msg.type === 'audio_stream_end') {
          liveSession.sendRealtimeInput({ audioStreamEnd: true });
        } else if (msg.type === 'text' && typeof msg.text === 'string' && msg.text.trim()) {
          liveSession.sendClientContent({
            turns: [{ role: 'user', parts: [{ text: msg.text.trim().slice(0, 1500) }] }],
            turnComplete: true,
          });
        } else if (
          msg.type === 'action_confirmed' &&
          typeof msg.summary === 'string' &&
          msg.summary.trim()
        ) {
          liveSession.sendClientContent({
            turns: [
              {
                role: 'user',
                parts: [
                  {
                    text: `[System update: The shopkeeper just confirmed and saved the record: ${msg.summary.trim()}. Acknowledge briefly in their language and ask if they need anything else.]`,
                  },
                ],
              },
            ],
            turnComplete: true,
          });
        }
      } catch (err) {
        sendJsonSafe(clientWs, {
          type: 'error',
          code: 'STREAM_FORWARD_FAILED',
          message:
            err instanceof Error
              ? err.message
              : 'Failed to stream audio to Gemini Live.',
        });
      }
    };

    clientWs.on('message', (raw) => {
      try {
        const parsed = JSON.parse(raw.toString()) as ClientLiveMessage;
        if (parsed.type === 'ping') {
          sendJsonSafe(clientWs, { type: 'pong' });
          return;
        }
        if (!liveSession) {
          // Buffer brief audio/text frames while Gemini Live finishes handshake
          if (pendingClientMessages.length < 40) {
            pendingClientMessages.push(parsed);
          }
          return;
        }
        forwardToGemini(parsed);
      } catch {
        // Ignore malformed client frames
      }
    });

    clientWs.on('close', cleanup);
    clientWs.on('error', cleanup);

    try {
      const ai = createServerGeminiClient();
      const systemInstruction = buildShopkeeperSystemInstruction(
        snapshot,
        ticket.language,
      );

      liveSession = await ai.live.connect({
        model: LIVE_AUDIO_MODEL,
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: LIVE_VOICE_NAME },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          tools: [{ functionDeclarations: SHOPKEEPER_LIVE_TOOLS }],
          systemInstruction,
        },
        callbacks: {
          onopen: () => {
            if (closed) return;
            sendJsonSafe(clientWs, {
              type: 'session_ready',
              model: LIVE_AUDIO_MODEL,
              voice: LIVE_VOICE_NAME,
              language: ticket.language,
            });
          },
          onmessage: (message: LiveServerMessage) => {
            if (closed) return;
            const serverContent = message.serverContent;

            // Real-time user input transcription from Gemini Live
            if (serverContent?.inputTranscription?.text) {
              sendJsonSafe(clientWs, {
                type: 'input_transcript',
                text: serverContent.inputTranscription.text,
              });
            }

            // Real-time AI spoken output transcription
            if (serverContent?.outputTranscription?.text) {
              sendJsonSafe(clientWs, {
                type: 'output_transcript',
                text: serverContent.outputTranscription.text,
              });
            }

            // Native 24kHz PCM audio output chunks
            const parts = serverContent?.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                sendJsonSafe(clientWs, {
                  type: 'audio',
                  data: part.inlineData.data,
                  mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                });
              }
            }

            // Interruption / barge-in signal — client must stop playback immediately
            if (serverContent?.interrupted) {
              sendJsonSafe(clientWs, { type: 'interrupted' });
            }

            if (serverContent?.turnComplete) {
              sendJsonSafe(clientWs, { type: 'turn_complete' });
            }

            // Server-side shopkeeper tool execution (strictly scoped to ticket.shopId)
            const functionCalls = message.toolCall?.functionCalls ?? [];
            if (functionCalls.length > 0 && liveSession) {
              const functionResponses = functionCalls.map((call) => {
                const callName = call.name || '';
                const callArgs =
                  call.args && typeof call.args === 'object'
                    ? (call.args as Record<string, unknown>)
                    : {};

                sendJsonSafe(clientWs, {
                  type: 'tool_status',
                  tool: callName,
                });

                try {
                  const outcome = executeShopkeeperTool(
                    db,
                    ticket.shopId,
                    ticket.language,
                    callName,
                    callArgs,
                  );
                  if (outcome.pendingCommand) {
                    sendJsonSafe(clientWs, {
                      type: 'pending_action',
                      command: outcome.pendingCommand,
                    });
                  }
                  return {
                    id: call.id,
                    name: callName,
                    response: outcome.response,
                  };
                } catch (err) {
                  return {
                    id: call.id,
                    name: callName,
                    response: {
                      error:
                        err instanceof Error
                          ? err.message
                          : 'Tool execution failed.',
                    },
                  };
                }
              });

              try {
                liveSession.sendToolResponse({ functionResponses });
              } catch (err) {
                sendJsonSafe(clientWs, {
                  type: 'error',
                  code: 'TOOL_RESPONSE_FAILED',
                  message:
                    err instanceof Error
                      ? err.message
                      : 'Failed to return shop data to Gemini Live.',
                });
              }
            }
          },
          onerror: (err) => {
            if (closed) return;
            const errMsg =
              err && typeof err === 'object' && 'message' in err
                ? String((err as { message?: unknown }).message)
                : 'Gemini Live connection encountered an error.';
            sendJsonSafe(clientWs, {
              type: 'error',
              code: 'GEMINI_LIVE_ERROR',
              message: errMsg,
            });
          },
          onclose: (event) => {
            if (closed) return;
            const reason =
              event && typeof event === 'object' && 'reason' in event
                ? String((event as { reason?: unknown }).reason || '')
                : '';
            sendJsonSafe(clientWs, {
              type: 'session_closed',
              reason: reason || 'Live voice session ended.',
            });
            cleanup();
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close(1000, 'Upstream closed');
            }
          },
        },
      });

      if (closed) {
        cleanup();
        return;
      }

      // Flush any buffered frames captured during handshake
      while (pendingClientMessages.length > 0) {
        const next = pendingClientMessages.shift();
        if (next) forwardToGemini(next);
      }
    } catch (err) {
      const message =
        err instanceof Error
          ? err.message
          : 'Could not connect to Gemini Live. Please verify GEMINI_API_KEY and network connection.';
      sendJsonSafe(clientWs, {
        type: 'error',
        code: 'GEMINI_CONNECT_FAILED',
        message,
      });
      cleanup();
      if (clientWs.readyState === WebSocket.OPEN) {
        clientWs.close(1011, 'Connect failed');
      }
    }
  });

  return wss;
}
