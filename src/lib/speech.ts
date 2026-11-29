import type { LanguageCode } from './types';
import { getLanguageOption, getSpeechLocale } from './i18n';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  0: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: SpeechRecognitionResultLike;
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

export interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

declare global {
  interface Window {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  }
}

export type SpeechErrorCategory =
  | 'permission_denied'
  | 'no_microphone'
  | 'no_speech'
  | 'network'
  | 'language_not_supported'
  | 'insecure_context'
  | 'unsupported'
  | 'aborted'
  | 'unknown';

export interface VoiceSupportInfo {
  ttsSupported: boolean;
  hasMatchingVoice: boolean;
  voiceName: string | null;
  voiceLang: string | null;
  targetLocale: string;
  totalBrowserVoices: number;
}

export interface SpeakResult {
  spoke: boolean;
  reason?: 'muted' | 'unsupported' | 'no_matching_voice' | 'empty' | 'error';
  voiceName?: string;
  voiceLang?: string;
}

export interface BrowserSpeechCapabilities {
  speechRecognitionSupported: boolean;
  isSecureContext: boolean;
  mediaDevicesSupported: boolean;
  speechSynthesisSupported: boolean;
  voicesCount: number;
  voicesByLang: Record<string, string[]>;
}

// Module-level voice cache populated synchronously and updated on voiceschanged
let cachedVoices: SpeechSynthesisVoice[] = [];
const voiceSubscribers = new Set<() => void>();
let voicesListenerAttached = false;

function refreshVoiceCache(): SpeechSynthesisVoice[] {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return [];
  }
  try {
    const loaded = window.speechSynthesis.getVoices();
    if (loaded.length > 0) {
      cachedVoices = loaded;
    }
    return cachedVoices.length > 0 ? cachedVoices : loaded;
  } catch {
    return [];
  }
}

export function initSpeechVoices(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  refreshVoiceCache();
  if (voicesListenerAttached) return;
  voicesListenerAttached = true;

  const handleVoicesChanged = () => {
    refreshVoiceCache();
    voiceSubscribers.forEach((cb) => cb());
  };

  if (typeof window.speechSynthesis.addEventListener === 'function') {
    window.speechSynthesis.addEventListener('voiceschanged', handleVoicesChanged);
  } else {
    window.speechSynthesis.onvoiceschanged = handleVoicesChanged;
  }
}

export function subscribeSpeechVoices(listener: () => void): () => void {
  initSpeechVoices();
  voiceSubscribers.add(listener);
  return () => {
    voiceSubscribers.delete(listener);
  };
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function isSecureOriginForMic(): boolean {
  if (typeof window === 'undefined') return false;
  if (window.isSecureContext) return true;
  const host = window.location.hostname;
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function classifySpeechError(errorCode: string): SpeechErrorCategory {
  switch (errorCode) {
    case 'not-allowed':
    case 'service-not-allowed':
      return 'permission_denied';
    case 'audio-capture':
      return 'no_microphone';
    case 'no-speech':
      return 'no_speech';
    case 'network':
      return 'network';
    case 'language-not-supported':
      return 'language_not_supported';
    case 'aborted':
      return 'aborted';
    default:
      return 'unknown';
  }
}

/**
 * Requests microphone permission ONLY when invoked by a user tap on the mic button.
 * Immediately releases the temporary stream tracks so SpeechRecognition can bind the mic cleanly.
 */
export async function ensureMicrophonePermission(): Promise<
  | { ok: true }
  | { ok: false; category: SpeechErrorCategory }
> {
  if (typeof window === 'undefined') {
    return { ok: false, category: 'unsupported' };
  }
  if (!isSecureOriginForMic()) {
    return { ok: false, category: 'insecure_context' };
  }
  if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
    // Allow SpeechRecognition to attempt permission directly if mediaDevices is absent
    return { ok: true };
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    stream.getTracks().forEach((track) => track.stop());
    return { ok: true };
  } catch (err) {
    const name = err instanceof Error ? err.name : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return { ok: false, category: 'permission_denied' };
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError' || name === 'NotReadableError') {
      return { ok: false, category: 'no_microphone' };
    }
    // Let SpeechRecognition proceed if getUserMedia threw an unexpected constraint error
    return { ok: true };
  }
}

