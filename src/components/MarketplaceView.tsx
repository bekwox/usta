import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Boxes,
  BrickWall,
  Building2,
  CheckCircle2,
  Clock,
  DoorOpen,
  Droplets,
  Grid2x2,
  Hammer,
  History,
  Layers,
  Link2,
  MapPin,
  Mountain,
  Package,
  PaintBucket,
  Pencil,
  Plus,
  Scale,
  ScrollText,
  Search,
  ShoppingCart,
  Store,
  Trash2,
  Truck,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type {
  MarketCategoryId,
  MarketplaceProduct,
  PriceVerificationStatus,
  ProductAvailability,
} from '../types';
import { useStore } from '../context/StoreContext';
import {
  MARKET_CATEGORIES,
  MARKET_CATEGORY_MAP,
  UZBEK_REGIONS,
  smartSearchMarketplaceProducts,
} from '../data/marketplaceData';
import { formatNumber, formatUZS, formatUzDate, todayISO } from '../utils/format';
import { daysSincePriceUpdate, isPriceOutdated } from '../utils/smartEstimatorEngine';
import { isSafeImageUrl } from '../utils/security';
import { SafeImage } from './ui/SafeImage';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { CompareTab } from './marketplace/CompareTab';
import { ProjectMatchTab } from './marketplace/ProjectMatchTab';
import { ShoppingListTab } from './marketplace/ShoppingListTab';
import { RegionalPricesTab } from './marketplace/RegionalPricesTab';
import { SuppliersTab } from './marketplace/SuppliersTab';
import { MaterialAssistantTab } from './marketplace/MaterialAssistantTab';

type MarketplaceTabId =
  | 'browse'
  | 'compare'
  | 'match'
  | 'shopping'
  | 'regional'
  | 'suppliers'
  | 'assistant';

const CATEGORY_ICONS: Record<MarketCategoryId, React.ComponentType<{ className?: string }>> = {
  cement_concrete: Boxes,
  sand_gravel: Mountain,
  bricks_blocks: BrickWall,
  gypsum_plaster: Layers,
  drywall_profiles: Grid2x2,
  tiles_porcelain: Grid2x2,
  adhesive_grout: Droplets,
  paint_primer: PaintBucket,
  wallpaper: ScrollText,
  laminate_flooring: Layers,
  electrical: Zap,
  plumbing: Droplets,
  doors_windows: DoorOpen,
  insulation: Package,
  tools_equipment: Hammer,
  other: Wrench,
};

