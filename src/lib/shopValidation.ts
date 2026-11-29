import type { LanguageCode } from './types';

export const ALLOWED_LANGUAGES: readonly LanguageCode[] = [
  'english',
  'hinglish',
  'hindi',
  'kannada',
  'bengali',
  'tamil',
  'telugu',
] as const;

export const SHOP_FIELD_LIMITS = {
  uid: 128,
  name: 120,
  email: 254,
  photoURL: 500,
  shopName: 120,
  ownerName: 120,
  shopAddress: 300,
  phoneNumber: 24,
  description: 500,
} as const;

export interface ShopRegistrationInput {
  shopName: string;
  ownerName: string;
  shopAddress?: string;
  phoneNumber?: string;
  description?: string;
  language?: LanguageCode;
}

export interface SanitizedShopRegistration {
  shopName: string;
  ownerName: string;
  shopAddress: string;
  phoneNumber: string;
  description: string;
  language: LanguageCode;
}

export interface ValidationResult<T> {
  ok: boolean;
  data?: T;
  fieldErrors?: Record<string, string>;
  message?: string;
}

export function sanitizeText(value: unknown, maxLength: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/\s+/g, ' ').trim().slice(0, maxLength);
}

export function normalizeLanguage(lang: unknown): LanguageCode {
  if (typeof lang === 'string' && ALLOWED_LANGUAGES.includes(lang as LanguageCode)) {
    return lang as LanguageCode;
  }
  return 'english';
}

export function validateShopRegistrationInput(
  input: ShopRegistrationInput,
): ValidationResult<SanitizedShopRegistration> {
  const fieldErrors: Record<string, string> = {};

  const shopName = sanitizeText(input.shopName, SHOP_FIELD_LIMITS.shopName);
  const ownerName = sanitizeText(input.ownerName, SHOP_FIELD_LIMITS.ownerName);
  const shopAddress = sanitizeText(input.shopAddress ?? '', SHOP_FIELD_LIMITS.shopAddress);
  const phoneNumber = sanitizeText(input.phoneNumber ?? '', SHOP_FIELD_LIMITS.phoneNumber);
  const description = sanitizeText(input.description ?? '', SHOP_FIELD_LIMITS.description);
  const language = normalizeLanguage(input.language);

  if (shopName.length < 2) {
    fieldErrors.shopName = 'Please enter your shop name (at least 2 characters).';
  }

  if (ownerName.length < 2) {
    fieldErrors.ownerName = 'Please enter the shop owner name (at least 2 characters).';
  }

  if (phoneNumber.length > 0 && !/^[+\d\s()-]{6,24}$/.test(phoneNumber)) {
    fieldErrors.phoneNumber = 'Please enter a valid phone number or leave it blank.';
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      fieldErrors,
      message: Object.values(fieldErrors)[0],
    };
  }

  return {
    ok: true,
    data: {
      shopName,
      ownerName,
      shopAddress,
      phoneNumber,
      description,
      language,
    },
  };
}

export function isValidFirestoreId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= SHOP_FIELD_LIMITS.uid &&
    /^[a-zA-Z0-9_-]+$/.test(id)
  );
}

export function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code ?? '')
      : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
      return 'Google sign-in was closed before finishing. Tap "Continue with Google" to try again.';
    case 'auth/cancelled-popup-request':
      return 'Another sign-in window was already open. Please try again.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the Google sign-in popup. Switching to redirect sign-in or allow popups for this site.';
    case 'auth/network-request-failed':
      return 'No internet connection detected. Please check your network and try signing in again.';
    case 'auth/unauthorized-domain':
      return 'This domain is not yet authorized in Firebase Authentication. Add this domain under Firebase Console -> Authentication -> Settings -> Authorized domains.';
    case 'auth/user-disabled':
      return 'This Google account has been disabled for this app. Please contact support or use another account.';
    case 'auth/account-exists-with-different-credential':
      return 'An account already exists with this email using a different sign-in method.';
    case 'auth/too-many-requests':
      return 'Too many sign-in attempts. Please wait a minute and try again.';
    default:
      if (error instanceof Error && error.message.trim()) {
        return `Could not sign in with Google: ${error.message}`;
      }
      return 'Could not complete Google sign-in. Please try again.';
  }
}

export function extractFriendlyFirestoreMessage(error: unknown): string {
  if (error instanceof Error) {
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (typeof parsed.error === 'string') {
        if (parsed.error.toLowerCase().includes('permission')) {
          return 'We could not verify access to your shop record. Please sign out and sign in again with your Google account.';
        }
        if (parsed.error.toLowerCase().includes('offline')) {
          return 'Unable to reach Firebase right now. Please check your internet connection and retry.';
        }
        return parsed.error;
      }
    } catch {
      // Not JSON formatted
    }
    return error.message;
  }
  return 'Something went wrong while accessing your shop account. Please try again.';
}
