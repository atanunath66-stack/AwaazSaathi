import { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { ArrowRight, CheckCircle2, Loader2, LogOut, Mic, Store } from 'lucide-react';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import {
  SHOP_FIELD_LIMITS,
  validateShopRegistrationInput,
  type ShopRegistrationInput,
} from '../lib/shopValidation';
import type { LanguageCode } from '../lib/types';

interface ShopRegistrationViewProps {
  user: User;
  onRegisterShop: (input: ShopRegistrationInput) => Promise<void>;
  onSignOut: () => Promise<void>;
  isSubmitting: boolean;
  errorMessage: string | null;
}

export function ShopRegistrationView({
  user,
  onRegisterShop,
  onSignOut,
  isSubmitting,
  errorMessage,
}: ShopRegistrationViewProps) {
  const [shopName, setShopName] = useState('');
  const [ownerName, setOwnerName] = useState(
    user.displayName?.trim() || user.email?.split('@')[0] || '',
  );
  const [shopAddress, setShopAddress] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [description, setDescription] = useState('');
  const [language, setLanguage] = useState<LanguageCode>('english');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [photoError, setPhotoError] = useState(false);

  // Prevents accidental duplicate submissions from double-clicks
  const submitLockRef = useRef(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || submitLockRef.current) return;

    const validation = validateShopRegistrationInput({
      shopName,
      ownerName,
      shopAddress,
      phoneNumber,
      description,
      language,
    });

    if (!validation.ok) {
      setFieldErrors(validation.fieldErrors ?? {});
      return;
    }

    setFieldErrors({});
    submitLockRef.current = true;
    try {
      await onRegisterShop({
        shopName,
        ownerName,
        shopAddress,
        phoneNumber,
        description,
        language,
      });
    } finally {
      submitLockRef.current = false;
    }
  };

  const initials = (user.displayName || user.email || 'O')
    .trim()
    .charAt(0)
    .toUpperCase();

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex flex-col">
      {/* Top Bar */}
      <header className="w-full max-w-5xl mx-auto px-5 py-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#14532D] text-[#FAF8F2] flex items-center justify-center">
            <Mic className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="font-bold text-xl tracking-tight text-[#14532D]">
            AwaazSaathi
          </span>
        </div>

        <button
          type="button"
          data-testid="registration-logout-btn"
          disabled={isSubmitting}
          onClick={() => void onSignOut()}
          className="min-h-[44px] px-4 py-2 rounded-xl border border-[#DDD5C5] bg-white text-[#57534E] font-semibold text-sm flex items-center gap-2 hover:bg-[#FAF8F2] hover:text-[#1C1917] cursor-pointer disabled:opacity-60"
        >
          <LogOut className="w-4 h-4" aria-hidden="true" />
          <span>Log Out</span>
        </button>
      </header>

      <main className="flex-1 w-full max-w-5xl mx-auto px-5 pb-12 pt-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Account Verification Summary */}
          <aside className="lg:col-span-4 rounded-3xl bg-[#F3EFE4] border border-[#E5DFD3] p-6 space-y-5">
            <div className="flex items-center gap-3.5">
              {user.photoURL && !photoError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || 'Google profile'}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoError(true)}
                  className="w-14 h-14 rounded-2xl object-cover border border-[#DDD5C5] shrink-0"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-[#14532D] text-white font-bold text-xl flex items-center justify-center shrink-0">
                  {initials}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#14532D] flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Google Account Connected</span>
                </p>
                <p className="text-base font-bold text-[#1C1917] truncate">
                  {user.displayName || 'Shop Owner'}
                </p>
                <p className="text-xs text-[#57534E] truncate">{user.email}</p>
              </div>
            </div>

            <div className="pt-4 border-t border-[#E5DFD3] space-y-2.5 text-sm text-[#57534E]">
              <div className="flex items-center gap-2 font-bold text-[#1C1917]">
                <Store className="w-4 h-4 text-[#14532D]" aria-hidden="true" />
                <span>One-time Shop Setup</span>
              </div>
              <p className="leading-relaxed">
                We checked your Google account and did not find a registered shop
                yet. Complete this quick form to create your shop profile.
              </p>
              <p className="leading-relaxed">
                Next time you sign in with this Google account, AwaazSaathi will
                open your shop dashboard directly.
              </p>
            </div>
          </aside>

          {/* Right Registration Form Card */}
          <section className="lg:col-span-8 rounded-3xl bg-white border border-[#E5DFD3] p-6 sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
                Register Your Shop
              </h1>
              <p className="mt-1.5 text-base text-[#57534E]">
                Enter your shop details below. You can update them anytime in
                Shop Settings.
              </p>
            </div>

            {errorMessage && (
              <div
                role="alert"
                data-testid="registration-error-banner"
                className="mb-5 rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm font-medium text-red-800"
              >
                {errorMessage}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-5" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-shop-name"
                    className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                  >
                    Shop Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-shop-name"
                    data-testid="reg-shop-name"
                    type="text"
                    required
                    maxLength={SHOP_FIELD_LIMITS.shopName}
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    placeholder="e.g., Lakshmi Kirana Store"
                    className={`w-full min-h-[52px] px-4 rounded-2xl border-2 bg-[#FAF8F2] text-base font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white transition-colors ${
                      fieldErrors.shopName
                        ? 'border-red-500'
                        : 'border-[#DDD5C5] focus:border-[#14532D]'
                    }`}
                  />
                  {fieldErrors.shopName && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.shopName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-owner-name"
                    className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                  >
                    Owner Name <span className="text-red-600">*</span>
                  </label>
                  <input
                    id="reg-owner-name"
                    data-testid="reg-owner-name"
                    type="text"
                    required
                    maxLength={SHOP_FIELD_LIMITS.ownerName}
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    placeholder="e.g., Ramesh Kumar"
                    className={`w-full min-h-[52px] px-4 rounded-2xl border-2 bg-[#FAF8F2] text-base font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white transition-colors ${
                      fieldErrors.ownerName
                        ? 'border-red-500'
                        : 'border-[#DDD5C5] focus:border-[#14532D]'
                    }`}
                  />
                  {fieldErrors.ownerName && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.ownerName}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="reg-phone"
                    className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                  >
                    Phone Number{' '}
                    <span className="text-[#78716C] font-normal">(optional)</span>
                  </label>
                  <input
                    id="reg-phone"
                    data-testid="reg-phone"
                    type="tel"
                    maxLength={SHOP_FIELD_LIMITS.phoneNumber}
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    placeholder="e.g., +91 98765 43210"
                    className={`w-full min-h-[52px] px-4 rounded-2xl border-2 bg-[#FAF8F2] text-base font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:bg-white transition-colors ${
                      fieldErrors.phoneNumber
                        ? 'border-red-500'
                        : 'border-[#DDD5C5] focus:border-[#14532D]'
                    }`}
                  />
                  {fieldErrors.phoneNumber && (
                    <p className="mt-1 text-xs font-medium text-red-700">
                      {fieldErrors.phoneNumber}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="reg-language"
                    className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                  >
                    Preferred Language
                  </label>
                  <select
                    id="reg-language"
                    data-testid="reg-language"
                    value={language}
                    onChange={(e) => setLanguage(e.target.value as LanguageCode)}
                    className="w-full min-h-[52px] px-4 rounded-2xl border-2 border-[#DDD5C5] bg-[#FAF8F2] text-base font-medium text-[#1C1917] focus:border-[#14532D] focus:bg-white transition-colors"
                  >
                    {LANGUAGE_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.displayLabel}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label
                  htmlFor="reg-address"
                  className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                >
                  Shop Address{' '}
                  <span className="text-[#78716C] font-normal">(optional)</span>
                </label>
                <input
                  id="reg-address"
                  data-testid="reg-address"
                  type="text"
                  maxLength={SHOP_FIELD_LIMITS.shopAddress}
                  value={shopAddress}
                  onChange={(e) => setShopAddress(e.target.value)}
                  placeholder="e.g., Main Bazaar Road, Indiranagar, Bengaluru"
                  className="w-full min-h-[52px] px-4 rounded-2xl border-2 border-[#DDD5C5] bg-[#FAF8F2] text-base font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#14532D] focus:bg-white transition-colors"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-description"
                  className="block text-sm font-semibold text-[#1C1917] mb-1.5"
                >
                  Shop Description{' '}
                  <span className="text-[#78716C] font-normal">(optional)</span>
                </label>
                <textarea
                  id="reg-description"
                  data-testid="reg-description"
                  rows={3}
                  maxLength={SHOP_FIELD_LIMITS.description}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="e.g., Everyday groceries, dairy, rice, snacks, and household essentials"
                  className="w-full p-4 rounded-2xl border-2 border-[#DDD5C5] bg-[#FAF8F2] text-base font-medium text-[#1C1917] placeholder:text-[#A8A29E] focus:border-[#14532D] focus:bg-white transition-colors resize-none"
                />
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  data-testid="register-shop-submit-btn"
                  disabled={isSubmitting}
                  className="w-full min-h-[58px] px-6 rounded-2xl bg-[#14532D] text-white text-lg font-bold flex items-center justify-center gap-2.5 hover:bg-[#166534] active:scale-[0.99] transition-all cursor-pointer disabled:opacity-60"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
                      <span>Registering Your Shop...</span>
                    </>
                  ) : (
                    <>
                      <span>Register Shop &amp; Open Dashboard</span>
                      <ArrowRight className="w-5 h-5" aria-hidden="true" />
                    </>
                  )}
                </button>
              </div>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}
