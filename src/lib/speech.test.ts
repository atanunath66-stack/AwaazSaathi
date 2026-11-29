import test from 'node:test';
import assert from 'node:assert/strict';
import {
  classifySpeechError,
  formatTextForSpeech,
  selectBestVoiceForLanguage,
} from './speech';

const SAMPLE_VOICES = [
  { name: 'Google US English', lang: 'en-US' },
  { name: 'Google English (India)', lang: 'en-IN' },
  { name: 'Google हिन्दी', lang: 'hi-IN' },
  { name: 'Google ಕನ್ನಡ', lang: 'kn-IN' },
];

test('selects exact regional voice when available and returns null instead of wrong-language fallback', () => {
  assert.equal(
    selectBestVoiceForLanguage(SAMPLE_VOICES, 'kannada')?.lang,
    'kn-IN',
  );
  assert.equal(
    selectBestVoiceForLanguage(SAMPLE_VOICES, 'hindi')?.lang,
    'hi-IN',
  );
  assert.equal(
    selectBestVoiceForLanguage(SAMPLE_VOICES, 'english')?.lang,
    'en-IN',
  );
  // Tamil voice is absent from SAMPLE_VOICES -> must return null rather than mispronouncing with en-IN!
  assert.equal(selectBestVoiceForLanguage(SAMPLE_VOICES, 'tamil'), null);
  // Hinglish works with hi-IN or en-IN
  assert.equal(
    selectBestVoiceForLanguage([{ name: 'Google English (India)', lang: 'en-IN' }], 'hinglish')
      ?.lang,
    'en-IN',
  );
});

test('formats spoken text without reading punctuation, symbols, or slashes aloud', () => {
  const enSpoken = formatTextForSpeech(
    'Got it! You sold 5 kg Rice (₹60/kg) · Total ₹300.',
    'english',
  );
  assert.ok(!enSpoken.includes('₹'));
  assert.ok(!enSpoken.includes('('));
  assert.ok(!enSpoken.includes('·'));
  assert.ok(!enSpoken.includes('/'));
  assert.match(enSpoken, /5 kilograms/);
  assert.match(enSpoken, /300 rupees/);

  const knSpoken = formatTextForSpeech(
    'ಸರಿ! ನೀವು 5 kg Rice (₹60/kg), ಒಟ್ಟು ₹300 ಮಾರಿದ್ದೀರಿ.',
    'kannada',
  );
  assert.ok(!knSpoken.includes('₹'));
  assert.ok(!knSpoken.includes('/'));
  assert.match(knSpoken, /300 ರೂಪಾಯಿ/);
  assert.match(knSpoken, /5 ಕೆಜಿ/);
});

test('classifies every Web Speech API error accurately', () => {
  assert.equal(classifySpeechError('not-allowed'), 'permission_denied');
  assert.equal(classifySpeechError('service-not-allowed'), 'permission_denied');
  assert.equal(classifySpeechError('audio-capture'), 'no_microphone');
  assert.equal(classifySpeechError('no-speech'), 'no_speech');
  assert.equal(classifySpeechError('network'), 'network');
  assert.equal(classifySpeechError('language-not-supported'), 'language_not_supported');
  assert.equal(classifySpeechError('aborted'), 'aborted');
});
