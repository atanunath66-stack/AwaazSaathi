export type LanguageCode =
  | 'hinglish'
  | 'hindi'
  | 'english'
  | 'kannada'
  | 'bengali'
  | 'tamil'
  | 'telugu';

export interface ShopProfile {
  id: string;
  ownerName: string;
  shopName: string;
  language: LanguageCode;
  isDemo: boolean;
  createdAt: string;
  ownerUid?: string;
  ownerEmail?: string;
  shopAddress?: string;
  phoneNumber?: string;
  description?: string;
  status?: 'active' | 'inactive';
}

export interface Product {
  id: number;
  shopId: string;
  name: string;
  aliases: string[];
  unit: string;
  stockQty: number;
  pricePerUnit: number | null;
  isDemo: boolean;
  updatedAt: string;
}

export interface SaleItem {
  id?: number;
  productId: number | null;
  productName: string;
  quantity: number;
  unit: string;
  unitPrice: number | null;
  subtotal: number | null;
}

export interface SaleRecord {
  id: number;
  shopId: string;
  clientTxId: string;
  totalAmount: number | null;
  rawTranscript: string;
  status: 'saved' | 'pending_sync' | 'corrected';
  isDemo: boolean;
  createdAt: string;
  items: SaleItem[];
}

export interface Customer {
  id: number;
  shopId: string;
  name: string;
  phone: string | null;
  balance: number;
  isDemo: boolean;
  updatedAt: string;
}

export interface CreditTransaction {
  id: number;
  shopId: string;
  customerId: number;
  customerName: string;
  clientTxId: string;
  type: 'credit' | 'payment';
  amount: number;
  note: string;
  rawTranscript: string;
  status?: 'saved' | 'pending_sync';
  isDemo: boolean;
  createdAt: string;
}

export interface StockMovement {
  id: number;
  shopId: string;
  productId: number;
  productName: string;
  clientTxId: string;
  changeQty: number;
  unit: string;
  reason: 'restock' | 'sale' | 'correction' | 'initial';
  unitPrice: number | null;
  rawTranscript: string;
  status?: 'saved' | 'pending_sync';
  isDemo: boolean;
  createdAt: string;
}

export interface ShopDashboardSummary {
  todaySalesTotal: number;
  todaySalesCount: number;
  yesterdaySalesTotal: number;
  yesterdaySalesCount: number;
  totalCreditOutstanding: number;
  creditCustomerCount: number;
  lowStockProducts: Product[];
}

export interface ShopSnapshot {
  shop: ShopProfile;
  products: Product[];
  sales: SaleRecord[];
  customers: Customer[];
  creditTransactions: CreditTransaction[];
  stockMovements: StockMovement[];
  summary: ShopDashboardSummary;
}

export type AssistantIntent =
  | 'record_sale'
  | 'add_stock'
  | 'add_product'
  | 'record_credit'
  | 'record_payment'
  | 'check_sales'
  | 'check_credit'
  | 'check_stock'
  | 'unknown';

export interface ParsedLineItem {
  productName: string;
  matchedProductId: number | null;
  matchedProductName: string | null;
  quantity: number | null;
  unit: string;
  unitPrice: number | null;
  isUnknownProduct: boolean;
  availableStock: number | null;
}

export interface ParsedCommand {
  intent: AssistantIntent;
  rawTranscript: string;
  items: ParsedLineItem[];
  customerName: string | null;
  amount: number | null;
  missingField:
    | null
    | 'quantity'
    | 'price'
    | 'product'
    | 'unknown_product'
    | 'customer_name'
    | 'amount';
  followUpQuestion: string | null;
  confirmationPrompt: string | null;
  confidence: number;
  source: 'local' | 'gemini';
}

export type PendingOperationType =
  | 'record_sale'
  | 'add_stock'
  | 'add_product'
  | 'record_credit'
  | 'record_payment';

export interface PendingSyncItem {
  clientTxId: string;
  shopId: string;
  type: PendingOperationType;
  payload: Record<string, unknown>;
  displayTitle: string;
  displayDetail: string;
  amount: number | null;
  createdAt: string;
}
