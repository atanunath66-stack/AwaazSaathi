import type {
  CreditTransaction,
  LanguageCode,
  ParsedCommand,
  Product,
  SaleRecord,
  ShopProfile,
  ShopSnapshot,
  StockMovement,
} from './types';

export class OfflineNetworkError extends Error {
  constructor(message = 'Network unavailable') {
    super(message);
    this.name = 'OfflineNetworkError';
  }
}

export class ApiHttpError extends Error {
  status: number;
  code: string;
  constructor(message: string, status: number, code = 'API_ERROR') {
    super(message);
    this.name = 'ApiHttpError';
    this.status = status;
    this.code = code;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new OfflineNetworkError();
  }

  let response: Response;
  try {
    response = await fetch(url, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
    });
  } catch {
    throw new OfflineNetworkError();
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    // Non-JSON response
  }

  if (!response.ok) {
    const errObj = (data ?? {}) as { error?: string; code?: string };
    throw new ApiHttpError(
      errObj.error || `Request failed (${response.status})`,
      response.status,
      errObj.code || 'API_ERROR',
    );
  }

  return data as T;
}

export const api = {
  getDemoShop(): Promise<ShopSnapshot> {
    return requestJson<ShopSnapshot>('/api/shops/demo');
  },

  createShop(input: {
    ownerName: string;
    shopName: string;
    language: LanguageCode;
  }): Promise<ShopSnapshot> {
    return requestJson<ShopSnapshot>('/api/shops', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  ensureShop(input: {
    id: string;
    ownerName: string;
    shopName: string;
    language: LanguageCode;
  }): Promise<ShopSnapshot> {
    return requestJson<ShopSnapshot>('/api/shops/ensure', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  getShop(shopId: string): Promise<ShopSnapshot> {
    return requestJson<ShopSnapshot>(`/api/shops/${encodeURIComponent(shopId)}`);
  },

  updateShop(
    shopId: string,
    updates: Partial<{ ownerName: string; shopName: string; language: LanguageCode }>,
  ): Promise<{ shop: ShopProfile }> {
    return requestJson<{ shop: ShopProfile }>(
      `/api/shops/${encodeURIComponent(shopId)}`,
      {
        method: 'PATCH',
        body: JSON.stringify(updates),
      },
    );
  },

  resetDemoShop(shopId: string): Promise<ShopSnapshot> {
    return requestJson<ShopSnapshot>(
      `/api/shops/${encodeURIComponent(shopId)}/reset-demo`,
      { method: 'POST' },
    );
  },

  parseCommand(
    shopId: string,
    transcript: string,
    language: LanguageCode,
  ): Promise<ParsedCommand> {
    return requestJson<ParsedCommand>(
      `/api/shops/${encodeURIComponent(shopId)}/parse`,
      {
        method: 'POST',
        body: JSON.stringify({ transcript, language }),
      },
    );
  },

  createLiveSession(
    shopId: string,
    language: LanguageCode,
    idToken?: string | null,
  ): Promise<{ ticket: string; expiresAt: number; model: string; wsPath: string }> {
    return requestJson('/api/live-voice/session', {
      method: 'POST',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      body: JSON.stringify({ shopId, language }),
    });
  },

  transcribeAudio(
    shopId: string,
    payload: { audioBase64: string; mimeType: string; language: LanguageCode },
    idToken?: string | null,
  ): Promise<{ transcript: string; model: string }> {
    return requestJson(`/api/shops/${encodeURIComponent(shopId)}/transcribe`, {
      method: 'POST',
      headers: idToken ? { Authorization: `Bearer ${idToken}` } : undefined,
      body: JSON.stringify(payload),
    });
  },

  recordSale(
    shopId: string,
    payload: {
      clientTxId: string;
      items: Array<{
        productId?: number | null;
        productName: string;
        quantity: number;
        unit: string;
        unitPrice: number | null;
      }>;
      rawTranscript: string;
    },
  ): Promise<{ sale: SaleRecord; snapshot: ShopSnapshot }> {
    return requestJson(`/api/shops/${encodeURIComponent(shopId)}/sales`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateSaleQuantity(
    shopId: string,
    saleId: number,
    itemId: number,
    quantity: number,
  ): Promise<{ sale: SaleRecord; snapshot: ShopSnapshot }> {
    return requestJson(
      `/api/shops/${encodeURIComponent(shopId)}/sales/${saleId}`,
      {
        method: 'PATCH',
        body: JSON.stringify({ itemId, quantity }),
      },
    );
  },

  deleteSale(
    shopId: string,
    saleId: number,
  ): Promise<{ ok: boolean; snapshot: ShopSnapshot }> {
    return requestJson(
      `/api/shops/${encodeURIComponent(shopId)}/sales/${saleId}`,
      { method: 'DELETE' },
    );
  },

  addStock(
    shopId: string,
    payload: {
      clientTxId: string;
      items: Array<{
        productId?: number | null;
        productName: string;
        quantity: number;
        unit: string;
        unitPrice?: number | null;
      }>;
      rawTranscript: string;
    },
  ): Promise<{ movements: StockMovement[]; snapshot: ShopSnapshot }> {
    return requestJson(`/api/shops/${encodeURIComponent(shopId)}/stock`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  addProduct(
    shopId: string,
    payload: {
      clientTxId?: string;
      name: string;
      unit: string;
      stockQty: number;
      pricePerUnit: number | null;
      rawTranscript?: string;
    },
  ): Promise<{ product: Product; snapshot: ShopSnapshot }> {
    return requestJson(`/api/shops/${encodeURIComponent(shopId)}/products`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  recordCredit(
    shopId: string,
    payload: {
      clientTxId: string;
      customerName: string;
      type: 'credit' | 'payment';
      amount: number;
      note?: string;
      rawTranscript: string;
    },
  ): Promise<{ transaction: CreditTransaction; snapshot: ShopSnapshot }> {
    return requestJson(`/api/shops/${encodeURIComponent(shopId)}/credits`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  deleteCredit(
    shopId: string,
    txId: number,
  ): Promise<{ ok: boolean; snapshot: ShopSnapshot }> {
    return requestJson(
      `/api/shops/${encodeURIComponent(shopId)}/credits/${txId}`,
      { method: 'DELETE' },
    );
  },
};
