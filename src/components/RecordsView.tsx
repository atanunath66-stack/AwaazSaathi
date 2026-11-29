import { useState } from 'react';
import {
  Check,
  Clock,
  Pencil,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { formatRupees, getCopy } from '../lib/i18n';
import type {
  PendingSyncItem,
  SaleRecord,
  ShopSnapshot,
} from '../lib/types';

type RecordFilter = 'all' | 'sales' | 'stock' | 'credit';

interface RecordsViewProps {
  snapshot: ShopSnapshot;
  pendingItems: PendingSyncItem[];
  isOnline: boolean;
  isSyncing: boolean;
  onSyncPending: () => Promise<void>;
  onDeleteSale: (saleId: number) => Promise<void>;
  onCorrectSaleQuantity: (
    saleId: number,
    itemId: number,
    quantity: number,
  ) => Promise<void>;
  onDeleteCredit: (txId: number) => Promise<void>;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export function RecordsView({
  snapshot,
  pendingItems,
  isOnline,
  isSyncing,
  onSyncPending,
  onDeleteSale,
  onCorrectSaleQuantity,
  onDeleteCredit,
}: RecordsViewProps) {
  const { shop, sales, stockMovements, creditTransactions, summary } = snapshot;
  const copy = getCopy(shop.language);
  const recCopy = copy.records;

  const [filter, setFilter] = useState<RecordFilter>('all');
  const [confirmDelete, setConfirmDelete] = useState<
    | { kind: 'sale'; id: number; label: string }
    | { kind: 'credit'; id: number; label: string }
    | null
  >(null);
  const [editingSale, setEditingSale] = useState<{
    saleId: number;
    itemId: number;
    productName: string;
    unit: string;
    quantity: string;
  } | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  const restockMovements = stockMovements.filter(
    (m) => m.reason === 'restock' || m.reason === 'initial',
  );

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setBusyId(`${confirmDelete.kind}-${confirmDelete.id}`);
    setFeedbackError(null);
    try {
      if (confirmDelete.kind === 'sale') {
        await onDeleteSale(confirmDelete.id);
      } else {
        await onDeleteCredit(confirmDelete.id);
      }
      setConfirmDelete(null);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : copy.errors.saveFailed);
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveCorrection = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSale) return;
    const qty = Number(editingSale.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      setFeedbackError(copy.errors.quantityUnclear);
      return;
    }
    setBusyId(`edit-${editingSale.saleId}`);
    setFeedbackError(null);
    try {
      await onCorrectSaleQuantity(editingSale.saleId, editingSale.itemId, qty);
      setEditingSale(null);
    } catch (err) {
      setFeedbackError(err instanceof Error ? err.message : copy.errors.saveFailed);
    } finally {
      setBusyId(null);
    }
  };

  const renderSaleCard = (sale: SaleRecord) => {
    const primaryItem = sale.items[0];
    const title = sale.items
      .map((i) => `${i.quantity} ${i.unit} ${i.productName}`)
      .join(', ');
    const statusText = sale.isDemo
      ? recCopy.statusDemo
      : sale.status === 'corrected'
        ? recCopy.statusCorrected
        : recCopy.statusSaved;

    return (
      <article
        key={`sale-${sale.id}`}
        data-testid="sale-record-card"
        className="rounded-2xl bg-white border border-[#E5DFD3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="min-w-0 flex-1">
          <div className="text-xs font-medium text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
            <span className="font-semibold text-[#14532D]">{recCopy.saleTag}</span>
            <span aria-hidden="true">·</span>
            <span>{formatDateTime(sale.createdAt)}</span>
            <span aria-hidden="true">·</span>
            <span>{statusText}</span>
          </div>
          <h3 className="text-lg font-bold text-[#1C1917] leading-snug">{title}</h3>
          {sale.rawTranscript && (
            <p className="text-sm text-[#57534E] mt-1 truncate">
              “{sale.rawTranscript}”
            </p>
          )}
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
          <div className="text-left sm:text-right">
            <span className="text-xl font-extrabold text-[#14532D] tabular-nums block">
              {formatRupees(sale.totalAmount)}
            </span>
            <span className="text-xs text-[#57534E]">
              {sale.totalAmount !== null ? recCopy.totalAmount : recCopy.noPrice}
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {primaryItem?.id && (
              <button
                type="button"
                aria-label={`${recCopy.editModalTitle}: ${title}`}
                onClick={() =>
                  setEditingSale({
                    saleId: sale.id,
                    itemId: primaryItem.id!,
                    productName: primaryItem.productName,
                    unit: primaryItem.unit,
                    quantity: String(primaryItem.quantity),
                  })
                }
                className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5DFD3] text-[#57534E] hover:text-[#14532D] hover:bg-[#FAF8F2] flex items-center justify-center transition-colors cursor-pointer"
              >
                <Pencil className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              aria-label={`${recCopy.deleteModalTitle}: ${title}`}
              onClick={() =>
                setConfirmDelete({ kind: 'sale', id: sale.id, label: title })
              }
              className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5DFD3] text-[#57534E] hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12">
      <div className="mb-6">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917]">
          {recCopy.title}
        </h1>
        <p className="text-base text-[#57534E] mt-1">{recCopy.subtitle}</p>
      </div>

      {/* Simple 3-card summary strip */}
      <section
        aria-label={recCopy.title}
        className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6"
      >
        <div className="rounded-2xl bg-white border border-[#E5DFD3] p-5">
          <span className="text-sm font-medium text-[#57534E] block">
            {recCopy.todaySales}
          </span>
          <span
            data-testid="records-today-total"
            className="text-3xl font-extrabold text-[#14532D] tabular-nums mt-1 block"
          >
            {formatRupees(summary.todaySalesTotal)}
          </span>
          <span className="text-xs text-[#57534E] mt-1 block">
            {recCopy.salesSavedToday(summary.todaySalesCount)}
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5DFD3] p-5">
          <span className="text-sm font-medium text-[#57534E] block">
            {recCopy.yesterdaySales}
          </span>
          <span className="text-3xl font-extrabold text-[#1C1917] tabular-nums mt-1 block">
            {formatRupees(summary.yesterdaySalesTotal)}
          </span>
          <span className="text-xs text-[#57534E] mt-1 block">
            {recCopy.salesYesterday(summary.yesterdaySalesCount)}
          </span>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5DFD3] p-5">
          <span className="text-sm font-medium text-[#57534E] block">
            {recCopy.totalCredit}
          </span>
          <span className="text-3xl font-extrabold text-[#B45309] tabular-nums mt-1 block">
            {formatRupees(summary.totalCreditOutstanding)}
          </span>
          <span className="text-xs text-[#57534E] mt-1 block">
            {recCopy.customersPending(summary.creditCustomerCount)}
          </span>
        </div>
      </section>

      {/* Pending Offline Records (if any) */}
      {pendingItems.length > 0 && (
        <section
          aria-label="Pending Offline Sync"
          className="mb-6 rounded-2xl bg-[#FEF3C7] border border-[#F59E0B] p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
            <div className="flex items-center gap-2 text-[#78350F] font-bold text-lg">
              <Clock className="w-5 h-5" aria-hidden="true" />
              <span>{recCopy.pendingTitle(pendingItems.length)}</span>
            </div>
            <button
              type="button"
              disabled={!isOnline || isSyncing}
              onClick={() => void onSyncPending()}
              className="min-h-[44px] px-4 rounded-xl bg-[#14532D] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#166534] cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-4 h-4 ${isSyncing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isSyncing ? recCopy.syncing : recCopy.syncNow}</span>
            </button>
          </div>
          <div className="space-y-2">
            {pendingItems.map((item) => (
              <div
                key={item.clientTxId}
                className="rounded-xl bg-white/90 px-4 py-3 flex items-center justify-between gap-3 text-sm"
              >
                <div>
                  <p className="font-bold text-[#1C1917]">{item.displayTitle}</p>
                  <p className="text-xs text-[#57534E]">
                    {item.displayDetail} · {formatDateTime(item.createdAt)}
                  </p>
                </div>
                {item.amount !== null && (
                  <span className="font-bold text-[#14532D] tabular-nums">
                    {formatRupees(item.amount)}
                  </span>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {feedbackError && (
        <p
          role="alert"
          className="mb-4 text-sm font-semibold text-red-700 bg-red-50 px-4 py-3 rounded-xl"
        >
          {feedbackError}
        </p>
      )}

      {/* Segmented Filter Control */}
      <div
        role="tablist"
        aria-label={recCopy.title}
        className="flex flex-wrap items-center gap-2 mb-5 p-1.5 bg-[#F3EFE4] rounded-2xl w-full sm:w-fit"
      >
        {(
          [
            { id: 'all', label: recCopy.filterAll },
            { id: 'sales', label: `${recCopy.filterSales} (${sales.length})` },
            { id: 'stock', label: `${recCopy.filterStock} (${restockMovements.length})` },
            { id: 'credit', label: `${recCopy.filterCredit} (${creditTransactions.length})` },
          ] as const
        ).map((tab) => {
          const active = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilter(tab.id)}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? 'bg-[#14532D] text-white'
                  : 'text-[#57534E] hover:text-[#1C1917]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Record Cards List */}
      <div className="space-y-3">
        {(filter === 'all' || filter === 'sales') &&
          sales.map((sale) => renderSaleCard(sale))}

        {(filter === 'all' || filter === 'credit') &&
          creditTransactions.map((tx) => (
            <article
              key={`credit-${tx.id}`}
              data-testid="credit-record-card"
              className="rounded-2xl bg-white border border-[#E5DFD3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
                  <span
                    className={`font-semibold ${
                      tx.type === 'credit' ? 'text-[#B45309]' : 'text-[#14532D]'
                    }`}
                  >
                    {tx.type === 'credit' ? recCopy.creditTag : recCopy.paymentTag}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(tx.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{tx.isDemo ? recCopy.statusDemo : recCopy.statusSaved}</span>
                </div>
                <h3 className="text-lg font-bold text-[#1C1917]">
                  {tx.customerName}
                </h3>
                <p className="text-sm text-[#57534E] mt-0.5">{tx.note}</p>
              </div>

              <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                <div className="text-left sm:text-right">
                  <span
                    className={`text-xl font-extrabold tabular-nums block ${
                      tx.type === 'credit' ? 'text-[#B45309]' : 'text-[#14532D]'
                    }`}
                  >
                    {tx.type === 'credit' ? '+' : '−'}
                    {formatRupees(tx.amount)}
                  </span>
                  <span className="text-xs text-[#57534E]">
                    {tx.type === 'credit'
                      ? recCopy.addedToCredit
                      : recCopy.paymentReceived}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={`${recCopy.deleteModalTitle}: ${tx.customerName}`}
                  onClick={() =>
                    setConfirmDelete({
                      kind: 'credit',
                      id: tx.id,
                      label: `${tx.customerName} (${formatRupees(tx.amount)})`,
                    })
                  }
                  className="min-h-[44px] min-w-[44px] rounded-xl border border-[#E5DFD3] text-[#57534E] hover:text-red-700 hover:bg-red-50 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}

        {(filter === 'all' || filter === 'stock') &&
          restockMovements.map((mov) => (
            <article
              key={`stock-${mov.id}`}
              data-testid="stock-record-card"
              className="rounded-2xl bg-white border border-[#E5DFD3] p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0 flex-1">
                <div className="text-xs font-medium text-[#57534E] flex flex-wrap items-center gap-x-2 gap-y-0.5 mb-1">
                  <span className="font-semibold text-[#14532D]">
                    {mov.reason === 'initial'
                      ? recCopy.openingStockTag
                      : recCopy.stockAddedTag}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatDateTime(mov.createdAt)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{mov.isDemo ? recCopy.statusDemo : recCopy.statusSaved}</span>
                </div>
                <h3 className="text-lg font-bold text-[#1C1917]">
                  {mov.productName} · +{mov.changeQty} {mov.unit}
                </h3>
                {mov.rawTranscript && (
                  <p className="text-sm text-[#57534E] mt-0.5 truncate">
                    “{mov.rawTranscript}”
                  </p>
                )}
              </div>

              <div className="text-left sm:text-right shrink-0">
                <span className="text-lg font-bold text-[#1C1917] tabular-nums block">
                  {mov.unitPrice !== null
                    ? `${formatRupees(mov.unitPrice)}/${mov.unit}`
                    : recCopy.stockUpdated}
                </span>
              </div>
            </article>
          ))}

        {((filter === 'sales' && sales.length === 0) ||
          (filter === 'stock' && restockMovements.length === 0) ||
          (filter === 'credit' && creditTransactions.length === 0) ||
          (filter === 'all' &&
            sales.length === 0 &&
            restockMovements.length === 0 &&
            creditTransactions.length === 0)) && (
          <div className="rounded-2xl bg-white border border-[#E5DFD3] p-8 text-center">
            <p className="text-lg font-bold text-[#1C1917]">{recCopy.emptyTitle}</p>
            <p className="text-sm text-[#57534E] mt-1">{recCopy.emptySubtitle}</p>
          </div>
        )}
      </div>

      {/* CORRECTION MODAL */}
      {editingSale && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-sale-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveCorrection}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 border border-[#E5DFD3]"
          >
            <div className="flex items-center justify-between">
              <h2 id="edit-sale-title" className="text-xl font-bold text-[#1C1917]">
                {recCopy.editModalTitle}
              </h2>
              <button
                type="button"
                aria-label={copy.cancelBtn}
                onClick={() => setEditingSale(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#57534E] hover:bg-[#FAF8F2] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <p className="text-base text-[#57534E]">
              {recCopy.editModalHint(editingSale.productName, editingSale.unit)}
            </p>

            <div>
              <label
                htmlFor="correct-qty-input"
                className="block text-sm font-semibold text-[#1C1917] mb-1"
              >
                {recCopy.newQtyLabel(editingSale.unit)}
              </label>
              <input
                id="correct-qty-input"
                type="number"
                step="0.5"
                min="0.5"
                required
                value={editingSale.quantity}
                onChange={(e) =>
                  setEditingSale({ ...editingSale, quantity: e.target.value })
                }
                className="w-full min-h-[54px] px-4 rounded-xl border-2 border-[#DDD5C5] text-xl font-bold tabular-nums focus:border-[#14532D]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                disabled={busyId !== null}
                className="min-h-[52px] rounded-xl bg-[#14532D] text-white font-bold text-base flex items-center justify-center gap-2 hover:bg-[#166534] cursor-pointer disabled:opacity-60"
              >
                <Check className="w-5 h-5" aria-hidden="true" />
                <span>{copy.saveBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setEditingSale(null)}
                className="min-h-[52px] rounded-xl border border-[#DDD5C5] text-[#1C1917] font-semibold text-base hover:bg-[#FAF8F2] cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {confirmDelete && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-confirm-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 border border-[#E5DFD3]">
            <h2 id="delete-confirm-title" className="text-xl font-bold text-[#1C1917]">
              {recCopy.deleteModalTitle}
            </h2>
            <p className="text-base text-[#57534E]">
              {recCopy.deleteModalHint(confirmDelete.label)}
            </p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleConfirmDelete()}
                className="min-h-[52px] rounded-xl bg-red-700 text-white font-bold text-base hover:bg-red-800 cursor-pointer disabled:opacity-60"
              >
                {recCopy.confirmDeleteBtn}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="min-h-[52px] rounded-xl border border-[#DDD5C5] text-[#1C1917] font-semibold text-base hover:bg-[#FAF8F2] cursor-pointer"
              >
                {recCopy.keepRecordBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