export function createSpeechRecognizer(
  lang: LanguageCode,
  overrideLocale?: string,
): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!Ctor) return null;
  const recognition = new Ctor();
  recognition.lang = overrideLocale || getSpeechLocale(lang);
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.maxAlternatives = 3;
  return recognition;
}

/**
 * Pure voice selection helper (unit-testable).
 * Matches ONLY genuine voices for the selected language so we never mispronounce
 * Kannada/Hindi/Tamil/Telugu/Bengali with an unrelated English voice.
 */
export function selectBestVoiceForLanguage<
  V extends { lang: string; name: string; localService?: boolean },
>(voices: V[], lang: LanguageCode): V | null {
  if (voices.length === 0) return null;

  const opt = getLanguageOption(lang);
  const targetLocale = opt.speechLocale.toLowerCase();
  const baseLang = targetLocale.split('-')[0];

  const scoreVoice = (v: V): number => {
    const vLang = v.lang.toLowerCase().replace('_', '-');
    const vName = v.name.toLowerCase();

    if (lang === 'hinglish') {
      // Hinglish works best with hi-IN or en-IN Indian voices
      if (vLang === 'hi-in') return 100 + (vName.includes('google') ? 10 : 0);
      if (vLang === 'en-in') return 95 + (vName.includes('google') ? 10 : 0);
      if (vLang.startsWith('hi-')) return 80;
      if (vLang === 'hi') return 75;
      if (vLang.startsWith('en-')) return 50;
      return -1;
    }

    if (lang === 'english') {
      if (vLang === 'en-in') return 100 + (vName.includes('google') ? 10 : 0);
      if (vLang.startsWith('en-gb') || vLang.startsWith('en-us')) return 70;
      if (vLang === 'en' || vLang.startsWith('en-')) return 60;
      return -1;
    }

    // Strict matching for Indian regional languages (hi-IN, kn-IN, bn-IN, ta-IN, te-IN)
    if (vLang === targetLocale) return 100 + (vName.includes('google') ? 10 : 0);
    if (vLang === baseLang || vLang.startsWith(`${baseLang}-`)) {
      return 85 + (vName.includes('google') ? 10 : 0);
    }
    return -1;
  };

  let best: V | null = null;
  let bestScore = -1;
  for (const voice of voices) {
    const s = scoreVoice(voice);
    if (s > bestScore) {
      bestScore = s;
      best = voice;
    }
  }

  return bestScore > 0 ? best : null;
}

export function getVoiceSupportInfo(lang: LanguageCode): VoiceSupportInfo {
  const targetLocale = getSpeechLocale(lang);
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return {
      ttsSupported: false,
      hasMatchingVoice: false,
      voiceName: null,
      voiceLang: null,
      targetLocale,
      totalBrowserVoices: 0,
    };
  }
  initSpeechVoices();
  const voices = refreshVoiceCache();
  const matched = selectBestVoiceForLanguage(voices, lang);
  return {
    ttsSupported: true,
    hasMatchingVoice: Boolean(matched),
    voiceName: matched?.name ?? null,
    voiceLang: matched?.lang ?? null,
    targetLocale,
    totalBrowserVoices: voices.length,
  };
}

const CURRENCY_WORD: Record<LanguageCode, string> = {
  hindi: 'रुपये',
  hinglish: 'rupaye',
  english: 'rupees',
  kannada: 'ರೂಪಾಯಿ',
  bengali: 'টাকা',
  tamil: 'ரூபாய்',
  telugu: 'రూపాయలు',
};

const UNIT_SPOKEN_WORD: Record<LanguageCode, Record<string, string>> = {
  english: { kg: 'kilograms', litre: 'litres', packet: 'packets', piece: 'pieces' },
  hinglish: { kg: 'kilo', litre: 'litre', packet: 'packet', piece: 'piece' },
  hindi: { kg: 'किलो', litre: 'लीटर', packet: 'पैकेट', piece: 'पीस' },
  kannada: { kg: 'ಕೆಜಿ', litre: 'ಲೀಟರ್', packet: 'ಪ್ಯಾಕೆಟ್', piece: 'ಪೀಸ್' },
  bengali: { kg: 'কেজি', litre: 'লিটার', packet: 'প্যাকেট', piece: 'পিস' },
  tamil: { kg: 'கிலோ', litre: 'லிட்டர்', packet: 'பாக்கெட்', piece: 'பீஸ்' },
  telugu: { kg: 'కిలో', litre: 'లీటర్', packet: 'ప్యాకెట్', piece: 'పీస్' },
};

