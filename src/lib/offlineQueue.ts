import type { PendingSyncItem, ShopProfile, ShopSnapshot } from './types';

const PROFILE_KEY = 'awaazsaathi_active_shop_v1';
const SNAPSHOT_PREFIX = 'awaazsaathi_snapshot_v1_';
const QUEUE_KEY = 'awaazsaathi_pending_queue_v1';

export function generateClientTxId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `tx_${crypto.randomUUID()}`;
  }
  return `tx_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;
}

export function loadSavedProfile(): ShopProfile | null {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) return null;
    return JSON.parse(raw) as ShopProfile;
  } catch {
    return null;
  }
}

export function saveProfileLocally(profile: ShopProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // Storage quota exceeded — ignore gracefully
  }
}

export function clearSavedProfile(): void {
  try {
    localStorage.removeItem(PROFILE_KEY);
  } catch {
    // ignore
  }
}

export function loadCachedSnapshot(shopId: string): ShopSnapshot | null {
  try {
    const raw = localStorage.getItem(`${SNAPSHOT_PREFIX}${shopId}`);
    if (!raw) return null;
    return JSON.parse(raw) as ShopSnapshot;
  } catch {
    return null;
  }
}

export function saveCachedSnapshot(snapshot: ShopSnapshot): void {
  try {
    localStorage.setItem(
      `${SNAPSHOT_PREFIX}${snapshot.shop.id}`,
      JSON.stringify(snapshot),
    );
  } catch {
    // ignore
  }
}

export function loadPendingQueue(shopId?: string): PendingSyncItem[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY);
    if (!raw) return [];
    const all = JSON.parse(raw) as PendingSyncItem[];
    return shopId ? all.filter((item) => item.shopId === shopId) : all;
  } catch {
    return [];
  }
}

export function enqueuePendingItem(item: PendingSyncItem): PendingSyncItem[] {
  const existing = loadPendingQueue();
  // Prevent duplicate clientTxId in queue
  if (existing.some((x) => x.clientTxId === item.clientTxId)) {
    return existing;
  }
  const updated = [item, ...existing];
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function removePendingItem(clientTxId: string): PendingSyncItem[] {
  const updated = loadPendingQueue().filter((x) => x.clientTxId !== clientTxId);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

export function clearPendingQueueForShop(shopId: string): void {
  const remaining = loadPendingQueue().filter((x) => x.shopId !== shopId);
  try {
    localStorage.setItem(QUEUE_KEY, JSON.stringify(remaining));
  } catch {
    // ignore
  }
}
