import React, { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Edit3,
  History,
  Plus,
  Search,
  Tag,
  Trash2,
  Upload,
  Scale,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { CatalogProduct, SmartEstimatorCategory } from '../../types';
import { SMART_CATEGORY_LABELS, SMART_CATEGORY_ORDER } from '../../data/smartEstimatorCatalog';
import { daysSincePriceUpdate, exportCatalogToCSV, isPriceOutdated, parseCatalogCSV } from '../../utils/smartEstimatorEngine';
import { formatUZS, formatUzDate, todayISO } from '../../utils/format';
import { isSafeImageUrl } from '../../utils/security';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

export function PriceCatalogTab() {
  const {
    db,
    currentRole,
    addCatalogProduct,
    updateCatalogProduct,
    deleteCatalogProduct,
    bulkImportCatalogProducts,
    notify,
  } = useStore();
  const isAdmin = currentRole === 'admin';

  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState<'all' | SmartEstimatorCategory>('all');
  const [compareOpen, setCompareOpen] = useState(false);
  const [historyProduct, setHistoryProduct] = useState<CatalogProduct | null>(null);
  const [quickPriceTarget, setQuickPriceTarget] = useState<CatalogProduct | null>(null);
  const [quickPriceForm, setQuickPriceForm] = useState({ price: '', supplier: '', updatedAt: todayISO() });
  const [editing, setEditing] = useState<CatalogProduct | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<CatalogProduct | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    name: '',
    category: 'basic' as SmartEstimatorCategory,
    brand: '',
    model: '',
    imageUrl: '',
    unit: 'qop',
    price: '',
    supplier: '',
    updatedAt: todayISO(),
    notes: '',
    consumptionRate: '',
    coverageRate: '',
    packageSize: '',
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.catalogProducts.filter((p) => {
      if (catFilter !== 'all' && p.category !== catFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        p.model.toLowerCase().includes(q) ||
        p.supplier.toLowerCase().includes(q)
      );
    });
  }, [db.catalogProducts, search, catFilter]);

  const outdatedCount = useMemo(
    () => db.catalogProducts.filter((p) => isPriceOutdated(p.updatedAt)).length,
    [db.catalogProducts]
  );

  // Brand comparison groups (products sharing the same normalized name)
  const comparisonGroups = useMemo(() => {
    const map = new Map<string, CatalogProduct[]>();
    for (const p of db.catalogProducts) {
      const key = `${p.name.trim().toLowerCase()}|${p.unit.toLowerCase()}`;
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    return Array.from(map.values()).filter((g) => g.length >= 2);
  }, [db.catalogProducts]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      name: '',
      category: catFilter === 'all' ? 'basic' : catFilter,
      brand: '',
      model: '',
      imageUrl: '',
      unit: 'qop',
      price: '',
      supplier: '',
      updatedAt: todayISO(),
      notes: '',
      consumptionRate: '',
      coverageRate: '',
      packageSize: '',
    });
    setFormOpen(true);
  };

  const openEdit = (p: CatalogProduct) => {
    setEditing(p);
    setForm({
      name: p.name,
      category: p.category,
      brand: p.brand,
      model: p.model,
      imageUrl: p.imageUrl ?? '',
      unit: p.unit,
      price: String(p.price),
      supplier: p.supplier,
      updatedAt: p.updatedAt,
      notes: p.notes,
      consumptionRate: p.consumptionRate ? String(p.consumptionRate) : '',
      coverageRate: p.coverageRate ? String(p.coverageRate) : '',
      packageSize: p.packageSize ? String(p.packageSize) : '',
    });
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const price = Number(form.price);
    if (!form.name.trim() || !Number.isFinite(price) || price < 0) {
      notify('Mahsulot nomi va to‘g‘ri narxni kiriting', 'warning');
      return;
    }
    if (form.imageUrl.trim() && !isSafeImageUrl(form.imageUrl.trim())) {
      notify('Rasm havolasi xavfsiz emas (https:// yoki /... ishlating)', 'warning');
      return;
    }
    const payload = {
      name: form.name.trim(),
      category: form.category,
      brand: form.brand.trim() || 'Standart',
      model: form.model.trim(),
      imageUrl: form.imageUrl.trim() || undefined,
      unit: form.unit.trim() || 'dona',
      price: Math.round(price),
      supplier: form.supplier.trim(),
      updatedAt: form.updatedAt || todayISO(),
      notes: form.notes.trim(),
      consumptionRate: form.consumptionRate ? Number(form.consumptionRate) : undefined,
      coverageRate: form.coverageRate ? Number(form.coverageRate) : undefined,
      packageSize: form.packageSize ? Number(form.packageSize) : undefined,
    };
    if (editing) {
      updateCatalogProduct(editing.id, payload);
    } else {
      addCatalogProduct(payload);
    }
    setFormOpen(false);
  };

  const handleExportCSV = () => {
    const csv = exportCatalogToCSV(db.catalogProducts);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `usta-pro-ai-narxlar-${todayISO()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Narxlar katalogi CSV ko‘rinishida yuklab olindi');
  };

  const handleDownloadSampleCSV = () => {
    const sample = [
      'name,category,brand,model,unit,price,supplier,updatedAt,notes',
      '"Sement M400 (50 kg)","basic","Qizilqumsement","CEM II","qop","46000","Bektemir Bozori","' + todayISO() + '","Namuna qator"',
      '"Gips suvoq (30 kg)","wall_ceiling","Knauf","Rotband","qop","76000","Knauf Diler","' + todayISO() + '","8.5 kg/m2 (10 mm)"',
    ].join('\n');
    const blob = new Blob([sample], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'usta-pro-ai-narxlar-namuna.csv';
    a.click();
    URL.revokeObjectURL(url);
    notify('Namuna CSV fayli yuklab olindi', 'info');
  };

  const openQuickPrice = (p: CatalogProduct) => {
    setQuickPriceTarget(p);
    setQuickPriceForm({
      price: String(p.price),
      supplier: p.supplier,
      updatedAt: todayISO(),
    });
  };

  const handleQuickPriceSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickPriceTarget) return;
    const price = Number(quickPriceForm.price);
    if (!Number.isFinite(price) || price < 0) {
      notify('To‘g‘ri narxni kiriting', 'warning');
      return;
    }
    const nextSupplier = quickPriceForm.supplier.trim() || quickPriceTarget.supplier;
    const nextDate = quickPriceForm.updatedAt || todayISO();
    const shouldAppendHistory =
      Math.round(price) !== quickPriceTarget.price ||
      nextSupplier !== quickPriceTarget.supplier;
    updateCatalogProduct(quickPriceTarget.id, {
      price: Math.round(price),
      supplier: nextSupplier,
      updatedAt: nextDate,
      priceHistory: shouldAppendHistory
        ? [
            ...quickPriceTarget.priceHistory,
            { date: nextDate, price: Math.round(price), supplier: nextSupplier },
          ]
        : quickPriceTarget.priceHistory,
    });
    setQuickPriceTarget(null);
  };

  const handleImportCSV = (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      notify('CSV fayl hajmi 2 MB dan oshmasligi kerak', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const parsed = parseCatalogCSV(text);
      if (parsed.length === 0) {
        notify('CSV faylda yaroqli mahsulot qatorlari topilmadi', 'warning');
        return;
      }
      bulkImportCatalogProducts(parsed);
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[220px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Mahsulot, brend yoki yetkazuvchi..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as 'all' | SmartEstimatorCategory)}
            className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="all">Barcha toifalar ({db.catalogProducts.length})</option>
            {SMART_CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {SMART_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setCompareOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/50"
          >
            <Scale className="w-4 h-4 text-cyan-500" />
            Brendlarni solishtirish ({comparisonGroups.length})
          </button>
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#131E33]"
          >
            <Download className="w-4 h-4" />
            CSV eksport
          </button>
          {isAdmin && (
            <>
              <button
                type="button"
                onClick={handleDownloadSampleCSV}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-[#131E33]"
                title="CSV import formatini ko‘rish"
              >
                <Download className="w-4 h-4 text-cyan-500" />
                Namuna CSV
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#131E33]"
              >
                <Upload className="w-4 h-4" />
                CSV import
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".csv,text/csv"
                className="hidden"
                onChange={(e) => {
                  handleImportCSV(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={openAdd}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                Mahsulot qo‘shish
              </button>
            </>
          )}
        </div>
      </div>

      {outdatedCount > 0 && (
        <div className="rounded-lg border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2.5">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            <strong>Diqqat:</strong> {outdatedCount} ta mahsulot narxi 30 kundan oldin yangilangan. Avtomatik bozor integratsiyasi mavjud emas — xarid oldidan narxlarni qo‘lda yoki CSV orqali yangilang.
          </span>
        </div>
      )}

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] text-xs font-medium text-slate-500 dark:text-slate-400">
              <tr>
                <th className="py-3 px-4">Mahsulot / Model</th>
                <th className="py-3 px-4">Toifa</th>
                <th className="py-3 px-4">Brend</th>
                <th className="py-3 px-4">Yetkazuvchi</th>
                <th className="py-3 px-4 text-right">Narx (UZS)</th>
                <th className="py-3 px-4">Yangilangan</th>
                <th className="py-3 px-4 text-right">Amallar</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
              {filtered.map((p) => {
                const outdated = isPriceOutdated(p.updatedAt);
                return (
                  <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        {p.imageUrl && isSafeImageUrl(p.imageUrl) && (
                          <img
                            src={p.imageUrl}
                            alt={p.name}
                            className="w-9 h-9 rounded-md object-cover border border-slate-200 dark:border-[#1E2C47] shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{p.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[240px]">
                            {p.model || p.notes || '—'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {SMART_CATEGORY_LABELS[p.category]}
                    </td>
                    <td className="py-3 px-4 text-xs font-medium text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {p.brand}
                    </td>
                    <td className="py-3 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {p.supplier || '—'}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                      {formatUZS(p.price)}{' '}
                      <span className="text-xs font-normal text-slate-400">/ {p.unit}</span>
                    </td>
                    <td className="py-3 px-4 text-xs font-mono tabular-nums whitespace-nowrap">
                      {(() => {
                        const age = daysSincePriceUpdate(p.updatedAt);
                        const ageLabel =
                          age === null ? '' : age === 0 ? 'Bugun' : `${age} kun oldin`;
                        return (
                          <div className={outdated ? 'text-amber-500 font-medium' : 'text-slate-500 dark:text-slate-400'}>
                            <div>{formatUzDate(p.updatedAt, db.settings.dateFormat)}</div>
                            <div className="text-[10px]">
                              {ageLabel}{outdated ? ' · eskirgan' : ''}
                            </div>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => openQuickPrice(p)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-500 hover:bg-emerald-500/10"
                            title="Yetkazuvchi narxini tezkor yangilash"
                            aria-label="Narxni tezkor yangilash"
                          >
                            <Tag className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setHistoryProduct(p)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-cyan-500 hover:bg-cyan-500/10"
                          title="Narx tarixi"
                          aria-label="Narx tarixi"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEdit(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-blue-500 hover:bg-blue-500/10"
                              title="Tahrirlash"
                              aria-label="Tahrirlash"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(p)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-500/10"
                              title="O‘chirish"
                              aria-label="O‘chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
                    Mahsulotlar topilmadi.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add/Edit Product Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Mahsulot narxini tahrirlash' : 'Yangi mahsulot qo‘shish'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Nomi *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Toifa</label>
              <select
                value={form.category}
                onChange={(e) => setForm((s) => ({ ...s, category: e.target.value as SmartEstimatorCategory }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              >
                {SMART_CATEGORY_ORDER.map((c) => (
                  <option key={c} value={c}>{SMART_CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Brend</label>
              <input
                type="text"
                value={form.brand}
                onChange={(e) => setForm((s) => ({ ...s, brand: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Model</label>
              <input
                type="text"
                value={form.model}
                onChange={(e) => setForm((s) => ({ ...s, model: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Birlik (qop, m², l...)</label>
              <input
                type="text"
                required
                value={form.unit}
                onChange={(e) => setForm((s) => ({ ...s, unit: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Narx (UZS) *</label>
              <input
                type="number"
                required
                min={0}
                value={form.price}
                onChange={(e) => setForm((s) => ({ ...s, price: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Yetkazuvchi</label>
              <input
                type="text"
                value={form.supplier}
                onChange={(e) => setForm((s) => ({ ...s, supplier: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Yangilangan sana</label>
              <input
                type="date"
                value={form.updatedAt}
                onChange={(e) => setForm((s) => ({ ...s, updatedAt: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Sarf normasi</label>
              <input
                type="number"
                step="0.01"
                value={form.consumptionRate}
                onChange={(e) => setForm((s) => ({ ...s, consumptionRate: e.target.value }))}
                placeholder="ixtiyoriy"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Qoplash (m²/l)</label>
              <input
                type="number"
                step="0.1"
                value={form.coverageRate}
                onChange={(e) => setForm((s) => ({ ...s, coverageRate: e.target.value }))}
                placeholder="ixtiyoriy"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-500 mb-1">Qadoq hajmi</label>
              <input
                type="number"
                step="0.1"
                value={form.packageSize}
                onChange={(e) => setForm((s) => ({ ...s, packageSize: e.target.value }))}
                placeholder="kg / l"
                className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Rasm havolasi (ixtiyoriy)</label>
            <input
              type="text"
              value={form.imageUrl}
              onChange={(e) => setForm((s) => ({ ...s, imageUrl: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">Izoh</label>
            <textarea
              rows={2}
              value={form.notes}
              onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm">
              Bekor qilish
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      {/* Price History Modal */}
      <Modal
        open={Boolean(historyProduct)}
        onClose={() => setHistoryProduct(null)}
        title={`Narx tarixi — ${historyProduct?.name ?? ''}`}
        maxWidthClass="max-w-md"
      >
        {historyProduct && (
          <div className="space-y-3">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {historyProduct.brand} · {historyProduct.model}
            </p>
            <ul className="divide-y divide-slate-200 dark:divide-[#1E2C47]">
              {[...historyProduct.priceHistory].reverse().map((h, i) => (
                <li key={`${h.date}_${i}`} className="py-2.5 flex items-center justify-between text-sm">
                  <div>
                    <div className="font-mono text-xs text-slate-500">
                      {formatUzDate(h.date, db.settings.dateFormat)}
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">{h.supplier || '—'}</div>
                  </div>
                  <div className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatUZS(h.price)}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Modal>

      {/* Brand Comparison Modal */}
      <Modal
        open={compareOpen}
        onClose={() => setCompareOpen(false)}
        title="Brendlar va yetkazuvchilarni solishtirish"
        maxWidthClass="max-w-2xl"
      >
        {comparisonGroups.length === 0 ? (
          <p className="text-sm text-slate-500">
            Solishtirish uchun bir xil nomli kamida 2 ta brend mahsuloti bo‘lishi kerak.
          </p>
        ) : (
          <div className="space-y-5">
            {comparisonGroups.map((group) => {
              const sorted = [...group].sort((a, b) => a.price - b.price);
              const minPrice = sorted[0].price;
              return (
                <div key={sorted[0].id} className="rounded-lg border border-slate-200 dark:border-[#1E2C47] overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-50 dark:bg-[#0B1221] text-sm font-semibold text-slate-900 dark:text-white">
                    {sorted[0].name} ({sorted[0].unit})
                  </div>
                  <div className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                    {sorted.map((p) => {
                      const diff = p.price - minPrice;
                      return (
                        <div key={p.id} className="px-4 py-2.5 flex items-center justify-between gap-3 text-sm">
                          <div>
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {p.brand} <span className="text-xs text-slate-400">({p.model})</span>
                            </div>
                            <div className="text-xs text-slate-500">{p.supplier}</div>
                          </div>
                          <div className="text-right font-mono tabular-nums">
                            <div className="font-semibold text-slate-900 dark:text-white">{formatUZS(p.price)}</div>
                            <div className={`text-xs ${diff === 0 ? 'text-emerald-500' : 'text-amber-500'}`}>
                              {diff === 0 ? 'Eng arzon' : `+${formatUZS(diff)}`}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Modal>

      {/* Quick Supplier Price Update Modal */}
      <Modal
        open={Boolean(quickPriceTarget)}
        onClose={() => setQuickPriceTarget(null)}
        title={`Narxni yangilash — ${quickPriceTarget?.name ?? ''}`}
        maxWidthClass="max-w-md"
      >
        {quickPriceTarget && (
          <form onSubmit={handleQuickPriceSubmit} className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {quickPriceTarget.brand} ({quickPriceTarget.model || quickPriceTarget.unit}) — avvalgi narx:{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-100">
                {formatUZS(quickPriceTarget.price)}
              </strong>
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yangi narx (UZS / {quickPriceTarget.unit}) *
              </label>
              <input
                type="number"
                required
                min={0}
                value={quickPriceForm.price}
                onChange={(e) => setQuickPriceForm((s) => ({ ...s, price: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Yetkazuvchi / do‘kon
              </label>
              <input
                type="text"
                value={quickPriceForm.supplier}
                onChange={(e) => setQuickPriceForm((s) => ({ ...s, supplier: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Sana
              </label>
              <input
                type="date"
                value={quickPriceForm.updatedAt}
                onChange={(e) => setQuickPriceForm((s) => ({ ...s, updatedAt: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setQuickPriceTarget(null)}
                className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm"
              >
                Bekor
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-medium"
              >
                Tarixga saqlash
              </button>
            </div>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteCatalogProduct(deleteTarget.id)}
        title="Mahsulotni o‘chirish"
        description={`“${deleteTarget?.name ?? ''} (${deleteTarget?.brand ?? ''})” mahsulotini katalogdan o‘chirmoqchimisiz?`}
        confirmLabel="Ha, o‘chirish"
      />
    </div>
  );
}
