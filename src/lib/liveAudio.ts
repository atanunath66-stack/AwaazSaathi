export const INPUT_SAMPLE_RATE = 16000;
export const OUTPUT_SAMPLE_RATE = 24000;

/**
 * Downsamples mono Float32 PCM audio from any browser AudioContext sampleRate
 * (e.g. 48kHz, 44.1kHz, or 16kHz) into signed 16-bit little-endian PCM at targetSampleRate.
 */
export function downsampleFloat32ToInt16(
  input: Float32Array,
  inputSampleRate: number,
  targetSampleRate = INPUT_SAMPLE_RATE,
): Int16Array {
  if (input.length === 0) return new Int16Array(0);

  if (!Number.isFinite(inputSampleRate) || inputSampleRate <= 0) {
    inputSampleRate = targetSampleRate;
  }

  let outputFloat: Float32Array;
  if (Math.abs(inputSampleRate - targetSampleRate) < 1) {
    outputFloat = input;
  } else {
    const ratio = inputSampleRate / targetSampleRate;
    const newLength = Math.max(1, Math.round(input.length / ratio));
    outputFloat = new Float32Array(newLength);
    for (let i = 0; i < newLength; i += 1) {
      const srcIndex = i * ratio;
      const idx0 = Math.floor(srcIndex);
      const idx1 = Math.min(idx0 + 1, input.length - 1);
      const frac = srcIndex - idx0;
      outputFloat[i] = input[idx0] * (1 - frac) + input[idx1] * frac;
    }
  }

  const pcm16 = new Int16Array(outputFloat.length);
  for (let i = 0; i < outputFloat.length; i += 1) {
    const clamped = Math.max(-1, Math.min(1, outputFloat[i]));
    pcm16[i] = clamped < 0 ? Math.round(clamped * 0x8000) : Math.round(clamped * 0x7fff);
  }
  return pcm16;
}

/**
 * Encodes a 16-bit PCM Int16Array (little-endian bytes) into base64 safely in chunks.
 */
export function int16ToBase64(samples: Int16Array): string {
  const bytes = new Uint8Array(samples.buffer, samples.byteOffset, samples.byteLength);
  return uint8ToBase64(bytes);
}

export function uint8ToBase64(bytes: Uint8Array): string {
  if (bytes.length === 0) return '';
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength).toString('base64');
  }
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const sub = bytes.subarray(i, Math.min(i + chunkSize, bytes.length));
    binary += String.fromCharCode(...sub);
  }
  return btoa(binary);
}

/**
 * Decodes base64 raw 16-bit signed little-endian PCM (24kHz Gemini Live output)
 * directly into Float32 samples in [-1, 1].
 */
export function base64ToFloat32Pcm(base64: string): Float32Array {
  if (!base64) return new Float32Array(0);

  let bytes: Uint8Array;
  if (typeof Buffer !== 'undefined' && typeof atob === 'undefined') {
    const buf = Buffer.from(base64, 'base64');
    bytes = new Uint8Array(buf.buffer, buf.byteOffset, buf.byteLength);
  } else {
    const binary = atob(base64);
    bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
  }

  const sampleCount = Math.floor(bytes.byteLength / 2);
  const float32 = new Float32Array(sampleCount);
  const view = new DataView(bytes.buffer, bytes.byteOffset, sampleCount * 2);
  for (let i = 0; i < sampleCount; i += 1) {
    const int16 = view.getInt16(i * 2, true); // little-endian
    float32[i] = int16 / 32768;
  }
  return float32;
}

/**
 * Computes a normalized [0, 1] RMS audio amplitude for real waveform visualization
 * and genuine audio-activity verification.
 */
export function computeRmsLevel(samples: Float32Array): number {
  if (samples.length === 0) return 0;
  let sumSq = 0;
  for (let i = 0; i < samples.length; i += 1) {
    const s = samples[i];
    sumSq += s * s;
  }
  const rms = Math.sqrt(sumSq / samples.length);
  // Scale typical speech RMS (~0.01–0.25) smoothly into 0..1
  return Math.max(0, Math.min(1, rms * 4.2));
}

export function buildLiveWebSocketUrl(
  loc: { protocol: string; host: string },
  wsPath: string,
  ticket: string,
): string {
  const wsProto = loc.protocol === 'https:' ? 'wss:' : 'ws:';
  const cleanPath = wsPath.startsWith('/') ? wsPath : `/${wsPath}`;
  return `${wsProto}//${loc.host}${cleanPath}?ticket=${encodeURIComponent(ticket)}`;
}

export type LiveMediaErrorKind =
  | 'permission_denied'
  | 'no_microphone'
  | 'mic_busy'
  | 'insecure_context'
  | 'unsupported'
  | 'offline'
  | 'unknown';

export function classifyLiveMediaError(err: unknown): {
  kind: LiveMediaErrorKind;
  message: string;
} {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return {
      kind: 'offline',
      message:
        'No internet connection. Live voice AI requires an active connection — you can still type commands to save offline.',
    };
  }

  const name =
    typeof err === 'object' && err !== null && 'name' in err
      ? String((err as { name?: unknown }).name ?? '')
      : '';

  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return {
      kind: 'permission_denied',
      message:
        'Microphone permission was denied. Allow microphone access in your browser address bar and tap the mic button again.',
    };
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return {
      kind: 'no_microphone',
      message:
        'No microphone was detected on this device. Connect a microphone or use Type Instead below.',
    };
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return {
      kind: 'mic_busy',
      message:
        'Your microphone is currently in use by another app or tab. Close it and tap Retry.',
    };
  }

  const msg = err instanceof Error && err.message ? err.message : '';
  return {
    kind: 'unknown',
    message:
      msg || 'Could not start the microphone. Please check your device settings and retry.',
  };
}