/**
 * Sanitizes UI messages into clean, natural spoken sentences so TTS never reads
 * punctuation symbols (₹, /, ·, —, parentheses, quotes) or field names literally.
 */
export function formatTextForSpeech(text: string, lang: LanguageCode): string {
  const rupeeWord = CURRENCY_WORD[lang] ?? 'rupees';
  const unitWords = UNIT_SPOKEN_WORD[lang] ?? UNIT_SPOKEN_WORD.english;

  let clean = text
    // Convert "₹300/kg" or "₹300" into natural spoken currency
    .replace(/₹\s*(\d[\d,]*(?:\.\d+)?)\s*\/\s*([a-zA-Z]+)/g, (_, amt: string, unit: string) => {
      const normalizedAmt = amt.replace(/,/g, '');
      const spokenUnit = unitWords[unit.toLowerCase()] ?? unit;
      return `${normalizedAmt} ${rupeeWord} per ${spokenUnit}`;
    })
    .replace(/₹\s*(\d[\d,]*(?:\.\d+)?)/g, (_, amt: string) => {
      return `${amt.replace(/,/g, '')} ${rupeeWord}`;
    })
    // Convert standalone numeric units like "5 kg" -> localized spoken unit
    .replace(/\b(\d+(?:\.\d+)?)\s*(kg|litre|packet|piece)\b/gi, (_, n: string, unit: string) => {
      const spokenUnit = unitWords[unit.toLowerCase()] ?? unit;
      return `${n} ${spokenUnit}`;
    })
    // Remove technical symbols and decorative punctuation that TTS engines read aloud
    .replace(/[()[\]{}“”"'"*_~`#]/g, ' ')
    .replace(/[·•—–|\\/]/g, ', ')
    .replace(/\s*,\s*,+/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();

  // Remove trailing orphan commas
  clean = clean.replace(/^,\s*|\s*,$/g, '').trim();
  return clean;
}

export function speakText(
  text: string,
  lang: LanguageCode,
  enabled = true,
): SpeakResult {
  if (!enabled) {
    return { spoke: false, reason: 'muted' };
  }
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    return { spoke: false, reason: 'unsupported' };
  }

  const spoken = formatTextForSpeech(text, lang);
  if (!spoken) {
    return { spoke: false, reason: 'empty' };
  }

  try {
    initSpeechVoices();
    const voices = refreshVoiceCache();
    const matchedVoice = selectBestVoiceForLanguage(voices, lang);

    // If voices are loaded (or empty on headless Linux without TTS packs), never read
    // regional scripts using a mismatched English voice — inform caller honestly instead!
    if (!matchedVoice) {
      return { spoke: false, reason: 'no_matching_voice' };
    }

    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(spoken);
    utterance.voice = matchedVoice;
    utterance.lang = matchedVoice.lang || getSpeechLocale(lang);
    // Clear, natural shopkeeper cadence (avoid speaking too fast)
    utterance.rate = lang === 'english' ? 0.92 : 0.88;
    utterance.pitch = 1.0;

    window.speechSynthesis.speak(utterance);
    return {
      spoke: true,
      voiceName: matchedVoice.name,
      voiceLang: matchedVoice.lang,
    };
  } catch {
    return { spoke: false, reason: 'error' };
  }
}

export function stopSpeaking(): void {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // ignore
    }
  }
}

export function getBrowserSpeechCapabilities(): BrowserSpeechCapabilities {
  if (typeof window === 'undefined') {
    return {
      speechRecognitionSupported: false,
      isSecureContext: false,
      mediaDevicesSupported: false,
      speechSynthesisSupported: false,
      voicesCount: 0,
      voicesByLang: {},
    };
  }
  initSpeechVoices();
  const voices = refreshVoiceCache();
  const voicesByLang: Record<string, string[]> = {};
  for (const v of voices) {
    const key = v.lang || 'unknown';
    if (!voicesByLang[key]) voicesByLang[key] = [];
    voicesByLang[key].push(v.name);
  }
  return {
    speechRecognitionSupported: isSpeechRecognitionSupported(),
    isSecureContext: isSecureOriginForMic(),
    mediaDevicesSupported: Boolean(navigator.mediaDevices?.getUserMedia),
    speechSynthesisSupported: 'speechSynthesis' in window,
    voicesCount: voices.length,
    voicesByLang,
  };
}