export function MarketplaceView() {
  const {
    db,
    currentRole,
    setActiveSection,
    notify,
    addMarketplaceProduct,
    updateMarketplaceProduct,
    deleteMarketplaceProduct,
    addSupplier,
    updateSupplier,
    deleteSupplier,
    addRegionalPrice,
    updateRegionalPrice,
    deleteRegionalPrice,
    addShoppingListItem,
    updateShoppingListItem,
    deleteShoppingListItem,
  } = useStore();

  const isAdmin = currentRole === 'admin';
  const [activeTab, setActiveTab] = useState<MarketplaceTabId>('browse');

  // Browse state
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<MarketCategoryId | 'all'>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<string>('all');
  const [verificationFilter, setVerificationFilter] = useState<string>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<'relevance' | 'price_asc' | 'price_desc' | 'updated'>('relevance');

  // Compare tray (up to 4 items)
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Quick Add to Shopping List modal
  const [cartProduct, setCartProduct] = useState<MarketplaceProduct | null>(null);
  const [cartProjectId, setCartProjectId] = useState<string>(db.projects[0]?.id ?? '');
  const [cartQty, setCartQty] = useState<number>(1);
  const [cartNote, setCartNote] = useState('');

  // Admin Product CRUD modal
  const [prodModalOpen, setProdModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<MarketplaceProduct | null>(null);
  const [deleteProdTarget, setDeleteProdTarget] = useState<MarketplaceProduct | null>(null);
  const [historyProduct, setHistoryProduct] = useState<MarketplaceProduct | null>(null);

  const [pName, setPName] = useState('');
  const [pCategory, setPCategory] = useState<MarketCategoryId>('cement_concrete');
  const [pBrand, setPBrand] = useState('');
  const [pManufacturer, setPManufacturer] = useState('');
  const [pSpec, setPSpec] = useState('');
  const [pSpecGroup, setPSpecGroup] = useState('');
  const [pUnit, setPUnit] = useState('qop');
  const [pPkgSize, setPPkgSize] = useState<number>(50);
  const [pPkgLabel, setPPkgLabel] = useState('qop (50 kg)');
  const [pPrice, setPPrice] = useState<number>(0);
  const [pSupplierId, setPSupplierId] = useState<string>(db.suppliers[0]?.id ?? '');
  const [pAvailability, setPAvailability] = useState<ProductAvailability>('Mavjud');
  const [pDeliveryCost, setPDeliveryCost] = useState<number>(150000);
  const [pDeliveryNote, setPDeliveryNote] = useState('Shahar bo‘ylab 1 kun ichida');
  const [pImageUrl, setPImageUrl] = useState('');
  const [pVerification, setPVerification] = useState<PriceVerificationStatus>('manual');
  const [pKeywords, setPKeywords] = useState('');

  const supplierRegionMap = useMemo(
    () => new Map(db.suppliers.map((s) => [s.id, s.region])),
    [db.suppliers]
  );

  const categoryCounts = useMemo(() => {
    const counts = new Map<MarketCategoryId, number>();
    for (const p of db.marketplaceProducts) {
      counts.set(p.category, (counts.get(p.category) ?? 0) + 1);
    }
    return counts;
  }, [db.marketplaceProducts]);

  const filteredProducts = useMemo(() => {
    const searched = searchQuery.trim()
      ? smartSearchMarketplaceProducts(db.marketplaceProducts, searchQuery)
      : [...db.marketplaceProducts];

    const filtered = searched.filter((p) => {
      if (categoryFilter !== 'all' && p.category !== categoryFilter) return false;
      if (availabilityFilter !== 'all' && p.availability !== availabilityFilter) return false;
      const outdated = isPriceOutdated(p.updatedAt, 30);
      if (verificationFilter === 'verified' && (p.verificationStatus !== 'verified' || outdated)) return false;
      if (verificationFilter === 'manual' && p.verificationStatus !== 'manual') return false;
      if (verificationFilter === 'outdated' && !outdated) return false;
      if (regionFilter !== 'all') {
        const supReg = supplierRegionMap.get(p.supplierId);
        if (supReg !== regionFilter) return false;
      }
      return true;
    });

    if (sortBy === 'price_asc') filtered.sort((a, b) => a.price - b.price);
    else if (sortBy === 'price_desc') filtered.sort((a, b) => b.price - a.price);
    else if (sortBy === 'updated') filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    return filtered;
  }, [
    db.marketplaceProducts,
    searchQuery,
    categoryFilter,
    availabilityFilter,
    verificationFilter,
    regionFilter,
    sortBy,
    supplierRegionMap,
  ]);

  const toggleCompare = (id: string) => {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 4) {
        notify('Bir vaqtda ko‘pi bilan 4 ta mahsulotni taqqoslash mumkin', 'warning');
        return prev;
      }
      return [...prev, id];
    });
  };

  const openQuickAdd = (product: MarketplaceProduct, defaultQty = 1) => {
    setCartProduct(product);
    setCartProjectId(db.projects[0]?.id ?? '');
    setCartQty(Math.max(1, defaultQty));
    setCartNote('');
  };

  const submitQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cartProduct) return;
    addShoppingListItem({
      projectId: cartProjectId,
      productId: cartProduct.id,
      materialName: cartProduct.name,
      unit: cartProduct.unit,
      plannedQuantity: Math.max(1, Number(cartQty) || 1),
      purchasedQuantity: 0,
      supplierName: cartProduct.supplierName,
      plannedUnitPrice: cartProduct.price,
      purchasePrice: 0,
      deliveryStatus: 'Kutilmoqda',
      purchaseDate: todayISO(),
      requestedByRole: currentRole,
      approvedForClient: false,
      note: cartNote.trim() || undefined,
    });
    setCartProduct(null);
  };

  const openCreateProduct = () => {
    setEditingProduct(null);
    setPName('');
    setPCategory(categoryFilter === 'all' ? 'cement_concrete' : categoryFilter);
    setPBrand('');
    setPManufacturer('');
    setPSpec('');
    setPSpecGroup('');
    setPUnit('qop');
    setPPkgSize(50);
    setPPkgLabel('qop (50 kg)');
    setPPrice(0);
    setPSupplierId(db.suppliers[0]?.id ?? '');
    setPAvailability('Mavjud');
    setPDeliveryCost(150000);
    setPDeliveryNote('Yetkazib berish kelishiladi');
    setPImageUrl('');
    setPVerification('manual');
    setPKeywords('');
    setProdModalOpen(true);
  };

  const openEditProduct = (p: MarketplaceProduct) => {
    setEditingProduct(p);
    setPName(p.name);
    setPCategory(p.category);
    setPBrand(p.brand);
    setPManufacturer(p.manufacturer);
    setPSpec(p.specification);
    setPSpecGroup(p.specGroup);
    setPUnit(p.unit);
    setPPkgSize(p.packageSize);
    setPPkgLabel(p.packageUnitLabel);
    setPPrice(p.price);
    setPSupplierId(p.supplierId);
    setPAvailability(p.availability);
    setPDeliveryCost(p.deliveryCost);
    setPDeliveryNote(p.deliveryNote);
    setPImageUrl(p.imageUrl ?? '');
    setPVerification(p.verificationStatus);
    setPKeywords((p.keywords ?? []).join(', '));
    setProdModalOpen(true);
  };

  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!pName.trim() || pPrice <= 0) {
      notify('Mahsulot nomi va narxini kiriting', 'warning');
      return;
    }
    const supplier = db.suppliers.find((s) => s.id === pSupplierId);
    const trimmedImg = pImageUrl.trim();
    if (trimmedImg && !isSafeImageUrl(trimmedImg)) {
      notify('Rasm havolasi xavfsiz emas (http/https yoki lokal yo‘l kiriting)', 'error');
      return;
    }
    const payload: Omit<MarketplaceProduct, 'id'> = {
      name: pName.trim(),
      category: pCategory,
      brand: pBrand.trim() || 'Standart',
      manufacturer: pManufacturer.trim() || pBrand.trim() || 'Noma’lum',
      specification: pSpec.trim() || 'Standart texnik xususiyat',
      specGroup: pSpecGroup.trim() || `${pCategory}_custom`,
      unit: pUnit.trim() || 'dona',
      packageSize: Math.max(0.01, Number(pPkgSize) || 1),
      packageUnitLabel: pPkgLabel.trim() || pUnit.trim() || 'dona',
      price: Number(pPrice),
      supplierId: pSupplierId,
      supplierName: supplier?.name ?? 'Qo‘lda kiritilgan',
      availability: pAvailability,
      deliveryCost: Math.max(0, Number(pDeliveryCost) || 0),
      deliveryNote: pDeliveryNote.trim() || 'Yetkazib berish kelishiladi',
      imageUrl: trimmedImg || undefined,
      updatedAt: todayISO(),
      verificationStatus: pVerification,
      keywords: pKeywords
        .split(',')
        .map((k) => k.trim())
        .filter(Boolean),
    };

    if (editingProduct) {
      updateMarketplaceProduct(editingProduct.id, payload);
    } else {
      addMarketplaceProduct(payload);
    }
    setProdModalOpen(false);
  };

  const tabs: Array<{
    id: MarketplaceTabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { id: 'browse', label: 'Katalog va qidiruv', icon: Store },
    { id: 'compare', label: 'Taqqoslash', icon: Scale, badge: compareIds.length || undefined },
    { id: 'match', label: 'Loyihaga moslash', icon: Link2 },
    { id: 'shopping', label: 'Xarid ro‘yxati', icon: ShoppingCart, badge: db.shoppingList.length || undefined },
    { id: 'regional', label: 'Hududiy narxlar', icon: MapPin },
    { id: 'suppliers', label: 'Yetkazuvchilar', icon: Building2 },
    { id: 'assistant', label: 'AI yordamchi', icon: Bot },
  ];

  const outdatedCount = useMemo(
    () => db.marketplaceProducts.filter((p) => isPriceOutdated(p.updatedAt, 30)).length,
    [db.marketplaceProducts]
  );

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <section className="hero-surface rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-slate-900 dark:text-white flex items-center gap-2.5">
              <Store className="w-6 h-6 text-[#D4A843]" />
              Materiallar bozori
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              O‘zbek va rus tilida aqlli qidiruv, 16 ta kategoriya, narx taqqoslash, loyihaga moslash va xaridlar nazorati.
            </p>
          </div>

          <div className="grid grid-cols-3 gap-4 sm:gap-6 shrink-0 text-right">
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Mahsulotlar</p>
              <p className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                {db.marketplaceProducts.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Yetkazuvchilar</p>
              <p className="text-lg sm:text-xl font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
                {db.suppliers.length}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Eskirgan narx</p>
              <p className={`text-lg sm:text-xl font-mono font-semibold tabular-nums ${outdatedCount > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                {outdatedCount}
              </p>
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 dark:border-[#1E2C47] flex items-center gap-1.5 overflow-x-auto pb-1">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131E33]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{tab.label}</span>
                {tab.badge !== undefined && (
                  <span
                    className={`ml-0.5 text-[11px] font-mono tabular-nums ${
                      active ? 'text-cyan-200' : 'text-cyan-600 dark:text-cyan-400'
                    }`}
                  >
                    ({tab.badge})
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Active Tab Body */}
      {activeTab === 'browse' && (
        <div className="space-y-5">
          {/* Smart Search & Filters */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 space-y-3">
            <div className="flex flex-col md:flex-row gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Material, brend, zavod yoki ruscha nom (masalan: цемент, rotband, gkl, кафель, truba, boyoq)..."
                  className="w-full pl-10 pr-9 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                    aria-label="Qidiruvni tozalash"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>

              {isAdmin && (
                <button
                  type="button"
                  onClick={openCreateProduct}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Mahsulot qo‘shish
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <select
                value={regionFilter}
                onChange={(e) => setRegionFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs"
              >
                <option value="all">Barcha hududlar</option>
                {UZBEK_REGIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <select
                value={availabilityFilter}
                onChange={(e) => setAvailabilityFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs"
              >
                <option value="all">Barcha mavjudlik</option>
                <option value="Mavjud">Mavjud</option>
                <option value="Buyurtma asosida">Buyurtma asosida</option>
                <option value="Tugagan">Tugagan</option>
              </select>

              <select
                value={verificationFilter}
                onChange={(e) => setVerificationFilter(e.target.value)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs"
              >
                <option value="all">Narx tasdig‘i: barchasi</option>
                <option value="verified">Tasdiqlangan (dolzarb)</option>
                <option value="manual">Qo‘lda kiritilgan</option>
                <option value="outdated">Eskirgan (&gt;30 kun)</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs"
              >
                <option value="relevance">Saralash: moslik</option>
                <option value="price_asc">Avval arzonlari</option>
                <option value="price_desc">Avval qimmatlari</option>
                <option value="updated">Oxirgi yangilangan</option>
              </select>

              {(categoryFilter !== 'all' || searchQuery || availabilityFilter !== 'all' || verificationFilter !== 'all' || regionFilter !== 'all') && (
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter('all');
                    setSearchQuery('');
                    setAvailabilityFilter('all');
                    setVerificationFilter('all');
                    setRegionFilter('all');
                  }}
                  className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline ml-auto"
                >
                  Filtrlarni tozalash ({filteredProducts.length} natija)
                </button>
              )}
            </div>
          </div>

          {/* 16 Category Cards */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                16 ta kategoriya
              </h3>
              {categoryFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setCategoryFilter('all')}
                  className="text-xs text-cyan-600 dark:text-cyan-400 hover:underline"
                >
                  Hammasini ko‘rsatish
                </button>
              )}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-2.5">
              {MARKET_CATEGORIES.map((cat) => {
                const Icon = CATEGORY_ICONS[cat.id];
                const active = categoryFilter === cat.id;
                const count = categoryCounts.get(cat.id) ?? 0;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setCategoryFilter(active ? 'all' : cat.id)}
                    className={`text-left p-3 rounded-xl border transition-all flex flex-col justify-between gap-2 ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-cyan-200'
                        : 'border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] hover:border-blue-500/45 text-slate-700 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <Icon className={`w-4 h-4 ${active ? 'text-cyan-400' : 'text-slate-400 dark:text-slate-500'}`} />
                      <span className="text-[11px] font-mono tabular-nums text-slate-400">
                        {count}
                      </span>
                    </div>
                    <span className="text-xs font-medium leading-tight line-clamp-2">
                      {cat.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Product Grid */}
          {filteredProducts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-12 text-center space-y-2">
              <Search className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                Qidiruv bo‘yicha mahsulot topilmadi
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                O‘zbek yoki rus tilidagi boshqa nom bilan izlab ko‘ring (masalan: “sement”, “цемент”, “rotband”, “kafel”).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredProducts.map((p) => {
                const inCompare = compareIds.includes(p.id);
                const outdated = isPriceOutdated(p.updatedAt, 30);
                const days = daysSincePriceUpdate(p.updatedAt);
                const safeImg = isSafeImageUrl(p.imageUrl) ? p.imageUrl : undefined;
                const availColor =
                  p.availability === 'Mavjud'
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : p.availability === 'Buyurtma asosida'
                      ? 'text-amber-600 dark:text-amber-400'
                      : 'text-red-500';

                return (
                  <article
                    key={p.id}
                    className="rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel card-lift overflow-hidden flex flex-col hover:border-cyan-500/45"
                  >
                    <div className="relative h-36 bg-slate-100 dark:bg-[#0B1221] border-b border-slate-100 dark:border-[#1E2C47]">
                      <SafeImage
                        src={safeImg}
                        alt={p.name}
                        className="w-full h-full object-cover"
                        fallbackLabel={MARKET_CATEGORY_MAP[p.category]?.shortLabel}
                      />
                      {isAdmin && (
                        <div className="absolute top-2.5 right-2.5 flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditProduct(p)}
                            className="p-1.5 rounded-lg bg-slate-950/75 text-slate-200 hover:text-cyan-300 backdrop-blur-xs"
                            aria-label="Mahsulotni tahrirlash"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteProdTarget(p)}
                            className="p-1.5 rounded-lg bg-slate-950/75 text-slate-200 hover:text-red-400 backdrop-blur-xs"
                            aria-label="Mahsulotni o‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="p-4 flex-1 flex flex-col gap-3">
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-slate-500 dark:text-slate-400 truncate">
                            {MARKET_CATEGORY_MAP[p.category]?.label} · <strong className="text-slate-700 dark:text-slate-200">{p.brand}</strong>
                          </span>
                          <span className={`font-medium shrink-0 ${availColor}`}>
                            {p.availability}
                          </span>
                        </div>
                        <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                          {p.name}
                        </h4>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2">
                          {p.specification}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-slate-100 dark:border-[#1E2C47]/80 space-y-1.5">
                        <div className="flex items-baseline justify-between gap-2">
                          <div>
                            <p className="text-lg font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                              {formatUZS(p.price)}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">
                              Qadoq: {p.packageUnitLabel}
                            </p>
                          </div>
                          {p.packageSize > 0 && p.packageSize !== 1 && (
                            <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              ≈ {formatUZS(p.price / p.packageSize)}/birlik
                            </span>
                          )}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate flex items-center gap-1">
                            <Building2 className="w-3 h-3 shrink-0" />
                            {p.supplierName}
                          </span>
                          <span className="font-mono tabular-nums flex items-center gap-1 shrink-0 ml-2">
                            <Truck className="w-3 h-3 text-cyan-500" />
                            {formatUZS(p.deliveryCost, true)}
                          </span>
                        </div>

                        <div className="flex items-center justify-between text-[11px]">
                          {outdated ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                              <AlertTriangle className="w-3 h-3" />
                              Eskirgan ({days} kun oldin)
                            </span>
                          ) : p.verificationStatus === 'verified' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              Tasdiqlangan narx
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-medium">
                              <Clock className="w-3 h-3" />
                              Qo‘lda kiritilgan
                            </span>
                          )}
                          <span className="font-mono tabular-nums text-slate-400">
                            {formatUzDate(p.updatedAt, db.settings.dateFormat)}
                          </span>
                        </div>
                      </div>

                      <div className="mt-auto pt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openQuickAdd(p, 1)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" />
                          Xaridga qo‘shish
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleCompare(p.id)}
                          className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
                            inCompare
                              ? 'border-cyan-500 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                              : 'border-slate-300 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300 hover:border-cyan-500/40'
                          }`}
                        >
                          <Scale className="w-3.5 h-3.5" />
                          {inCompare ? 'Tanlangan' : 'Solishtir'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setHistoryProduct(p)}
                          title="Narxlar tarixi"
                          aria-label="Narxlar tarixi"
                          className="inline-flex items-center justify-center p-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-slate-500 dark:text-slate-300 hover:border-[#D4A843]/50 hover:text-[#D4A843] transition-colors"
                        >
                          <History className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Floating compare tray */}
          {compareIds.length > 0 && (
            <div className="sticky bottom-20 lg:bottom-6 z-20 rounded-xl border border-cyan-500/40 bg-white/95 dark:bg-[#0B1221]/95 backdrop-blur-md p-3.5 shadow-xl flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs sm:text-sm text-slate-800 dark:text-slate-100">
                <strong className="font-mono text-cyan-600 dark:text-cyan-400">{compareIds.length}/4</strong> ta mahsulot taqqoslash uchun tanlangan.
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setCompareIds([])}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  Tozalash
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('compare')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-xs font-medium"
                >
                  <Scale className="w-3.5 h-3.5" />
                  Jadvalda solishtirish
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {activeTab === 'compare' && (
        <CompareTab
          products={db.marketplaceProducts}
          compareIds={compareIds}
          onToggleCompare={toggleCompare}
          onClearCompare={() => setCompareIds([])}
          onAddToShoppingList={openQuickAdd}
          dateFormat={db.settings.dateFormat}
        />
      )}

      {activeTab === 'match' && (
        <ProjectMatchTab
          smartEstimates={db.smartEstimates}
          catalogProducts={db.catalogProducts}
          marketplaceProducts={db.marketplaceProducts}
          projects={db.projects}
          onAddMatchedItem={({ projectId, product, materialName, plannedQuantity, note }) => {
            addShoppingListItem({
              projectId,
              productId: product.id,
              materialName,
              unit: product.unit,
              plannedQuantity,
              purchasedQuantity: 0,
              supplierName: product.supplierName,
              plannedUnitPrice: product.price,
              purchasePrice: 0,
              deliveryStatus: 'Kutilmoqda',
              purchaseDate: todayISO(),
              requestedByRole: currentRole,
              approvedForClient: false,
              note,
            });
          }}
          onGoToSmartEstimator={() => setActiveSection('smart-estimator')}
        />
      )}

      {activeTab === 'shopping' && (
        <ShoppingListTab
          items={db.shoppingList}
          projects={db.projects}
          currentRole={currentRole}
          dateFormat={db.settings.dateFormat}
          onAdd={addShoppingListItem}
          onUpdate={updateShoppingListItem}
          onDelete={deleteShoppingListItem}
          onNotify={notify}
        />
      )}

      {activeTab === 'regional' && (
        <RegionalPricesTab
          regionalPrices={db.regionalPrices}
          products={db.marketplaceProducts}
          suppliers={db.suppliers}
          isAdmin={isAdmin}
          dateFormat={db.settings.dateFormat}
          onAdd={addRegionalPrice}
          onUpdate={updateRegionalPrice}
          onDelete={deleteRegionalPrice}
          onNotify={notify}
        />
      )}

      {activeTab === 'suppliers' && (
        <SuppliersTab
          suppliers={db.suppliers}
          isAdmin={isAdmin}
          onAdd={addSupplier}
          onUpdate={updateSupplier}
          onDelete={deleteSupplier}
          onNotify={notify}
        />
      )}

      {activeTab === 'assistant' && (
        <MaterialAssistantTab
          products={db.marketplaceProducts}
          suppliers={db.suppliers}
          shoppingList={db.shoppingList}
        />
      )}

      {/* Quick Add to Shopping List Modal */}
      <Modal
        open={Boolean(cartProduct)}
        onClose={() => setCartProduct(null)}
        title="Xarid ro‘yxatiga qo‘shish"
        subtitle={cartProduct?.name}
        maxWidthClass="max-w-md"
      >
        {cartProduct && (
          <form onSubmit={submitQuickAdd} className="space-y-4">
            <div className="rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] p-3 text-xs space-y-1">
              <p className="text-slate-600 dark:text-slate-300">
                Narx: <strong className="font-mono">{formatUZS(cartProduct.price)}</strong> / {cartProduct.packageUnitLabel}
              </p>
              <p className="text-slate-500 dark:text-slate-400">
                Yetkazuvchi: {cartProduct.supplierName}
              </p>
            </div>

            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
              <span>Loyiha</span>
              <select
                value={cartProjectId}
                onChange={(e) => setCartProjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                <option value="">Umumiy (loyihasiz)</option>
                {db.projects.map((proj) => (
                  <option key={proj.id} value={proj.id}>
                    {proj.title}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
              <span>Kerakli miqdor ({cartProduct.unit})</span>
              <input
                type="number"
                min={1}
                step="any"
                value={cartQty}
                onChange={(e) => setCartQty(Math.max(1, Number(e.target.value) || 1))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>

            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
              <span>Izoh (ixtiyoriy)</span>
              <input
                type="text"
                value={cartNote}
                onChange={(e) => setCartNote(e.target.value)}
                placeholder="Masalan: Ertalab soat 9 ga yetkazilsin"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>

            <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1E2C47]">
              <div className="text-xs">
                <span className="text-slate-500 block">Taxminiy summa</span>
                <span className="font-mono font-bold tabular-nums text-sm text-cyan-600 dark:text-cyan-400">
                  {formatUZS(cartProduct.price * Math.max(1, cartQty))}
                </span>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setCartProduct(null)}
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium"
                >
                  Bekor
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                >
                  Qo‘shish
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* Admin Create / Edit Product Modal */}
      <Modal
        open={prodModalOpen}
        onClose={() => setProdModalOpen(false)}
        title={editingProduct ? 'Mahsulotni tahrirlash' : 'Yangi mahsulot qo‘shish'}
        maxWidthClass="max-w-2xl"
      >
        <form onSubmit={handleSaveProduct} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Mahsulot nomi *</span>
              <input
                type="text"
                required
                value={pName}
                onChange={(e) => setPName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Kategoriya</span>
              <select
                value={pCategory}
                onChange={(e) => setPCategory(e.target.value as MarketCategoryId)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                {MARKET_CATEGORIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Brend</span>
              <input
                type="text"
                value={pBrand}
                onChange={(e) => setPBrand(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Ishlab chiqaruvchi</span>
              <input
                type="text"
                value={pManufacturer}
                onChange={(e) => setPManufacturer(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Texnik xususiyat</span>
              <input
                type="text"
                value={pSpec}
                onChange={(e) => setPSpec(e.target.value)}
                placeholder="Masalan: M400 CEM II 50 kg"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Taqqoslash guruhi (specGroup)</span>
              <input
                type="text"
                value={pSpecGroup}
                onChange={(e) => setPSpecGroup(e.target.value)}
                placeholder="Masalan: cement_m400_50kg"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Narx (so‘m) *</span>
              <input
                type="number"
                required
                min={1}
                value={pPrice}
                onChange={(e) => setPPrice(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Birlik</span>
              <input
                type="text"
                value={pUnit}
                onChange={(e) => setPUnit(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Qadoq soni</span>
              <input
                type="number"
                step="any"
                min={0.01}
                value={pPkgSize}
                onChange={(e) => setPPkgSize(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Qadoq matni</span>
              <input
                type="text"
                value={pPkgLabel}
                onChange={(e) => setPPkgLabel(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazib beruvchi</span>
              <select
                value={pSupplierId}
                onChange={(e) => setPSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                {db.suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Mavjudlik</span>
              <select
                value={pAvailability}
                onChange={(e) => setPAvailability(e.target.value as ProductAvailability)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                <option value="Mavjud">Mavjud</option>
                <option value="Buyurtma asosida">Buyurtma asosida</option>
                <option value="Tugagan">Tugagan</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Narx tasdig‘i</span>
              <select
                value={pVerification}
                onChange={(e) => setPVerification(e.target.value as PriceVerificationStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                <option value="manual">Qo‘lda kiritilgan</option>
                <option value="verified">Tasdiqlangan</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazib berish narxi (so‘m)</span>
              <input
                type="number"
                min={0}
                value={pDeliveryCost}
                onChange={(e) => setPDeliveryCost(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazib berish izohi</span>
              <input
                type="text"
                value={pDeliveryNote}
                onChange={(e) => setPDeliveryNote(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Rasm URL (ixtiyoriy)</span>
              <input
                type="text"
                value={pImageUrl}
                onChange={(e) => setPImageUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Qidiruv kalit so‘zlari (vergul bilan)</span>
              <input
                type="text"
                value={pKeywords}
                onChange={(e) => setPKeywords(e.target.value)}
                placeholder="sement, цемент, m400"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProdModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(historyProduct)}
        onClose={() => setHistoryProduct(null)}
        title="Narxlar tarixi"
        subtitle={historyProduct ? `${historyProduct.name} · ${historyProduct.packageUnitLabel}` : ''}
        maxWidthClass="max-w-lg"
      >
        {historyProduct && (() => {
          const entries =
            Array.isArray(historyProduct.priceHistory) && historyProduct.priceHistory.length > 0
              ? historyProduct.priceHistory
              : [
                  {
                    date: historyProduct.updatedAt,
                    price: historyProduct.price,
                    supplier: historyProduct.supplierName,
                  },
                ];
          const isDark = db.settings.theme === 'dark';
          return (
            <div className="space-y-4">
              {entries.length >= 2 ? (
                <div className="h-44 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={entries} margin={{ top: 8, right: 12, left: -8, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E2C47' : '#E2E8F0'} />
                      <XAxis dataKey="date" tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <YAxis tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                      <Tooltip
                        formatter={(val: unknown) => [formatUZS(Number(val)), 'Narx']}
                        contentStyle={{
                          backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                          borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                          borderRadius: '10px',
                          fontSize: '12px',
                        }}
                      />
                      <Line type="monotone" dataKey="price" stroke="#38BDF8" strokeWidth={2.5} dot={{ r: 4, fill: '#D4A843' }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Hozircha 1 ta narx yozuvi mavjud. Administrator mahsulot narxini yangilaganda, o‘zgarishlar avtomatik ravishda ushbu tarixda saqlanadi.
                </p>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-[#1E2C47]">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-[#1E2C47] text-left text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-[#0B1221]">
                      <th className="py-2 px-3">Sana</th>
                      <th className="py-2 px-3">Yetkazuvchi</th>
                      <th className="py-2 px-3 text-right">Narx (UZS)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                    {[...entries].reverse().map((h, i) => (
                      <tr key={`${h.date}_${i}`}>
                        <td className="py-2 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatUzDate(h.date, db.settings.dateFormat)}
                        </td>
                        <td className="py-2 px-3 text-slate-700 dark:text-slate-200 truncate max-w-[180px]">
                          {h.supplier}
                        </td>
                        <td className="py-2 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                          {formatUZS(h.price)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        })()}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteProdTarget)}
        onClose={() => setDeleteProdTarget(null)}
        onConfirm={() => {
          if (deleteProdTarget) {
            setCompareIds((prev) => prev.filter((id) => id !== deleteProdTarget.id));
            deleteMarketplaceProduct(deleteProdTarget.id);
          }
        }}
        title="Mahsulotni o‘chirish"
        description={`"${deleteProdTarget?.name ?? ''}" mahsulotini bozor katalogidan o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
      />
    </div>
  );
}
