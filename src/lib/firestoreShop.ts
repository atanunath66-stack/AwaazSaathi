import {
  getRedirectResult,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from './firebase';
import {
  normalizeLanguage,
  sanitizeText,
  SHOP_FIELD_LIMITS,
  validateShopRegistrationInput,
  type ShopRegistrationInput,
} from './shopValidation';
import type { LanguageCode } from './types';

export interface FirestoreUserRecord {
  uid: string;
  name: string;
  email: string;
  photoURL: string;
  role: 'owner';
  createdAt: string;
}

export interface FirestoreShopRecord {
  id: string;
  shopName: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName: string;
  shopAddress: string;
  phoneNumber: string;
  description: string;
  language: LanguageCode;
  createdAt: string;
  updatedAt: string;
  status: 'active' | 'inactive';
}

function toIsoString(val: unknown): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.length > 0) {
    return val;
  }
  return new Date().toISOString();
}

function parseShopSnapshot(
  id: string,
  data: Record<string, unknown>,
): FirestoreShopRecord {
  return {
    id,
    shopName: sanitizeText(data.shopName, SHOP_FIELD_LIMITS.shopName) || 'My Shop',
    ownerUid: sanitizeText(data.ownerUid, SHOP_FIELD_LIMITS.uid),
    ownerEmail: sanitizeText(data.ownerEmail, SHOP_FIELD_LIMITS.email),
    ownerName: sanitizeText(data.ownerName, SHOP_FIELD_LIMITS.ownerName) || 'Shop Owner',
    shopAddress: sanitizeText(data.shopAddress, SHOP_FIELD_LIMITS.shopAddress),
    phoneNumber: sanitizeText(data.phoneNumber, SHOP_FIELD_LIMITS.phoneNumber),
    description: sanitizeText(data.description, SHOP_FIELD_LIMITS.description),
    language: normalizeLanguage(data.language),
    createdAt: toIsoString(data.createdAt),
    updatedAt: toIsoString(data.updatedAt),
    status: data.status === 'inactive' ? 'inactive' : 'active',
  };
}

/**
 * Primary Google Sign-In flow: uses popup authentication (preferred for desktop
 * and AI Studio preview domains), with automatic redirect fallback if popup is
 * blocked or unsupported in a mobile browser environment.
 */
export async function signInWithGoogle(): Promise<
  { redirected: true; user: null } | { redirected: false; user: User }
> {
  try {
    const result = await signInWithPopup(auth, googleProvider);
    return { redirected: false, user: result.user };
  } catch (err) {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code ?? '')
        : '';

    if (
      code === 'auth/popup-blocked' ||
      code === 'auth/operation-not-supported-in-this-environment'
    ) {
      await signInWithRedirect(auth, googleProvider);
      return { redirected: true, user: null };
    }
    throw err;
  }
}

export async function resolveGoogleRedirect(): Promise<User | null> {
  try {
    const result = await getRedirectResult(auth);
    return result?.user ?? null;
  } catch (err) {
    console.warn('Google redirect sign-in check failed:', err);
    throw err;
  }
}

export async function signOutOwner(): Promise<void> {
  await signOut(auth);
}

/**
 * Ensures a user profile document exists at users/{uid} without allowing
 * duplicate user records or privilege escalation.
 */
