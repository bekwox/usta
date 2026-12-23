import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import type {
  MarketplaceProduct,
  PriceVerificationStatus,
  RegionalPriceRecord,
  SupplierRecord,
} from '../../types';
import { UZBEK_REGIONS } from '../../data/marketplaceData';
import { formatUZS, formatUzDate, todayISO } from '../../utils/format';
import { daysSincePriceUpdate, isPriceOutdated } from '../../utils/smartEstimatorEngine';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface RegionalPricesTabProps {
  regionalPrices: RegionalPriceRecord[];
  products: MarketplaceProduct[];
  suppliers: SupplierRecord[];
  isAdmin: boolean;
  dateFormat: 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
  onAdd: (record: Omit<RegionalPriceRecord, 'id'>) => void;
  onUpdate: (id: string, patch: Partial<RegionalPriceRecord>) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function RegionalPricesTab({
  regionalPrices,
  products,
  suppliers,
  isAdmin,
  dateFormat,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: RegionalPricesTabProps) {
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<RegionalPriceRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<RegionalPriceRecord | null>(null);

  const [formProductId, setFormProductId] = useState(products[0]?.id ?? '');
  const [formSupplierId, setFormSupplierId] = useState(suppliers[0]?.id ?? '');
  const [formRegion, setFormRegion] = useState(UZBEK_REGIONS[0]);
  const [formDistrict, setFormDistrict] = useState('');
  const [formPrice, setFormPrice] = useState<number>(0);
  const [formSource, setFormSource] = useState('');
  const [formVerification, setFormVerification] = useState<PriceVerificationStatus>('manual');
  const [formDate, setFormDate] = useState(todayISO());

  const productMap = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);
  const supplierMap = useMemo(() => new Map(suppliers.map((s) => [s.id, s])), [suppliers]);

  const filtered = useMemo(() => {
    return regionalPrices.filter((r) => {
      if (regionFilter !== 'all' && r.region !== regionFilter) return false;
      const outdated = isPriceOutdated(r.updatedAt, 30);
      if (statusFilter === 'verified' && (r.verificationStatus !== 'verified' || outdated)) return false;
      if (statusFilter === 'manual' && r.verificationStatus !== 'manual') return false;
      if (statusFilter === 'outdated' && !outdated) return false;
      return true;
    });
  }, [regionalPrices, regionFilter, statusFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormProductId(products[0]?.id ?? '');
    setFormSupplierId(suppliers[0]?.id ?? '');
    setFormRegion(UZBEK_REGIONS[0]);
    setFormDistrict('');
    setFormPrice(products[0]?.price ?? 0);
    setFormSource('Qo‘lda kiritilgan bozor narxi');
    setFormVerification('manual');
    setFormDate(todayISO());
    setModalOpen(true);
  };

  const openEdit = (r: RegionalPriceRecord) => {
    setEditing(r);
    setFormProductId(r.productId);
    setFormSupplierId(r.supplierId);
    setFormRegion(r.region);
    setFormDistrict(r.district);
    setFormPrice(r.price);
    setFormSource(r.source);
    setFormVerification(r.verificationStatus);
    setFormDate(r.updatedAt);
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formProductId || formPrice <= 0) {
      onNotify('Mahsulot va musbat narxni kiriting', 'warning');
      return;
    }
    const payload: Omit<RegionalPriceRecord, 'id'> = {
      productId: formProductId,
      supplierId: formSupplierId,
      region: formRegion,
      district: formDistrict.trim() || 'Markaz',
      price: Number(formPrice),
      currency: 'UZS',
      updatedAt: formDate || todayISO(),
      source: formSource.trim() || 'Qo‘lda kiritilgan',
      verificationStatus: formVerification,
    };
    if (editing) onUpdate(editing.id, payload);
    else onAdd(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Honesty banner */}
      <div className="rounded-xl border border-[#D4A843]/35 bg-[#D4A843]/10 p-4 flex items-start gap-3 text-xs text-[#8A671A] dark:text-[#E5C267]">
        <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-[#D4A843]" />
        <p>
          Ushbu hududiy narxlar jonli onlayn bozor API sidagi avtomatik narxlar emas. Har bir narx yonida manba, tasdiqlash holati va yangilangan sana ko‘rsatiladi; 30 kundan oshgan yozuvlar “Eskirgan” sifatida belgilanadi.
        </p>
      </div>

      {/* Controls */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm"
          >
            <option value="all">Barcha hududlar (14)</option>
            {UZBEK_REGIONS.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm"
          >
            <option value="all">Barcha holatlar</option>
            <option value="verified">Tasdiqlangan va dolzarb</option>
            <option value="manual">Qo‘lda kiritilgan</option>
            <option value="outdated">Eskirgan (&gt;30 kun)</option>
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Hududiy narx qo‘shish
          </button>
        )}
      </div>

      {/* Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <MapPin className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Tanlangan filtr bo‘yicha hududiy narxlar topilmadi.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[740px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Hudud / Tuman</th>
                  <th className="py-3 px-3">Mahsulot</th>
                  <th className="py-3 px-3">Yetkazuvchi</th>
                  <th className="py-3 px-3 text-right">Narx</th>
                  <th className="py-3 px-3">Manba va holat</th>
                  <th className="py-3 px-3">Yangilangan</th>
                  {isAdmin && <th className="py-3 px-4 text-right">Amal</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {filtered.map((r) => {
                  const prod = productMap.get(r.productId);
                  const sup = supplierMap.get(r.supplierId);
                  const outdated = isPriceOutdated(r.updatedAt, 30);
                  const days = daysSincePriceUpdate(r.updatedAt);

                  return (
                    <tr key={r.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{r.region}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">{r.district}</p>
                      </td>
                      <td className="py-3 px-3 text-slate-800 dark:text-slate-200">
                        {prod?.name ?? 'O‘chirilgan mahsulot'}
                        {prod && (
                          <span className="block text-xs text-slate-500 dark:text-slate-400">
                            {prod.packageUnitLabel}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {sup?.name ?? 'Ko‘rsatilmagan'}
                      </td>
                      <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums text-slate-900 dark:text-white whitespace-nowrap">
                        {formatUZS(r.price)}
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <p className="text-slate-700 dark:text-slate-300">{r.source}</p>
                        <div className="mt-0.5 flex items-center gap-1.5">
                          {outdated ? (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                              <AlertTriangle className="w-3 h-3" />
                              Eskirgan
                            </span>
                          ) : r.verificationStatus === 'verified' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3 h-3" />
                              Tasdiqlangan
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-cyan-600 dark:text-cyan-400 font-medium">
                              <Clock className="w-3 h-3" />
                              Qo‘lda kiritilgan
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {formatUzDate(r.updatedAt, dateFormat)}
                        {days !== null && <span className="block text-[11px]">{days} kun oldin</span>}
                      </td>
                      {isAdmin && (
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(r)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-cyan-500/10"
                              aria-label="Tahrirlash"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(r)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                              aria-label="O‘chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Hududiy narxni tahrirlash' : 'Hududiy narx qo‘shish'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
            <span>Mahsulot</span>
            <select
              value={formProductId}
              onChange={(e) => setFormProductId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.packageUnitLabel})
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Viloyat / Shahar</span>
              <select
                value={formRegion}
                onChange={(e) => setFormRegion(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                {UZBEK_REGIONS.map((reg) => (
                  <option key={reg} value={reg}>
                    {reg}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Tuman</span>
              <input
                type="text"
                value={formDistrict}
                onChange={(e) => setFormDistrict(e.target.value)}
                placeholder="Masalan: Chilonzor"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Narx (so‘m) *</span>
              <input
                type="number"
                required
                min={1}
                value={formPrice}
                onChange={(e) => setFormPrice(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazib beruvchi</span>
              <select
                value={formSupplierId}
                onChange={(e) => setFormSupplierId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Tasdiqlash holati</span>
              <select
                value={formVerification}
                onChange={(e) => setFormVerification(e.target.value as PriceVerificationStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                <option value="manual">Qo‘lda kiritilgan</option>
                <option value="verified">Tasdiqlangan</option>
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Sana</span>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono"
              />
            </label>
          </div>

          <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
            <span>Narx manbasi</span>
            <input
              type="text"
              value={formSource}
              onChange={(e) => setFormSource(e.target.value)}
              placeholder="Masalan: Telefon orqali so‘rov, Bozor cheki"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            />
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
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

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
        }}
        title="Hududiy narxni o‘chirish"
        description="Ushbu hududiy narx yozuvini o‘chirishni tasdiqlaysizmi?"
        confirmLabel="O‘chirish"
      />
    </div>
  );
}
