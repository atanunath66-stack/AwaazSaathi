import { useEffect, useState } from 'react';
import {
  Check,
  LogOut,
  MapPin,
  Mic,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Store,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { formatRupees, getCopy, LANGUAGE_OPTIONS } from '../lib/i18n';
import { SHOP_FIELD_LIMITS } from '../lib/shopValidation';
import { getVoiceSupportInfo, subscribeSpeechVoices } from '../lib/speech';
import type { LanguageCode, ShopSnapshot } from '../lib/types';

interface ShopViewProps {
  snapshot: ShopSnapshot;
  userPhotoUrl?: string | null;
  userEmail?: string | null;
  isAuthenticated?: boolean;
  onChangeLanguage: (lang: LanguageCode) => Promise<void>;
  onUpdateShopDetails?: (updates: {
    shopName: string;
    ownerName: string;
    shopAddress: string;
    phoneNumber: string;
    description: string;
  }) => Promise<void>;
  onSignOut?: () => Promise<void>;
  onResetDemo: () => Promise<void>;
  onSwitchToSetup: () => void;
  onSwitchToDemo: () => Promise<void>;
  onAddProductManual: (input: {
    name: string;
    unit: string;
    stockQty: number;
    pricePerUnit: number | null;
  }) => Promise<void>;
  onVoiceAddProduct: () => void;
  onQuickCreditAction: (input: {
    customerName: string;
    type: 'credit' | 'payment';
    amount: number;
  }) => Promise<void>;
}

const EMBLEM_IMG = '/src/assets/images/awaazsaathi_shop_emblem_1795950123762.jpg';

export function ShopView({
  snapshot,
  userPhotoUrl,
  userEmail,
  isAuthenticated = false,
  onChangeLanguage,
  onUpdateShopDetails,
  onSignOut,
  onResetDemo,
  onSwitchToSetup,
  onSwitchToDemo,
  onAddProductManual,
  onVoiceAddProduct,
  onQuickCreditAction,
}: ShopViewProps) {
  const { shop, products, customers } = snapshot;
  const copy = getCopy(shop.language);
  const shopCopy = copy.shop;

  const [imgError, setImgError] = useState(false);
  const [showEditShop, setShowEditShop] = useState(false);
  const [editShopName, setEditShopName] = useState(shop.shopName);
  const [editOwnerName, setEditOwnerName] = useState(shop.ownerName);
  const [editAddress, setEditAddress] = useState(shop.shopAddress ?? '');
  const [editPhone, setEditPhone] = useState(shop.phoneNumber ?? '');
  const [editDescription, setEditDescription] = useState(shop.description ?? '');
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newName, setNewName] = useState('');
  const [newUnit, setNewUnit] = useState('packet');
  const [newQty, setNewQty] = useState('20');
  const [newPrice, setNewPrice] = useState('50');
  const [showCreditModal, setShowCreditModal] = useState<{
    customerName: string;
    type: 'credit' | 'payment';
  } | null>(null);
  const [creditAmount, setCreditAmount] = useState('');
  const [confirmDemoReset, setConfirmDemoReset] = useState(false);
  const [busy, setBusy] = useState(false);
  const [statusNote, setStatusNote] = useState<string | null>(null);
  const [voiceSupport, setVoiceSupport] = useState(() =>
    getVoiceSupportInfo(shop.language),
  );

  useEffect(() => {
    setEditShopName(shop.shopName);
    setEditOwnerName(shop.ownerName);
    setEditAddress(shop.shopAddress ?? '');
    setEditPhone(shop.phoneNumber ?? '');
    setEditDescription(shop.description ?? '');
  }, [shop.shopName, shop.ownerName, shop.shopAddress, shop.phoneNumber, shop.description]);

  useEffect(() => {
    setVoiceSupport(getVoiceSupportInfo(shop.language));
    return subscribeSpeechVoices(() => {
      setVoiceSupport(getVoiceSupportInfo(shop.language));
    });
  }, [shop.language]);

  const handleSaveShopDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onUpdateShopDetails || !editShopName.trim() || !editOwnerName.trim()) return;
    setBusy(true);
    setStatusNote(null);
    try {
      await onUpdateShopDetails({
        shopName: editShopName.trim(),
        ownerName: editOwnerName.trim(),
        shopAddress: editAddress.trim(),
        phoneNumber: editPhone.trim(),
        description: editDescription.trim(),
      });
      setShowEditShop(false);
      setStatusNote('Shop details updated and saved to your account.');
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : copy.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleAddProductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    setStatusNote(null);
    try {
      await onAddProductManual({
        name: newName.trim(),
        unit: newUnit,
        stockQty: Number(newQty) || 0,
        pricePerUnit: newPrice ? Number(newPrice) : null,
      });
      setShowAddProduct(false);
      setNewName('');
      setNewQty('20');
      setNewPrice('50');
      setStatusNote(shopCopy.itemSavedNote);
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : copy.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleCreditSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!showCreditModal) return;
    const amt = Number(creditAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    setBusy(true);
    setStatusNote(null);
    try {
      await onQuickCreditAction({
        customerName: showCreditModal.customerName,
        type: showCreditModal.type,
        amount: amt,
      });
      setStatusNote(
        showCreditModal.type === 'credit'
          ? `${copy.creditSavedSpoken} (${showCreditModal.customerName} · ${formatRupees(amt)})`
          : `${copy.paymentSavedSpoken} (${showCreditModal.customerName} · ${formatRupees(amt)})`,
      );
      setShowCreditModal(null);
      setCreditAmount('');
    } catch (err) {
      setStatusNote(err instanceof Error ? err.message : copy.errors.saveFailed);
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async () => {
    setBusy(true);
    setStatusNote(null);
    try {
      await onResetDemo();
      setConfirmDemoReset(false);
      setStatusNote(shopCopy.resetDoneNote);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12 space-y-6">
      {/* Shop Profile Header Card */}
      <section className="rounded-3xl bg-white border border-[#E5DFD3] p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl overflow-hidden bg-[#FAF8F2] border border-[#E5DFD3] shrink-0">
              {userPhotoUrl && !shop.isDemo && !imgError ? (
                <img
                  src={userPhotoUrl}
                  alt={shop.ownerName}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : !imgError ? (
                <img
                  src={EMBLEM_IMG}
                  alt="AwaazSaathi shop emblem"
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-[#ECFDF3] text-[#14532D]">
                  <Store className="w-8 h-8" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#14532D]">
                {shop.isDemo ? shopCopy.demoModeLabel : shopCopy.yourShopLabel}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-[#1C1917] leading-tight">
                {shop.shopName}
              </h1>
              <p className="text-base text-[#57534E] mt-0.5">
                {shopCopy.ownerLabel}:{' '}
                <strong className="text-[#1C1917]">{shop.ownerName}</strong>
                {(userEmail || shop.ownerEmail) && !shop.isDemo ? (
                  <span className="text-sm text-[#78716C]">
                    {' '}
                    · {userEmail || shop.ownerEmail}
                  </span>
                ) : null}
              </p>
              {(shop.shopAddress || shop.phoneNumber || shop.description) && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#57534E]">
                  {shop.shopAddress && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#14532D]" aria-hidden="true" />
                      <span>{shop.shopAddress}</span>
                    </span>
                  )}
                  {shop.phoneNumber && (
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3.5 h-3.5 text-[#14532D]" aria-hidden="true" />
                      <span>{shop.phoneNumber}</span>
                    </span>
                  )}
                  {shop.description && (
                    <p className="w-full text-sm text-[#57534E] mt-1">
                      {shop.description}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            {shop.isDemo ? (
              <>
                <button
                  type="button"
                  onClick={() => setConfirmDemoReset(true)}
                  data-testid="demo-reset-btn"
                  className="min-h-[46px] px-4 rounded-xl bg-[#FEF3C7] text-[#78350F] font-bold text-sm flex items-center gap-2 hover:bg-[#FDE68A] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" aria-hidden="true" />
                  <span>{shopCopy.resetDemoBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={onSwitchToSetup}
                  className="min-h-[46px] px-4 rounded-xl bg-[#14532D] text-white font-bold text-sm hover:bg-[#166534] cursor-pointer"
                >
                  Sign In with Google
                </button>
              </>
            ) : (
              <>
                {onUpdateShopDetails && (
                  <button
                    type="button"
                    data-testid="edit-shop-details-btn"
                    onClick={() => setShowEditShop((v) => !v)}
                    className="min-h-[46px] px-4 rounded-xl border border-[#DDD5C5] text-[#1C1917] font-bold text-sm flex items-center gap-1.5 hover:bg-[#FAF8F2] cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" aria-hidden="true" />
                    <span>Edit Shop Details</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void onSwitchToDemo()}
                  className="min-h-[46px] px-4 rounded-xl border border-[#DDD5C5] text-[#57534E] font-semibold text-sm hover:bg-[#FAF8F2] cursor-pointer"
                >
                  {shopCopy.openDemoBtn}
                </button>
                {isAuthenticated && onSignOut && (
                  <button
                    type="button"
                    data-testid="shop-logout-btn"
                    onClick={() => void onSignOut()}
                    className="min-h-[46px] px-4 rounded-xl bg-red-50 border border-red-200 text-red-700 font-bold text-sm flex items-center gap-1.5 hover:bg-red-100 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    <span>Log Out</span>
                  </button>
                )}
              </>
            )}
          </div>
        </div>

        {showEditShop && !shop.isDemo && onUpdateShopDetails && (
          <form
            onSubmit={handleSaveShopDetails}
            className="pt-5 border-t border-[#EEE8DC] space-y-4"
          >
            <p className="text-sm font-bold text-[#14532D]">Update Shop Details</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="edit-shop-name"
                  className="block text-xs font-semibold text-[#57534E] mb-1"
                >
                  Shop Name
                </label>
                <input
                  id="edit-shop-name"
                  type="text"
                  required
                  maxLength={SHOP_FIELD_LIMITS.shopName}
                  value={editShopName}
                  onChange={(e) => setEditShopName(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8F2] border border-[#D6CFC2] text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-owner-name"
                  className="block text-xs font-semibold text-[#57534E] mb-1"
                >
                  Owner Name
                </label>
                <input
                  id="edit-owner-name"
                  type="text"
                  required
                  maxLength={SHOP_FIELD_LIMITS.ownerName}
                  value={editOwnerName}
                  onChange={(e) => setEditOwnerName(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8F2] border border-[#D6CFC2] text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-shop-address"
                  className="block text-xs font-semibold text-[#57534E] mb-1"
                >
                  Shop Address
                </label>
                <input
                  id="edit-shop-address"
                  type="text"
                  maxLength={SHOP_FIELD_LIMITS.shopAddress}
                  value={editAddress}
                  onChange={(e) => setEditAddress(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8F2] border border-[#D6CFC2] text-base"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-shop-phone"
                  className="block text-xs font-semibold text-[#57534E] mb-1"
                >
                  Phone Number
                </label>
                <input
                  id="edit-shop-phone"
                  type="tel"
                  maxLength={SHOP_FIELD_LIMITS.phoneNumber}
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  className="w-full min-h-[46px] px-3.5 rounded-xl bg-[#FAF8F2] border border-[#D6CFC2] text-base"
                />
              </div>
            </div>
            <div>
              <label
                htmlFor="edit-shop-desc"
                className="block text-xs font-semibold text-[#57534E] mb-1"
              >
                Description
              </label>
              <textarea
                id="edit-shop-desc"
                rows={2}
                maxLength={SHOP_FIELD_LIMITS.description}
                value={editDescription}
                onChange={(e) => setEditDescription(e.target.value)}
                className="w-full p-3.5 rounded-xl bg-[#FAF8F2] border border-[#D6CFC2] text-base resize-none"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={busy}
                className="min-h-[44px] px-5 rounded-xl bg-[#14532D] text-white font-bold text-sm hover:bg-[#166534] cursor-pointer disabled:opacity-60"
              >
                {copy.saveBtn}
              </button>
              <button
                type="button"
                onClick={() => setShowEditShop(false)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DDD5C5] text-[#57534E] font-semibold text-sm cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
            </div>
          </form>
        )}
      </section>

      {statusNote && (
        <p
          role="status"
          className="rounded-2xl bg-[#ECFDF3] border border-[#86EFAC] px-4 py-3 text-base font-semibold text-[#14532D]"
        >
          {statusNote}
        </p>
      )}

      {/* Main 2-column layout on desktop: Product List (7 cols) + Language & Credit (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* PRODUCT LIST & VOICE ADD */}
        <section
          aria-label={shopCopy.productsTitle(products.length)}
          className="lg:col-span-7 rounded-3xl bg-white border border-[#E5DFD3] p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h2 className="text-xl font-bold text-[#1C1917]">
                {shopCopy.productsTitle(products.length)}
              </h2>
              <p className="text-sm text-[#57534E]">{shopCopy.productsHint}</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={onVoiceAddProduct}
                className="min-h-[44px] px-4 rounded-xl bg-[#14532D] text-white text-sm font-bold flex items-center gap-2 hover:bg-[#166534] cursor-pointer"
              >
                <Mic className="w-4 h-4" aria-hidden="true" />
                <span>{shopCopy.voiceAddBtn}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAddProduct((v) => !v)}
                className="min-h-[44px] px-4 rounded-xl border border-[#DDD5C5] text-[#1C1917] text-sm font-bold flex items-center gap-1.5 hover:bg-[#FAF8F2] cursor-pointer"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>{shopCopy.manualAddBtn}</span>
              </button>
            </div>
          </div>

          {showAddProduct && (
            <form
              onSubmit={handleAddProductSubmit}
              className="mb-5 rounded-2xl bg-[#FAF8F2] border border-[#DDD5C5] p-4 space-y-3"
            >
              <p className="text-sm font-bold text-[#1C1917]">{shopCopy.addFormTitle}</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="prod-name"
                    className="block text-xs font-semibold text-[#57534E] mb-1"
                  >
                    {shopCopy.itemNameLabel}
                  </label>
                  <input
                    id="prod-name"
                    type="text"
                    required
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder={shopCopy.itemNamePlaceholder}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-white border border-[#D6CFC2] text-base"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-unit"
                    className="block text-xs font-semibold text-[#57534E] mb-1"
                  >
                    {shopCopy.unitLabel}
                  </label>
                  <select
                    id="prod-unit"
                    value={newUnit}
                    onChange={(e) => setNewUnit(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-white border border-[#D6CFC2] text-base"
                  >
                    <option value="packet">packet</option>
                    <option value="kg">kg</option>
                    <option value="litre">litre</option>
                    <option value="piece">piece</option>
                    <option value="bottle">bottle</option>
                    <option value="box">box</option>
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="prod-qty"
                    className="block text-xs font-semibold text-[#57534E] mb-1"
                  >
                    {shopCopy.stockQtyLabel}
                  </label>
                  <input
                    id="prod-qty"
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={newQty}
                    onChange={(e) => setNewQty(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-white border border-[#D6CFC2] text-base font-bold tabular-nums"
                  />
                </div>
                <div>
                  <label
                    htmlFor="prod-price"
                    className="block text-xs font-semibold text-[#57534E] mb-1"
                  >
                    {shopCopy.pricePerUnitLabel}
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="0"
                    value={newPrice}
                    onChange={(e) => setNewPrice(e.target.value)}
                    className="w-full min-h-[48px] px-3.5 rounded-xl bg-white border border-[#D6CFC2] text-base font-bold tabular-nums"
                  />
                </div>
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[46px] px-5 rounded-xl bg-[#14532D] text-white font-bold text-sm hover:bg-[#166534] cursor-pointer disabled:opacity-60"
                >
                  {shopCopy.saveItemBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddProduct(false)}
                  className="min-h-[46px] px-4 rounded-xl border border-[#DDD5C5] bg-white text-[#57534E] font-semibold text-sm cursor-pointer"
                >
                  {copy.cancelBtn}
                </button>
              </div>
            </form>
          )}

          {products.length === 0 ? (
            <div className="rounded-2xl bg-[#FAF8F2] border border-dashed border-[#D6CFC2] p-6 text-center space-y-2">
              <p className="text-base font-semibold text-[#1C1917]">
                No products added yet
              </p>
              <p className="text-sm text-[#57534E]">
                Add your first shop item using the microphone or the manual add button above.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEE8DC]">
              {products.map((prod) => (
                <div
                  key={prod.id}
                  data-testid={`product-row-${prod.name.toLowerCase().replace(/\s+/g, '-')}`}
                  className="py-4 flex items-center justify-between gap-4"
                >
                  <div className="min-w-0">
                    <h3 className="text-lg font-bold text-[#1C1917]">{prod.name}</h3>
                    <p className="text-sm text-[#57534E]">
                      {prod.pricePerUnit !== null
                        ? `${formatRupees(prod.pricePerUnit)} / ${prod.unit}`
                        : `${shopCopy.unitLabel}: ${prod.unit}`}
                      {prod.isDemo ? ` · ${copy.records.statusDemo}` : ''}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`text-xl font-extrabold tabular-nums block ${
                        prod.stockQty <= 10 ? 'text-[#B45309]' : 'text-[#14532D]'
                      }`}
                    >
                      {prod.stockQty} {prod.unit}
                    </span>
                    <span className="text-xs text-[#57534E]">
                      {prod.stockQty <= 10 ? shopCopy.lowStock : shopCopy.available}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* RIGHT COLUMN: LANGUAGE PICKER (TOP FOR HIGH VISIBILITY) + CUSTOMER CREDIT */}
        <div className="lg:col-span-5 space-y-6">
          {/* Prominent Language Selector in Settings */}
          <section
            aria-label={shopCopy.languageTitle}
            data-testid="settings-language-section"
            className="rounded-3xl bg-white border border-[#E5DFD3] p-6"
          >
            <h2 className="text-xl font-bold text-[#1C1917] mb-1">
              {shopCopy.languageTitle}
            </h2>
            <p className="text-sm text-[#57534E] mb-4">{shopCopy.languageHint}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {LANGUAGE_OPTIONS.map((opt) => {
                const active = shop.language === opt.code;
                return (
                  <button
                    key={opt.code}
                    type="button"
                    data-testid={`settings-lang-${opt.code}`}
                    aria-pressed={active}
                    onClick={() => void onChangeLanguage(opt.code)}
                    className={`min-h-[56px] px-3.5 py-2.5 rounded-xl border-2 text-left flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                      active
                        ? 'bg-[#ECFDF3] border-[#14532D] text-[#14532D]'
                        : 'bg-[#FAF8F2] border-[#E5DFD3] text-[#1C1917] hover:border-[#A8A29E]'
                    }`}
                  >
                    <span className="text-sm font-bold leading-snug">
                      {opt.displayLabel}
                    </span>
                    {active && <Check className="w-4 h-4 shrink-0" aria-hidden="true" />}
                  </button>
                );
              })}
            </div>

            {/* Honest live browser voice output availability note */}
            <div className="mt-4 rounded-xl bg-[#FAF8F2] border border-[#E5DFD3] px-3.5 py-2.5 flex items-start gap-2 text-xs text-[#57534E]">
              <Volume2 className="w-4 h-4 text-[#14532D] shrink-0 mt-0.5" aria-hidden="true" />
              <span>
                {voiceSupport.hasMatchingVoice && voiceSupport.voiceName
                  ? shopCopy.voiceReadyLabel(voiceSupport.voiceName)
                  : shopCopy.voiceMissingLabel}
              </span>
            </div>
          </section>

          {/* Customer Credit Summary */}
          <section
            aria-label={shopCopy.creditTitle}
            className="rounded-3xl bg-white border border-[#E5DFD3] p-6"
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-xl font-bold text-[#1C1917]">
                  {shopCopy.creditTitle}
                </h2>
                <p className="text-sm text-[#57534E]">{shopCopy.creditHint}</p>
              </div>
              <button
                type="button"
                aria-label={shopCopy.creditModalAddTitle}
                onClick={() =>
                  setShowCreditModal({ customerName: '', type: 'credit' })
                }
                className="min-h-[44px] min-w-[44px] rounded-xl bg-[#FAF8F2] border border-[#E5DFD3] text-[#14532D] flex items-center justify-center hover:bg-[#ECFDF3] cursor-pointer"
              >
                <UserPlus className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {customers.length === 0 ? (
              <p className="text-sm text-[#57534E] py-4">{shopCopy.noCreditYet}</p>
            ) : (
              <div className="divide-y divide-[#EEE8DC]">
                {customers.map((c) => (
                  <div
                    key={c.id}
                    data-testid={`customer-row-${c.name.toLowerCase().replace(/\s+/g, '-')}`}
                    className="py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-base font-bold text-[#1C1917] truncate">
                        {c.name}
                      </p>
                      <p className="text-xs text-[#57534E]">
                        {c.balance > 0 ? shopCopy.creditPending : shopCopy.creditClear}
                        {c.isDemo ? ` · ${copy.records.statusDemo}` : ''}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`text-lg font-extrabold tabular-nums ${
                          c.balance > 0 ? 'text-[#B45309]' : 'text-[#14532D]'
                        }`}
                      >
                        {formatRupees(c.balance)}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setShowCreditModal({
                            customerName: c.name,
                            type: 'credit',
                          })
                        }
                        className="min-h-[40px] px-2.5 rounded-lg bg-[#FEF3C7] text-[#78350F] text-xs font-bold hover:bg-[#FDE68A] cursor-pointer"
                      >
                        {shopCopy.addCreditBtn}
                      </button>
                      {c.balance > 0 && (
                        <button
                          type="button"
                          onClick={() =>
                            setShowCreditModal({
                              customerName: c.name,
                              type: 'payment',
                            })
                          }
                          className="min-h-[40px] px-2.5 rounded-lg bg-[#ECFDF3] text-[#14532D] text-xs font-bold hover:bg-[#DCFCE7] cursor-pointer"
                        >
                          {shopCopy.paymentBtn}
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* QUICK CREDIT / PAYMENT MODAL */}
      {showCreditModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="credit-modal-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <form
            onSubmit={handleCreditSubmit}
            className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 border border-[#E5DFD3]"
          >
            <div className="flex items-center justify-between">
              <h2 id="credit-modal-title" className="text-xl font-bold text-[#1C1917]">
                {showCreditModal.type === 'credit'
                  ? shopCopy.creditModalAddTitle
                  : shopCopy.creditModalPayTitle}
              </h2>
              <button
                type="button"
                aria-label={copy.cancelBtn}
                onClick={() => setShowCreditModal(null)}
                className="min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center text-[#57534E] cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div>
              <label
                htmlFor="modal-cust-name"
                className="block text-sm font-semibold text-[#1C1917] mb-1"
              >
                {shopCopy.customerNameLabel}
              </label>
              <input
                id="modal-cust-name"
                type="text"
                required
                value={showCreditModal.customerName}
                onChange={(e) =>
                  setShowCreditModal({
                    ...showCreditModal,
                    customerName: e.target.value,
                  })
                }
                placeholder={shopCopy.customerPlaceholder}
                className="w-full min-h-[50px] px-4 rounded-xl border border-[#DDD5C5] text-lg font-medium"
              />
            </div>

            <div>
              <label
                htmlFor="modal-credit-amt"
                className="block text-sm font-semibold text-[#1C1917] mb-1"
              >
                {shopCopy.amountLabel}
              </label>
              <input
                id="modal-credit-amt"
                type="number"
                min="1"
                required
                value={creditAmount}
                onChange={(e) => setCreditAmount(e.target.value)}
                placeholder="500"
                className="w-full min-h-[50px] px-4 rounded-xl border border-[#DDD5C5] text-xl font-bold tabular-nums"
              />
            </div>

            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="min-h-[52px] rounded-xl bg-[#14532D] text-white font-bold text-base hover:bg-[#166534] cursor-pointer disabled:opacity-60"
              >
                {copy.saveBtn}
              </button>
              <button
                type="button"
                onClick={() => setShowCreditModal(null)}
                className="min-h-[52px] rounded-xl border border-[#DDD5C5] text-[#1C1917] font-semibold text-base cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* DEMO RESET CONFIRMATION */}
      {confirmDemoReset && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="demo-reset-title"
          className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white rounded-3xl p-6 space-y-4 border border-[#E5DFD3]">
            <h2 id="demo-reset-title" className="text-xl font-bold text-[#1C1917]">
              {shopCopy.resetModalTitle}
            </h2>
            <p className="text-base text-[#57534E]">{shopCopy.resetModalHint}</p>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleConfirmReset()}
                className="min-h-[52px] rounded-xl bg-[#14532D] text-white font-bold text-base hover:bg-[#166534] cursor-pointer disabled:opacity-60"
              >
                {shopCopy.confirmResetBtn}
              </button>
              <button
                type="button"
                onClick={() => setConfirmDemoReset(false)}
                className="min-h-[52px] rounded-xl border border-[#DDD5C5] text-[#1C1917] font-semibold text-base cursor-pointer"
              >
                {copy.cancelBtn}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
