import { useEffect, useRef, useState } from 'react';
import { ArrowRight, Check, Mic, MicOff, Store } from 'lucide-react';
import { getCopy, LANGUAGE_OPTIONS } from '../lib/i18n';
import {
  classifySpeechError,
  createSpeechRecognizer,
  ensureMicrophonePermission,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech';
import type { LanguageCode } from '../lib/types';

interface OnboardingFlowProps {
  onCompleteShop: (data: {
    ownerName: string;
    shopName: string;
    language: LanguageCode;
  }) => Promise<void>;
  onOpenDemo: (language: LanguageCode) => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
}

const WELCOME_IMG = '/src/assets/images/kirana_welcome_illustration_1795950117545.jpg';

export function OnboardingFlow({
  onCompleteShop,
  onOpenDemo,
  isSubmitting,
  errorMessage,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [ownerName, setOwnerName] = useState('');
  const [shopName, setShopName] = useState('');
  const [language, setLanguage] = useState<LanguageCode>('english');
  const [listeningField, setListeningField] = useState<'owner' | 'shop' | null>(null);
  const [micNote, setMicNote] = useState<string | null>(null);
  const [imgError, setImgError] = useState(false);

  const recognizerRef = useRef<SpeechRecognitionLike | null>(null);
  const copy = getCopy(language);
  const ob = copy.onboarding;

  // Clean up mic and TTS on unmount
  useEffect(() => {
    return () => {
      recognizerRef.current?.abort();
      recognizerRef.current = null;
      stopSpeaking();
    };
  }, []);

  const startVoiceInput = async (field: 'owner' | 'shop') => {
    setMicNote(null);
    stopSpeaking();

    if (listeningField) {
      recognizerRef.current?.stop();
      setListeningField(null);
      return;
    }

    if (!isSpeechRecognitionSupported()) {
      setMicNote(copy.errors.micUnsupported);
      return;
    }

    const perm = await ensureMicrophonePermission();
    if (!perm.ok) {
      setMicNote(
        perm.category === 'permission_denied'
          ? copy.errors.micDenied
          : perm.category === 'no_microphone'
            ? copy.errors.micUnavailable
            : copy.errors.micInsecureContext,
      );
      return;
    }

    const rec = createSpeechRecognizer(language);
    if (!rec) {
      setMicNote(copy.errors.micUnsupported);
      return;
    }

    recognizerRef.current = rec;
    rec.onstart = () => setListeningField(field);
    rec.onend = () => {
      recognizerRef.current = null;
      setListeningField(null);
    };
    rec.onerror = (ev) => {
      recognizerRef.current = null;
      setListeningField(null);
      const cat = classifySpeechError(ev.error);
      if (cat === 'permission_denied') setMicNote(copy.errors.micDenied);
      else if (cat === 'no_microphone') setMicNote(copy.errors.micUnavailable);
      else if (cat === 'no_speech') setMicNote(copy.errors.noSpeechDetected);
      else if (cat === 'network') setMicNote(copy.errors.micNetwork);
      else if (cat !== 'aborted') setMicNote(copy.errors.couldNotHear);
    };
    rec.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        transcript += event.results[i][0].transcript;
      }
      const cleaned = transcript.trim();
      if (cleaned) {
        if (field === 'owner') setOwnerName(cleaned);
        else setShopName(cleaned);
      }
    };

    try {
      rec.start();
    } catch {
      recognizerRef.current = null;
      setListeningField(null);
      setMicNote(copy.errors.couldNotHear);
    }
  };

  const goNextFromStep = (next: 2 | 3 | 4) => {
    setMicNote(null);
    setStep(next);
    if (next === 2) speakText(ob.step2Title, language);
    if (next === 3) speakText(ob.step3Title, language);
    if (next === 4) speakText(ob.step4Title, language);
  };

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex flex-col">
      {/* Calm single-row top header */}
      <header className="w-full max-w-6xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#14532D] text-[#FAF8F2] flex items-center justify-center">
            <Mic className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-bold text-xl tracking-tight text-[#14532D] whitespace-nowrap">
            AwaazSaathi
          </span>
        </div>

        <button
          type="button"
          onClick={() => onOpenDemo(language)}
          disabled={isSubmitting}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FEF3C7] text-[#14532D] font-semibold text-sm hover:bg-[#FDE68A] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {ob.tryDemoBtn}
        </button>
      </header>

      <main className="flex-1 w-full max-w-6xl mx-auto px-5 pb-10 pt-2 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left editorial illustration panel */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#F3EFE4] rounded-3xl p-6 border border-[#E5DFD3]">
            <div>
              <p className="text-sm font-medium text-[#14532D] mb-2">
                {ob.stepLabel(step)}
              </p>
              <div
                className="flex gap-2 mb-6"
                aria-label={`Onboarding progress: step ${step} of 4`}
              >
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className={`h-2 flex-1 rounded-full transition-colors ${
                      n <= step ? 'bg-[#14532D]' : 'bg-[#DDD5C5]'
                    }`}
                  />
                ))}
              </div>
              <h2 className="text-2xl lg:text-3xl font-bold text-[#1C1917] leading-snug mb-3">
                {ob.heroTitle}
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">
                {ob.heroSubtitle}
              </p>
            </div>

            <div className="mt-6 rounded-2xl overflow-hidden bg-[#FAF8F2] border border-[#E5DFD3] aspect-[4/3]">
              {!imgError ? (
                <img
                  src={WELCOME_IMG}
                  alt="Warm neighbourhood Indian kirana shop counter with rice jars, milk packets, and biscuits"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#ECFDF3]">
                  <Store className="w-12 h-12 text-[#14532D] mb-2" aria-hidden="true" />
                  <p className="font-semibold text-[#14532D]">AwaazSaathi</p>
                </div>
              )}
            </div>
          </div>

          {/* Right conversational step card */}
          <div className="lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-[#E5DFD3] flex flex-col justify-between">
            {step === 1 && (
              <div className="flex flex-col gap-6">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
                    {ob.step1Title}
                  </h1>
                  <p className="mt-2 text-base text-[#57534E]">{ob.step1Hint}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                  <label htmlFor="onboarding-owner-name" className="sr-only">
                    {ob.nameSummary}
                  </label>
                  <input
                    id="onboarding-owner-name"
                    type="text"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder={ob.step1Placeholder}
                    className="flex-1 min-h-[56px] px-5 rounded-2xl border-2 border-[#DDD5C5] bg-[#FAF8F2] text-xl font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#14532D] focus:bg-white transition-colors"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') goNextFromStep(2);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void startVoiceInput('owner')}
                    aria-label={ob.speakBtn}
                    className={`min-h-[56px] min-w-[56px] px-5 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      listeningField === 'owner'
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#ECFDF3] text-[#14532D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    {listeningField === 'owner' ? (
                      <>
                        <MicOff className="w-5 h-5" aria-hidden="true" />
                        <span>{copy.stopListening}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5" aria-hidden="true" />
                        <span>{ob.speakBtn}</span>
                      </>
                    )}
                  </button>
                </div>

                {micNote && (
                  <p
                    role="status"
                    className="text-sm font-medium text-[#B45309] bg-[#FEF3C7] px-4 py-3 rounded-xl"
                  >
                    {micNote}
                  </p>
                )}

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => goNextFromStep(2)}
                    className="flex-1 min-h-[56px] px-6 rounded-2xl bg-[#14532D] text-white text-lg font-bold flex items-center justify-center gap-2 hover:bg-[#166534] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span>{ob.nextBtn}</span>
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => goNextFromStep(2)}
                    className="min-h-[56px] px-5 rounded-2xl border border-[#DDD5C5] text-[#57534E] font-semibold text-base hover:bg-[#FAF8F2] transition-colors cursor-pointer"
                  >
                    {ob.skipBtn}
                  </button>
                </div>

                <div className="pt-4 border-t border-[#F3EFE4] grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm text-[#57534E]">
                  <div>
                    <span className="font-bold text-[#14532D] block">
                      01. {copy.shortcuts.sales}
                    </span>
                    <span>{copy.shortcuts.salesSub}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#14532D] block">
                      02. {copy.shortcuts.stock}
                    </span>
                    <span>{copy.shortcuts.stockSub}</span>
                  </div>
                  <div>
                    <span className="font-bold text-[#14532D] block">
                      03. {copy.shortcuts.credit}
                    </span>
                    <span>{copy.shortcuts.creditSub}</span>
                  </div>
                </div>
              </div>
            )}

            {step === 2 && (
              <div className="flex flex-col gap-6">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
                    {ob.step2Title}
                  </h1>
                  <p className="mt-2 text-base text-[#57534E]">{ob.step2Hint}</p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 items-stretch">
                  <label htmlFor="onboarding-shop-name" className="sr-only">
                    {ob.shopSummary}
                  </label>
                  <input
                    id="onboarding-shop-name"
                    type="text"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder={ob.step2Placeholder}
                    className="flex-1 min-h-[56px] px-5 rounded-2xl border-2 border-[#DDD5C5] bg-[#FAF8F2] text-xl font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#14532D] focus:bg-white transition-colors"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') goNextFromStep(3);
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => void startVoiceInput('shop')}
                    aria-label={ob.speakBtn}
                    className={`min-h-[56px] min-w-[56px] px-5 rounded-2xl font-semibold text-base flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                      listeningField === 'shop'
                        ? 'bg-[#D97706] text-white'
                        : 'bg-[#ECFDF3] text-[#14532D] border border-[#BBF7D0] hover:bg-[#DCFCE7]'
                    }`}
                  >
                    {listeningField === 'shop' ? (
                      <>
                        <MicOff className="w-5 h-5" aria-hidden="true" />
                        <span>{copy.stopListening}</span>
                      </>
                    ) : (
                      <>
                        <Mic className="w-5 h-5" aria-hidden="true" />
                        <span>{ob.speakBtn}</span>
                      </>
                    )}
                  </button>
                </div>

                {micNote && (
                  <p
                    role="status"
                    className="text-sm font-medium text-[#B45309] bg-[#FEF3C7] px-4 py-3 rounded-xl"
                  >
                    {micNote}
                  </p>
                )}

                <div className="pt-4 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => goNextFromStep(3)}
                    className="flex-1 min-h-[56px] px-6 rounded-2xl bg-[#14532D] text-white text-lg font-bold flex items-center justify-center gap-2 hover:bg-[#166534] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span>{ob.nextBtn}</span>
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(1)}
                    className="min-h-[56px] px-5 rounded-2xl border border-[#DDD5C5] text-[#57534E] font-semibold text-base hover:bg-[#FAF8F2] transition-colors cursor-pointer"
                  >
                    {ob.backBtn}
                  </button>
                </div>
              </div>
            )}

            {step === 3 && (
              <div className="flex flex-col gap-6">
                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
                    {ob.step3Title}
                  </h1>
                  <p className="mt-2 text-base text-[#57534E]">{ob.step3Hint}</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {LANGUAGE_OPTIONS.map((opt) => {
                    const selected = language === opt.code;
                    return (
                      <button
                        key={opt.code}
                        type="button"
                        onClick={() => setLanguage(opt.code)}
                        aria-pressed={selected}
                        className={`min-h-[68px] p-4 rounded-2xl text-left border-2 transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          selected
                            ? 'bg-[#ECFDF3] border-[#14532D] text-[#14532D]'
                            : 'bg-[#FAF8F2] border-[#E5DFD3] text-[#1C1917] hover:border-[#A8A29E]'
                        }`}
                      >
                        <span className="font-bold text-base sm:text-lg">
                          {opt.displayLabel}
                        </span>
                        {selected && (
                          <Check
                            className="w-5 h-5 text-[#14532D] shrink-0"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    onClick={() => goNextFromStep(4)}
                    className="flex-1 min-h-[56px] px-6 rounded-2xl bg-[#14532D] text-white text-lg font-bold flex items-center justify-center gap-2 hover:bg-[#166534] active:scale-[0.99] transition-all cursor-pointer"
                  >
                    <span>{ob.nextBtn}</span>
                    <ArrowRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStep(2)}
                    className="min-h-[56px] px-5 rounded-2xl border border-[#DDD5C5] text-[#57534E] font-semibold text-base hover:bg-[#FAF8F2] transition-colors cursor-pointer"
                  >
                    {ob.backBtn}
                  </button>
                </div>
              </div>
            )}

            {step === 4 && (
              <div className="flex flex-col gap-6">
                <div className="w-16 h-16 rounded-2xl bg-[#ECFDF3] text-[#14532D] flex items-center justify-center">
                  <Check className="w-9 h-9" aria-hidden="true" />
                </div>

                <div>
                  <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
                    {ob.step4Title}
                  </h1>
                  <p className="mt-2 text-lg text-[#57534E]">{ob.step4Subtitle}</p>
                </div>

                <div className="rounded-2xl bg-[#FAF8F2] border border-[#E5DFD3] p-5 space-y-2 text-base">
                  <div className="flex justify-between gap-4">
                    <span className="text-[#57534E]">{ob.nameSummary}</span>
                    <span className="font-semibold text-[#1C1917]">
                      {ownerName.trim() || 'Dukaandar Ji'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#57534E]">{ob.shopSummary}</span>
                    <span className="font-semibold text-[#1C1917]">
                      {shopName.trim() || 'Meri Dukaan'}
                    </span>
                  </div>
                  <div className="flex justify-between gap-4">
                    <span className="text-[#57534E]">{ob.langSummary}</span>
                    <span className="font-semibold text-[#14532D]">
                      {LANGUAGE_OPTIONS.find((l) => l.code === language)?.displayLabel}
                    </span>
                  </div>
                </div>

                {errorMessage && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-red-700 bg-red-50 px-4 py-3 rounded-xl"
                  >
                    {errorMessage}
                  </p>
                )}

                <div className="pt-2 flex flex-col sm:flex-row gap-3">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={() =>
                      onCompleteShop({
                        ownerName: ownerName.trim() || 'Dukaandar Ji',
                        shopName: shopName.trim() || 'Meri Dukaan',
                        language,
                      })
                    }
                    className="flex-1 min-h-[60px] px-6 rounded-2xl bg-[#14532D] text-white text-xl font-bold flex items-center justify-center gap-2 hover:bg-[#166534] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                  >
                    <span>{isSubmitting ? ob.preparingBtn : ob.startShopBtn}</span>
                    <ArrowRight className="w-6 h-6" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {/* Helpful bottom demo shortcut inside card */}
            <div className="mt-8 pt-5 border-t border-[#EEE8DC] flex flex-wrap items-center justify-between gap-3 text-sm text-[#57534E]">
              <span>{ob.demoPrompt}</span>
              <button
                type="button"
                disabled={isSubmitting}
                onClick={() => onOpenDemo(language)}
                className="font-bold text-[#14532D] underline underline-offset-4 hover:text-[#166534] cursor-pointer disabled:opacity-60"
              >
                {ob.demoLink}
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