export async function upsertUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const safeName =
    sanitizeText(user.displayName || user.email?.split('@')[0] || 'Shop Owner', SHOP_FIELD_LIMITS.name) ||
    'Shop Owner';
  const safeEmail = sanitizeText(user.email || '', SHOP_FIELD_LIMITS.email);
  const safePhoto = sanitizeText(user.photoURL || '', SHOP_FIELD_LIMITS.photoURL);

  try {
    const existingSnap = await getDoc(userRef);
    if (!existingSnap.exists()) {
      await setDoc(userRef, {
        uid: user.uid,
        name: safeName,
        email: safeEmail,
        photoURL: safePhoto,
        role: 'owner',
        createdAt: serverTimestamp(),
      });
      return;
    }

    const current = existingSnap.data();
    if (
      current.name !== safeName ||
      current.email !== safeEmail ||
      current.photoURL !== safePhoto
    ) {
      await updateDoc(userRef, {
        name: safeName,
        email: safeEmail,
        photoURL: safePhoto,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

/**
 * Searches Firestore for the shop associated strictly with the authenticated owner's UID.
 * Returns null cleanly if no shop is registered yet (never throws "Shop not found").
 */
export async function findShopByOwnerUid(
  uid: string,
): Promise<FirestoreShopRecord | null> {
  const directPath = `shops/${uid}`;
  try {
    const directSnap = await getDoc(doc(db, 'shops', uid));
    if (directSnap.exists()) {
      return parseShopSnapshot(
        directSnap.id,
        directSnap.data() as Record<string, unknown>,
      );
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, directPath);
  }

  // Secondary check by ownerUid field in case a shop document uses another ID
  try {
    const q = query(
      collection(db, 'shops'),
      where('ownerUid', '==', uid),
      limit(1),
    );
    const querySnap = await getDocs(q);
    if (!querySnap.empty) {
      const first = querySnap.docs[0];
      return parseShopSnapshot(first.id, first.data() as Record<string, unknown>);
    }
    return null;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'shops');
  }
}

/**
 * Atomically registers a new shop for the authenticated owner using deterministic
 * document ID shops/{uid} inside a Firestore transaction so repeated clicks or
 * network retries can never create duplicate shops.
 */
export async function registerShopForOwner(
  user: User,
  input: ShopRegistrationInput,
): Promise<{ shop: FirestoreShopRecord; alreadyExisted: boolean }> {
  const validated = validateShopRegistrationInput(input);
  if (!validated.ok || !validated.data) {
    throw new Error(validated.message || 'Please check your shop details.');
  }

  const clean = validated.data;
  const shopPath = `shops/${user.uid}`;
  const shopRef = doc(db, 'shops', user.uid);
  const safeEmail = sanitizeText(user.email || '', SHOP_FIELD_LIMITS.email);

  try {
    const txResult = await runTransaction(db, async (tx) => {
      const existingSnap = await tx.get(shopRef);
      if (existingSnap.exists()) {
        return {
          alreadyExisted: true,
          existingData: existingSnap.data() as Record<string, unknown>,
        };
      }

      tx.set(shopRef, {
        shopName: clean.shopName,
        ownerUid: user.uid,
        ownerEmail: safeEmail,
        ownerName: clean.ownerName,
        shopAddress: clean.shopAddress,
        phoneNumber: clean.phoneNumber,
        description: clean.description,
        language: clean.language,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        status: 'active',
      });

      return { alreadyExisted: false, existingData: null };
    });

    if (txResult.alreadyExisted && txResult.existingData) {
      return {
        alreadyExisted: true,
        shop: parseShopSnapshot(user.uid, txResult.existingData),
      };
    }

    const nowIso = new Date().toISOString();
    return {
      alreadyExisted: false,
      shop: {
        id: user.uid,
        shopName: clean.shopName,
        ownerUid: user.uid,
        ownerEmail: safeEmail,
        ownerName: clean.ownerName,
        shopAddress: clean.shopAddress,
        phoneNumber: clean.phoneNumber,
        description: clean.description,
        language: clean.language,
        createdAt: nowIso,
        updatedAt: nowIso,
        status: 'active',
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, shopPath);
  }
}

/**
 * Updates editable shop fields in Firestore while preserving immutable ownership fields.
 */
export async function updateShopInFirestore(
  shopId: string,
  updates: Partial<{
    shopName: string;
    ownerName: string;
    shopAddress: string;
    phoneNumber: string;
    description: string;
    language: LanguageCode;
  }>,
): Promise<void> {
  const shopPath = `shops/${shopId}`;
  const payload: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };

  if (updates.shopName !== undefined) {
    const cleaned = sanitizeText(updates.shopName, SHOP_FIELD_LIMITS.shopName);
    if (cleaned.length >= 2) payload.shopName = cleaned;
  }
  if (updates.ownerName !== undefined) {
    const cleaned = sanitizeText(updates.ownerName, SHOP_FIELD_LIMITS.ownerName);
    if (cleaned.length >= 2) payload.ownerName = cleaned;
  }
  if (updates.shopAddress !== undefined) {
    payload.shopAddress = sanitizeText(
      updates.shopAddress,
      SHOP_FIELD_LIMITS.shopAddress,
    );
  }
  if (updates.phoneNumber !== undefined) {
    payload.phoneNumber = sanitizeText(
      updates.phoneNumber,
      SHOP_FIELD_LIMITS.phoneNumber,
    );
  }
  if (updates.description !== undefined) {
    payload.description = sanitizeText(
      updates.description,
      SHOP_FIELD_LIMITS.description,
    );
  }
  if (updates.language !== undefined) {
    payload.language = normalizeLanguage(updates.language);
  }

  try {
    await updateDoc(doc(db, 'shops', shopId), payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, shopPath);
  }
}
