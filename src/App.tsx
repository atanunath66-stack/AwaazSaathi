import { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Home,
  Loader2,
  LogOut,
  Mic,
  RefreshCw,
  Store,
  WifiOff,
  X,
} from 'lucide-react';
import { AuthWelcomeView } from './components/AuthWelcomeView';
import { HomeVoiceView } from './components/HomeVoiceView';
import { RecordsView } from './components/RecordsView';
import { ShopRegistrationView } from './components/ShopRegistrationView';
import { ShopView } from './components/ShopView';
import { api, OfflineNetworkError } from './lib/api';
import { auth } from './lib/firebase';
import {
  findShopByOwnerUid,
  registerShopForOwner,
  resolveGoogleRedirect,
  signInWithGoogle,
  signOutOwner,
  updateShopInFirestore,
  upsertUserProfile,
  type FirestoreShopRecord,
} from './lib/firestoreShop';
import { getCopy, getLanguageOption } from './lib/i18n';
import { parseVoiceCommandLocal } from './lib/nlu';
import {
  clearPendingQueueForShop,
  clearSavedProfile,
  enqueuePendingItem,
  generateClientTxId,
  loadCachedSnapshot,
  loadPendingQueue,
  removePendingItem,
  saveCachedSnapshot,
  saveProfileLocally,
} from './lib/offlineQueue';
import {
  extractFriendlyFirestoreMessage,
  mapFirebaseAuthError,
  type ShopRegistrationInput,
} from './lib/shopValidation';
import { initSpeechVoices } from './lib/speech';
import type {
  LanguageCode,
  ParsedCommand,
  PendingSyncItem,
  ShopSnapshot,
} from './lib/types';

type ActiveTab = 'home' | 'records' | 'shop';

function mergeFirestoreShopIntoSnapshot(
  snapshot: ShopSnapshot,
  fsShop: FirestoreShopRecord,
): ShopSnapshot {
  return {
    ...snapshot,
    shop: {
      ...snapshot.shop,
      id: fsShop.id,
      shopName: fsShop.shopName,
      ownerName: fsShop.ownerName,
      language: fsShop.language,
      isDemo: false,
      ownerUid: fsShop.ownerUid,
      ownerEmail: fsShop.ownerEmail,
      shopAddress: fsShop.shopAddress,
      phoneNumber: fsShop.phoneNumber,
      description: fsShop.description,
      status: fsShop.status,
      createdAt: fsShop.createdAt || snapshot.shop.createdAt,
    },
  };
}

