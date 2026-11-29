import { useState } from 'react';
import { Loader2, Mic, ShieldCheck, Store } from 'lucide-react';

interface AuthWelcomeViewProps {
  onContinueWithGoogle: () => Promise<void>;
  onOpenDemo: () => Promise<void>;
  isSigningIn: boolean;
  isOpeningDemo: boolean;
  errorMessage: string | null;
}

const WELCOME_IMG = '/src/assets/images/kirana_welcome_illustration_1795950117545.jpg';

function GoogleLogo() {
  return (
    <svg
      className="w-5 h-5 shrink-0"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.3h6.44a5.5 5.5 0 0 1-2.39 3.61v3h3.87c2.26-2.08 3.57-5.15 3.57-8.64Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.07 7.93-2.91l-3.87-3c-1.07.72-2.44 1.15-4.06 1.15-3.12 0-5.77-2.11-6.72-4.95H1.28v3.1A12 12 0 0 0 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.29a7.2 7.2 0 0 1 0-4.58v-3.1H1.28a12 12 0 0 0 0 10.78l4-3.1Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.76c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.94 1.19 15.23 0 12 0A12 12 0 0 0 1.28 6.61l4 3.1C6.23 6.87 8.88 4.76 12 4.76Z"
      />
    </svg>
  );
}

export function AuthWelcomeView({
  onContinueWithGoogle,
  onOpenDemo,
  isSigningIn,
  isOpeningDemo,
  errorMessage,
}: AuthWelcomeViewProps) {
  const [imgError, setImgError] = useState(false);
  const busy = isSigningIn || isOpeningDemo;

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex flex-col">
      {/* Clean single-row header */}
      <header className="w-full max-w-6xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#14532D] text-[#FAF8F2] flex items-center justify-center shrink-0">
            <Mic className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-bold text-xl tracking-tight text-[#14532D] whitespace-nowrap">
            AwaazSaathi
          </span>
        </div>

        <button
          type="button"
          data-testid="welcome-demo-btn"
          onClick={() => void onOpenDemo()}
          disabled={busy}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FEF3C7] text-[#14532D] font-semibold text-sm hover:bg-[#FDE68A] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
        >
          {isOpeningDemo ? 'Opening Demo...' : 'Try Demo Shop'}
        </button>
      </header>

      {/* Main Welcome + Google Sign-In Section */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-5 pb-10 pt-2 flex items-center">
        <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Left editorial illustration panel (second on mobile so sign-in is above the fold) */}
          <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col justify-between bg-[#F3EFE4] rounded-3xl p-6 sm:p-7 border border-[#E5DFD3]">
            <div>
              <p className="text-sm font-semibold text-[#14532D] mb-2">
                Voice-First Shop Assistant
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#1C1917] leading-snug mb-3">
                Run your daily shop ledger just by speaking.
              </h2>
              <p className="text-base text-[#57534E] leading-relaxed">
                Track daily sales, stock updates, and customer credit effortlessly.
                Starts in English, with optional Hindi, Kannada, Bengali, Tamil,
                Telugu, and Hinglish support whenever you want.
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

          {/* Right Google Sign-In Card (first on mobile for instant above-the-fold action) */}
          <div className="order-1 lg:order-2 lg:col-span-7 bg-white rounded-3xl p-6 sm:p-10 border border-[#E5DFD3] flex flex-col justify-between gap-8">
            <div className="space-y-6">
              <div>
                <h1 className="text-3xl sm:text-4xl font-bold text-[#1C1917] leading-tight">
                  Welcome to AwaazSaathi
                </h1>
                <p className="mt-3 text-base sm:text-lg text-[#57534E] leading-relaxed">
                  Sign in with your Google account to open your existing shop or
                  register a new shop in under a minute.
                </p>
              </div>

              {errorMessage && (
                <div
                  role="alert"
                  data-testid="auth-error-banner"
                  className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3.5 text-sm font-medium text-red-800"
                >
                  {errorMessage}
                </div>
              )}

              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  data-testid="continue-with-google-btn"
                  disabled={busy}
                  onClick={() => void onContinueWithGoogle()}
                  className="w-full min-h-[60px] px-6 rounded-2xl bg-white border-2 border-[#14532D] text-[#1C1917] text-lg font-bold flex items-center justify-center gap-3 shadow-xs hover:bg-[#FAF8F2] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSigningIn ? (
                    <>
                      <Loader2
                        className="w-5 h-5 animate-spin text-[#14532D]"
                        aria-hidden="true"
                      />
                      <span>Signing in with Google...</span>
                    </>
                  ) : (
                    <>
                      <GoogleLogo />
                      <span>Continue with Google</span>
                    </>
                  )}
                </button>

                <p className="flex items-start gap-2 text-xs sm:text-sm text-[#57534E] px-1">
                  <ShieldCheck
                    className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <span>
                    Every shop is securely linked to its owner&apos;s Google account.
                    New owners are taken straight to shop registration; returning
                    owners open their dashboard automatically.
                  </span>
                </p>
              </div>

              <div className="pt-5 border-t border-[#F3EFE4] grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm text-[#57534E]">
                <div>
                  <span className="font-bold text-[#14532D] block">
                    01. Daily Sales
                  </span>
                  <span>Speak to record items &amp; totals instantly</span>
                </div>
                <div>
                  <span className="font-bold text-[#14532D] block">
                    02. Live Stock
                  </span>
                  <span>Automatic inventory updates &amp; low-stock alerts</span>
                </div>
                <div>
                  <span className="font-bold text-[#14532D] block">
                    03. Customer Credit
                  </span>
                  <span>Track unpaid balances &amp; received payments</span>
                </div>
              </div>
            </div>

            <div className="pt-5 border-t border-[#EEE8DC] flex flex-wrap items-center justify-between gap-3 text-sm text-[#57534E]">
              <span>Want to explore first without signing in?</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onOpenDemo()}
                className="font-bold text-[#14532D] underline underline-offset-4 hover:text-[#166534] cursor-pointer disabled:opacity-60"
              >
                Open Demo Shop
              </button>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