export default function App() {
  // Firebase Authentication & Firestore Shop State
  const [authReady, setAuthReady] = useState<boolean>(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [firestoreShop, setFirestoreShop] = useState<FirestoreShopRecord | null>(null);
  const [shopLoading, setShopLoading] = useState<boolean>(false);
  const [needsRegistration, setNeedsRegistration] = useState<boolean>(false);
  const [isDemoMode, setIsDemoMode] = useState<boolean>(false);

  // Action loading & feedback states
  const [isSigningIn, setIsSigningIn] = useState<boolean>(false);
  const [isOpeningDemo, setIsOpeningDemo] = useState<boolean>(false);
  const [isRegisteringShop, setIsRegisteringShop] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [shopLoadError, setShopLoadError] = useState<string | null>(null);
  const [registrationError, setRegistrationError] = useState<string | null>(null);
  const [registrationSuccessMessage, setRegistrationSuccessMessage] = useState<
    string | null
  >(null);

  // Active Shop Operational State
  const [snapshot, setSnapshot] = useState<ShopSnapshot | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('home');
  const [isOnline, setIsOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true,
  );
  const [pendingItems, setPendingItems] = useState<PendingSyncItem[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [voiceOutputEnabled, setVoiceOutputEnabled] = useState<boolean>(true);
  const [prefillPrompt, setPrefillPrompt] = useState<string | null>(null);

  // Guard against stale async shop loads when auth user switches quickly
  const loadGenerationRef = useRef<number>(0);

  const applySnapshot = useCallback((next: ShopSnapshot) => {
    setSnapshot(next);
    saveProfileLocally(next.shop);
    saveCachedSnapshot(next);
    setPendingItems(loadPendingQueue(next.shop.id));
  }, []);

  const syncPendingForShop = useCallback(
    async (shopId: string) => {
      const queue = loadPendingQueue(shopId);
      if (queue.length === 0) return;
      setIsSyncing(true);
      try {
        let latestSnapshot: ShopSnapshot | null = null;
        for (const item of [...queue].reverse()) {
          if (item.type === 'record_sale') {
            const res = await api.recordSale(
              shopId,
              item.payload as Parameters<typeof api.recordSale>[1],
            );
            latestSnapshot = res.snapshot;
          } else if (item.type === 'add_stock') {
            const res = await api.addStock(
              shopId,
              item.payload as Parameters<typeof api.addStock>[1],
            );
            latestSnapshot = res.snapshot;
          } else if (item.type === 'add_product') {
            const res = await api.addProduct(
              shopId,
              item.payload as Parameters<typeof api.addProduct>[1],
            );
            latestSnapshot = res.snapshot;
          } else if (item.type === 'record_credit' || item.type === 'record_payment') {
            const res = await api.recordCredit(
              shopId,
              item.payload as Parameters<typeof api.recordCredit>[1],
            );
            latestSnapshot = res.snapshot;
          }
          removePendingItem(item.clientTxId);
        }
        setPendingItems(loadPendingQueue(shopId));
        if (latestSnapshot) {
          setSnapshot((prev) =>
            prev
              ? {
                  ...latestSnapshot,
                  shop: {
                    ...prev.shop,
                    ...latestSnapshot.shop,
                    ownerUid: prev.shop.ownerUid,
                    ownerEmail: prev.shop.ownerEmail,
                    shopAddress: prev.shop.shopAddress,
                    phoneNumber: prev.shop.phoneNumber,
                    description: prev.shop.description,
                    status: prev.shop.status,
                  },
                }
              : latestSnapshot,
          );
        }
      } catch {
        setPendingItems(loadPendingQueue(shopId));
      } finally {
        setIsSyncing(false);
      }
    },
    [],
  );

  const loadAuthenticatedOwnerShop = useCallback(
    async (user: User) => {
      const generation = ++loadGenerationRef.current;
      setShopLoading(true);
      setShopLoadError(null);
      setRegistrationError(null);
      setIsDemoMode(false);

      try {
        // Ensure owner user document exists in Firestore users/{uid}
        await upsertUserProfile(user);
        if (generation !== loadGenerationRef.current) return;

        // Look up the owner's shop strictly by Firebase UID
        const foundShop = await findShopByOwnerUid(user.uid);
        if (generation !== loadGenerationRef.current) return;

        if (!foundShop) {
          // Returning or new Google user with no shop -> route smoothly to Shop Registration
          setFirestoreShop(null);
          setSnapshot(null);
          setNeedsRegistration(true);
          return;
        }

        setFirestoreShop(foundShop);
        setNeedsRegistration(false);

        // Sync/ensure operational ledger under exact Firestore shopId (never 404s)
        try {
          const ensured = await api.ensureShop({
            id: foundShop.id,
            ownerName: foundShop.ownerName,
            shopName: foundShop.shopName,
            language: foundShop.language,
          });
          if (generation !== loadGenerationRef.current) return;
          const merged = mergeFirestoreShopIntoSnapshot(ensured, foundShop);
          applySnapshot(merged);
          void syncPendingForShop(foundShop.id);
        } catch (err) {
          if (err instanceof OfflineNetworkError) {
            const cached = loadCachedSnapshot(foundShop.id);
            if (cached && generation === loadGenerationRef.current) {
              applySnapshot(mergeFirestoreShopIntoSnapshot(cached, foundShop));
              return;
            }
          }
          throw err;
        }
      } catch (err) {
        if (generation !== loadGenerationRef.current) return;
        setShopLoadError(extractFriendlyFirestoreMessage(err));
      } finally {
        if (generation === loadGenerationRef.current) {
          setShopLoading(false);
        }
      }
    },
    [applySnapshot, syncPendingForShop],
  );

  const handleOpenDemo = useCallback(
    async (preferredLang?: LanguageCode) => {
      setIsOpeningDemo(true);
      setAuthError(null);
      try {
        let demo = await api.getDemoShop();
        const targetLang = preferredLang ?? 'english';
        if (demo.shop.language !== targetLang) {
          const updated = await api.updateShop(demo.shop.id, {
            language: targetLang,
          });
          demo = { ...demo, shop: updated.shop };
        }
        setIsDemoMode(true);
        setNeedsRegistration(false);
        setShopLoadError(null);
        applySnapshot(demo);
        setActiveTab('home');
      } catch (err) {
        setAuthError(
          err instanceof Error
            ? err.message
            : 'Could not open Demo Shop right now. Please try again.',
        );
      } finally {
        setIsOpeningDemo(false);
      }
    },
    [applySnapshot],
  );

  // Boot: initialize TTS voices, resolve redirect auth result, subscribe to Firebase Auth
  useEffect(() => {
    initSpeechVoices();

    const params = new URLSearchParams(window.location.search);
    const autostartDemo = params.get('autostart') === '1';

    void resolveGoogleRedirect().catch((err) => {
      setAuthError(mapFirebaseAuthError(err));
    });

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);

      if (user) {
        setAuthError(null);
        void loadAuthenticatedOwnerShop(user);
      } else {
        loadGenerationRef.current += 1;
        setFirestoreShop(null);
        setNeedsRegistration(false);
        setShopLoading(false);
        setShopLoadError(null);
        setRegistrationSuccessMessage(null);

        if (autostartDemo) {
          void handleOpenDemo('english');
        } else {
          setSnapshot(null);
          setIsDemoMode(false);
        }
      }
    });

    return () => {
      unsubscribe();
    };
  }, [handleOpenDemo, loadAuthenticatedOwnerShop]);

  // Reset scroll position when switching tabs
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [activeTab]);

  // Monitor online/offline state and auto-sync queued items
  useEffect(() => {
    const onOnline = () => {
      setIsOnline(true);
      if (snapshot?.shop.id) {
        void syncPendingForShop(snapshot.shop.id);
      }
    };
    const onOffline = () => setIsOnline(false);

    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [snapshot?.shop.id, syncPendingForShop]);

  const handleContinueWithGoogle = async () => {
    if (isSigningIn) return;
    setIsSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithGoogle();
      if (result.redirected) {
        // Browser is redirecting to Google Sign-In
        return;
      }
      // onAuthStateChanged will handle loading the owner's shop
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleRegisterShop = async (input: ShopRegistrationInput) => {
    if (!firebaseUser || isRegisteringShop) return;
    setIsRegisteringShop(true);
    setRegistrationError(null);
    try {
      const { shop: createdShop, alreadyExisted } = await registerShopForOwner(
        firebaseUser,
        input,
      );
      setFirestoreShop(createdShop);
      setNeedsRegistration(false);

      const ensured = await api.ensureShop({
        id: createdShop.id,
        ownerName: createdShop.ownerName,
        shopName: createdShop.shopName,
        language: createdShop.language,
      });
      const merged = mergeFirestoreShopIntoSnapshot(ensured, createdShop);
      applySnapshot(merged);
      setActiveTab('home');
      setRegistrationSuccessMessage(
        alreadyExisted
          ? `Welcome back! Opened your existing shop "${createdShop.shopName}".`
          : `Shop registered successfully! "${createdShop.shopName}" is ready.`,
      );
    } catch (err) {
      setRegistrationError(extractFriendlyFirestoreMessage(err));
    } finally {
      setIsRegisteringShop(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setRegistrationSuccessMessage(null);
    setIsDemoMode(false);
    clearSavedProfile();
    setSnapshot(null);
    setFirestoreShop(null);
    setNeedsRegistration(false);
    setActiveTab('home');
    try {
      if (firebaseUser) {
        await signOutOwner();
      }
    } catch (err) {
      setAuthError(mapFirebaseAuthError(err));
    }
  };

  const handleUpdateShopDetails = async (updates: {
    shopName: string;
    ownerName: string;
    shopAddress: string;
    phoneNumber: string;
    description: string;
  }) => {
    if (!snapshot || snapshot.shop.isDemo || !firestoreShop) return;
    await updateShopInFirestore(firestoreShop.id, updates);

    const updatedFs: FirestoreShopRecord = {
      ...firestoreShop,
      ...updates,
      updatedAt: new Date().toISOString(),
    };
    setFirestoreShop(updatedFs);

    try {
      await api.updateShop(firestoreShop.id, {
        shopName: updates.shopName,
        ownerName: updates.ownerName,
      });
    } catch {
      // Firestore already saved; local SQLite sync will catch up next load
    }

    applySnapshot(mergeFirestoreShopIntoSnapshot(snapshot, updatedFs));
  };

  const handleParseTranscript = async (transcript: string): Promise<ParsedCommand> => {
    if (!snapshot) {
      return parseVoiceCommandLocal(transcript, [], 'english');
    }
    try {
      if (!isOnline) {
        return parseVoiceCommandLocal(
          transcript,
          snapshot.products,
          snapshot.shop.language,
        );
      }
      return await api.parseCommand(
        snapshot.shop.id,
        transcript,
        snapshot.shop.language,
      );
    } catch {
      return parseVoiceCommandLocal(
        transcript,
        snapshot.products,
        snapshot.shop.language,
      );
    }
  };

  const applyBackendSnapshotPreservingFirestore = useCallback(
    (next: ShopSnapshot) => {
      if (firestoreShop && !next.shop.isDemo) {
        applySnapshot(mergeFirestoreShopIntoSnapshot(next, firestoreShop));
      } else {
        applySnapshot(next);
      }
    },
    [applySnapshot, firestoreShop],
  );

  const handleConfirmCommand = async (
    command: ParsedCommand,
  ): Promise<{ savedOffline: boolean; spokenMessage: string; summaryText: string }> => {
    if (!snapshot) throw new Error('Shop not loaded');
    const shopId = snapshot.shop.id;
    const copy = getCopy(snapshot.shop.language);
    const clientTxId = generateClientTxId();

    const saveOfflinePending = (
      type: PendingSyncItem['type'],
      payload: Record<string, unknown>,
      displayTitle: string,
      displayDetail: string,
      amount: number | null,
    ) => {
      enqueuePendingItem({
        clientTxId,
        shopId,
        type,
        payload,
        displayTitle,
        displayDetail,
        amount,
        createdAt: new Date().toISOString(),
      });
      setPendingItems(loadPendingQueue(shopId));
      return {
        savedOffline: true,
        spokenMessage: copy.errors.offlineSaved,
        summaryText: `${copy.errors.offlineSaved} (${displayTitle})`,
      };
    };

    if (command.intent === 'record_sale') {
      const itemsPayload = command.items.map((i) => ({
        productId: i.matchedProductId,
        productName: i.matchedProductName ?? i.productName,
        quantity: i.quantity ?? 1,
        unit: i.unit,
        unitPrice: i.unitPrice,
      }));
      const totalAmt = itemsPayload.reduce(
        (sum, i) => (i.unitPrice !== null ? sum + i.unitPrice * i.quantity : sum),
        0,
      );
      const payload = {
        clientTxId,
        items: itemsPayload,
        rawTranscript: command.rawTranscript,
      };
      try {
        const res = await api.recordSale(shopId, payload);
        applyBackendSnapshotPreservingFirestore(res.snapshot);
        return {
          savedOffline: false,
          spokenMessage: copy.saleSavedSpoken,
          summaryText: `${copy.saleSavedSpoken} ${itemsPayload
            .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
            .join(', ')}`,
        };
      } catch (err) {
        if (err instanceof OfflineNetworkError) {
          return saveOfflinePending(
            'record_sale',
            payload,
            itemsPayload
              .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
              .join(', '),
            'Sale',
            totalAmt > 0 ? totalAmt : null,
          );
        }
        throw err;
      }
    }

    if (command.intent === 'add_stock') {
      const itemsPayload = command.items.map((i) => ({
        productId: i.matchedProductId,
        productName: i.matchedProductName ?? i.productName,
        quantity: i.quantity ?? 1,
        unit: i.unit,
        unitPrice: i.unitPrice,
      }));
      const payload = {
        clientTxId,
        items: itemsPayload,
        rawTranscript: command.rawTranscript,
      };
      try {
        const res = await api.addStock(shopId, payload);
        applyBackendSnapshotPreservingFirestore(res.snapshot);
        return {
          savedOffline: false,
          spokenMessage: copy.stockSavedSpoken,
          summaryText: `${copy.stockSavedSpoken} (+${itemsPayload
            .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
            .join(', ')})`,
        };
      } catch (err) {
        if (err instanceof OfflineNetworkError) {
          return saveOfflinePending(
            'add_stock',
            payload,
            `+${itemsPayload
              .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
              .join(', ')}`,
            'Stock Added',
            null,
          );
        }
        throw err;
      }
    }

    if (command.intent === 'add_product') {
      const item = command.items[0];
      const payload = {
        clientTxId,
        name: item?.productName ?? 'New Item',
        unit: item?.unit ?? 'packet',
        stockQty: item?.quantity ?? 0,
        pricePerUnit: item?.unitPrice ?? null,
        rawTranscript: command.rawTranscript,
      };
      try {
        const res = await api.addProduct(shopId, payload);
        applyBackendSnapshotPreservingFirestore(res.snapshot);
        return {
          savedOffline: false,
          spokenMessage: copy.productAddedSpoken,
          summaryText: `${copy.productAddedSpoken} (${payload.name} · ${payload.stockQty} ${payload.unit})`,
        };
      } catch (err) {
        if (err instanceof OfflineNetworkError) {
          return saveOfflinePending(
            'add_product',
            payload,
            `${payload.name} (${payload.stockQty} ${payload.unit})`,
            'New Product',
            payload.pricePerUnit,
          );
        }
        throw err;
      }
    }

    if (command.intent === 'record_credit' || command.intent === 'record_payment') {
      const type = command.intent === 'record_payment' ? 'payment' : 'credit';
      const payload = {
        clientTxId,
        customerName: command.customerName ?? 'Customer',
        type,
        amount: command.amount ?? 0,
        note: type === 'credit' ? 'Unpaid credit' : 'Payment received',
        rawTranscript: command.rawTranscript,
      } as const;
      try {
        const res = await api.recordCredit(shopId, payload);
        applyBackendSnapshotPreservingFirestore(res.snapshot);
        const spoken =
          type === 'credit' ? copy.creditSavedSpoken : copy.paymentSavedSpoken;
        return {
          savedOffline: false,
          spokenMessage: spoken,
          summaryText: `${spoken} (${payload.customerName} · ₹${payload.amount})`,
        };
      } catch (err) {
        if (err instanceof OfflineNetworkError) {
          return saveOfflinePending(
            command.intent,
            payload as unknown as Record<string, unknown>,
            `${payload.customerName} (${type === 'credit' ? 'Credit' : 'Payment'})`,
            type === 'credit' ? 'Customer Credit' : 'Payment Received',
            payload.amount,
          );
        }
        throw err;
      }
    }

    throw new Error('This command could not be saved.');
  };

  const handleChangeLanguage = async (language: LanguageCode) => {
    if (!snapshot) return;
    const optimistic: ShopSnapshot = {
      ...snapshot,
      shop: { ...snapshot.shop, language },
    };
    applySnapshot(optimistic);

    if (firestoreShop && !snapshot.shop.isDemo) {
      setFirestoreShop({ ...firestoreShop, language });
      try {
        await updateShopInFirestore(firestoreShop.id, { language });
      } catch {
        // Keep local preference active if temporarily offline
      }
    }

    try {
      await api.updateShop(snapshot.shop.id, { language });
    } catch {
      // Saved locally even if offline
    }
  };

  // 1. Wait for Firebase Auth initialization before deciding screen (no "Shop not found" flash!)
  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#FAF8F2] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-[#14532D] text-white flex items-center justify-center mb-4">
          <Mic className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2.5 text-lg font-bold text-[#14532D]">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          <span>Checking your account...</span>
        </div>
      </div>
    );
  }

  // 2. Authenticated user: loading their shop record from Firestore
  if (firebaseUser && shopLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F2] flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-[#14532D] text-white flex items-center justify-center mb-4">
          <Store className="w-8 h-8" aria-hidden="true" />
        </div>
        <div className="flex items-center gap-2.5 text-lg font-bold text-[#14532D]">
          <Loader2 className="w-5 h-5 animate-spin" aria-hidden="true" />
          <span>Loading your shop...</span>
        </div>
        <p className="mt-2 text-sm text-[#57534E]">
          Signed in as {firebaseUser.email || firebaseUser.displayName}
        </p>
      </div>
    );
  }

  // 3. Authenticated user: recoverable Firestore load error (with Retry & Log Out)
  if (firebaseUser && shopLoadError && !snapshot && !needsRegistration) {
    return (
      <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex items-center justify-center p-6">
        <div className="w-full max-w-md rounded-3xl bg-white border border-[#E5DFD3] p-8 text-center space-y-5">
          <div className="w-14 h-14 rounded-2xl bg-[#FEF3C7] text-[#B45309] flex items-center justify-center mx-auto">
            <AlertTriangle className="w-7 h-7" aria-hidden="true" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#1C1917]">
              Unable to load your shop
            </h1>
            <p className="mt-2 text-base text-[#57534E] leading-relaxed">
              {shopLoadError}
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              type="button"
              onClick={() => void loadAuthenticatedOwnerShop(firebaseUser)}
              className="flex-1 min-h-[50px] px-5 rounded-2xl bg-[#14532D] text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-[#166534] cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>Try Again</span>
            </button>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="min-h-[50px] px-5 rounded-2xl border border-[#DDD5C5] text-[#57534E] font-semibold text-base flex items-center justify-center gap-2 hover:bg-[#FAF8F2] cursor-pointer"
            >
              <LogOut className="w-4 h-4" aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 4. Authenticated user with no registered shop -> show Shop Registration (never "Shop not found")
  if (firebaseUser && needsRegistration && !isDemoMode) {
    return (
      <ShopRegistrationView
        user={firebaseUser}
        onRegisterShop={handleRegisterShop}
        onSignOut={handleSignOut}
        isSubmitting={isRegisteringShop}
        errorMessage={registrationError}
      />
    );
  }

  // 5. Unauthenticated visitor (not in Demo Mode) -> English Welcome + Continue with Google
  if (!snapshot) {
    return (
      <AuthWelcomeView
        onContinueWithGoogle={handleContinueWithGoogle}
        onOpenDemo={() => handleOpenDemo('english')}
        isSigningIn={isSigningIn}
        isOpeningDemo={isOpeningDemo}
        errorMessage={authError}
      />
    );
  }

  const copy = getCopy(snapshot.shop.language);
  const currentLangOpt = getLanguageOption(snapshot.shop.language);

  return (
    <div className="min-h-screen bg-[#FAF8F2] text-[#1C1917] flex flex-col">
      {/* CLEAN TOP BAR */}
      <header className="sticky top-0 z-30 bg-[#FAF8F2]/95 backdrop-blur-md border-b border-[#E5DFD3]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Shop title */}
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
          >
            <div className="w-8 h-8 rounded-lg bg-[#14532D] text-white flex items-center justify-center shrink-0">
              <Mic className="w-4 h-4" aria-hidden="true" />
            </div>
            <span className="font-bold text-base sm:text-lg text-[#14532D] truncate">
              {snapshot.shop.shopName}
            </span>
          </button>

          {/* Zone 2: Desktop Navigation Links (Home · Records · Shop) */}
          <nav
            aria-label="Primary Navigation"
            className="hidden lg:flex items-center gap-7 text-base font-semibold"
          >
            {(
              [
                { id: 'home', label: copy.nav.home },
                { id: 'records', label: copy.nav.records },
                { id: 'shop', label: copy.nav.shop },
              ] as const
            ).map((item) => {
              const isCurrent = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  aria-current={isCurrent ? 'page' : undefined}
                  className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                    isCurrent
                      ? 'text-[#14532D] border-[#14532D]'
                      : 'text-[#57534E] border-transparent hover:text-[#1C1917]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Offline indicator, language switch, and Logout / Sign In */}
          <div className="flex items-center gap-2 shrink-0">
            {!isOnline && (
              <span
                aria-label="Offline mode"
                className="text-xs font-bold text-[#B45309] inline-flex items-center gap-1"
              >
                <WifiOff className="w-4 h-4" aria-hidden="true" />
                <span>{copy.offlineBadge}</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('shop')}
              data-testid="header-language-btn"
              aria-label={`${copy.languageSelectorLabel}: ${currentLangOpt.displayLabel}`}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#FEF3C7] text-[#14532D] text-xs sm:text-sm font-bold hover:bg-[#FDE68A] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {currentLangOpt.nativeLabel}
            </button>
            {firebaseUser && !snapshot.shop.isDemo ? (
              <button
                type="button"
                data-testid="header-logout-btn"
                onClick={() => void handleSignOut()}
                aria-label="Log Out"
                title="Log Out"
                className="min-h-[40px] px-3 py-1.5 rounded-xl border border-[#DDD5C5] bg-white text-[#57534E] text-xs sm:text-sm font-semibold hover:text-[#1C1917] hover:bg-[#FAF8F2] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                <span className="hidden sm:inline">Log Out</span>
              </button>
            ) : (
              <button
                type="button"
                data-testid="header-exit-demo-btn"
                onClick={() => {
                  setIsDemoMode(false);
                  if (firebaseUser) {
                    void loadAuthenticatedOwnerShop(firebaseUser);
                  } else {
                    setSnapshot(null);
                  }
                }}
                className="min-h-[40px] px-3 py-1.5 rounded-xl bg-[#14532D] text-white text-xs sm:text-sm font-bold hover:bg-[#166534] whitespace-nowrap shrink-0 cursor-pointer"
              >
                {firebaseUser ? 'My Shop' : 'Sign In'}
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Registration Success Toast Banner */}
      {registrationSuccessMessage && (
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            role="status"
            data-testid="registration-success-banner"
            className="rounded-2xl bg-[#ECFDF3] border border-[#86EFAC] px-4 py-3 flex items-center justify-between gap-3 text-sm sm:text-base font-semibold text-[#14532D]"
          >
            <div className="flex items-center gap-2.5">
              <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{registrationSuccessMessage}</span>
            </div>
            <button
              type="button"
              aria-label="Dismiss notification"
              onClick={() => setRegistrationSuccessMessage(null)}
              className="p-1.5 rounded-lg hover:bg-[#DCFCE7] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {activeTab === 'home' && (
          <HomeVoiceView
            snapshot={snapshot}
            isOnline={isOnline}
            pendingCount={pendingItems.length}
            voiceOutputEnabled={voiceOutputEnabled}
            onToggleVoiceOutput={() => setVoiceOutputEnabled((v) => !v)}
            onChangeLanguage={handleChangeLanguage}
            onParseTranscript={handleParseTranscript}
            onConfirmCommand={handleConfirmCommand}
            onNavigateTab={(tab) => setActiveTab(tab)}
            prefillPrompt={prefillPrompt}
            onClearPrefillPrompt={() => setPrefillPrompt(null)}
          />
        )}

        {activeTab === 'records' && (
          <RecordsView
            snapshot={snapshot}
            pendingItems={pendingItems}
            isOnline={isOnline}
            isSyncing={isSyncing}
            onSyncPending={() => syncPendingForShop(snapshot.shop.id)}
            onDeleteSale={async (saleId) => {
              const res = await api.deleteSale(snapshot.shop.id, saleId);
              applyBackendSnapshotPreservingFirestore(res.snapshot);
            }}
            onCorrectSaleQuantity={async (saleId, itemId, quantity) => {
              const res = await api.updateSaleQuantity(
                snapshot.shop.id,
                saleId,
                itemId,
                quantity,
              );
              applyBackendSnapshotPreservingFirestore(res.snapshot);
            }}
            onDeleteCredit={async (txId) => {
              const res = await api.deleteCredit(snapshot.shop.id, txId);
              applyBackendSnapshotPreservingFirestore(res.snapshot);
            }}
          />
        )}

        {activeTab === 'shop' && (
          <ShopView
            snapshot={snapshot}
            userPhotoUrl={firebaseUser?.photoURL}
            userEmail={firebaseUser?.email}
            isAuthenticated={Boolean(firebaseUser)}
            onChangeLanguage={handleChangeLanguage}
            onUpdateShopDetails={
              firebaseUser && !snapshot.shop.isDemo
                ? handleUpdateShopDetails
                : undefined
            }
            onSignOut={firebaseUser ? handleSignOut : undefined}
            onResetDemo={async () => {
              const reset = await api.resetDemoShop(snapshot.shop.id);
              clearPendingQueueForShop(snapshot.shop.id);
              applySnapshot(reset);
            }}
            onSwitchToSetup={() => {
              setIsDemoMode(false);
              if (firebaseUser) {
                void loadAuthenticatedOwnerShop(firebaseUser);
              } else {
                setSnapshot(null);
              }
            }}
            onSwitchToDemo={() => handleOpenDemo(snapshot.shop.language)}
            onAddProductManual={async (input) => {
              const res = await api.addProduct(snapshot.shop.id, {
                ...input,
                clientTxId: generateClientTxId(),
              });
              applyBackendSnapshotPreservingFirestore(res.snapshot);
            }}
            onVoiceAddProduct={() => {
              setPrefillPrompt(copy.shortcutSamples.addProductPrefill);
              setActiveTab('home');
            }}
            onQuickCreditAction={async (input) => {
              const res = await api.recordCredit(snapshot.shop.id, {
                clientTxId: generateClientTxId(),
                customerName: input.customerName,
                type: input.type,
                amount: input.amount,
                rawTranscript: `${input.customerName} ${input.type} ₹${input.amount}`,
              });
              applyBackendSnapshotPreservingFirestore(res.snapshot);
            }}
          />
        )}
      </main>

      {/* MOBILE FIXED BOTTOM NAVIGATION — Home, Records, Shop */}
      <nav
        aria-label="Mobile Navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#E5DFD3] pb-safe"
      >
        <div className="grid grid-cols-3 h-16">
          {(
            [
              { id: 'home', label: copy.nav.home, Icon: Home },
              { id: 'records', label: copy.nav.records, Icon: ClipboardList },
              { id: 'shop', label: copy.nav.shop, Icon: Store },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center justify-center gap-1 min-h-[48px] transition-colors cursor-pointer ${
                  active ? 'text-[#14532D]' : 'text-[#78716C]'
                }`}
              >
                <Icon
                  className={`w-6 h-6 ${active ? 'stroke-[2.5]' : 'stroke-[1.8]'}`}
                  aria-hidden="true"
                />
                <span className={`text-xs ${active ? 'font-bold' : 'font-medium'}`}>
                  {label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
