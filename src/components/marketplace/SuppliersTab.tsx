import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Building2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import type { MarketCategoryId, SupplierRecord } from '../../types';
import {
  MARKET_CATEGORIES,
  MARKET_CATEGORY_MAP,
  UZBEK_REGIONS,
  normalizeSearchText,
} from '../../data/marketplaceData';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

interface SuppliersTabProps {
  suppliers: SupplierRecord[];
  isAdmin: boolean;
  onAdd: (supplier: Omit<SupplierRecord, 'id' | 'createdAt'>) => void;
  onUpdate: (id: string, patch: Partial<SupplierRecord>) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function SuppliersTab({
  suppliers,
  isAdmin,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: SuppliersTabProps) {
  const [query, setQuery] = useState('');
  const [regionFilter, setRegionFilter] = useState('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SupplierRecord | null>(null);

  const [formName, setFormName] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formRegion, setFormRegion] = useState(UZBEK_REGIONS[0]);
  const [formAddress, setFormAddress] = useState('');
  const [formDelivery, setFormDelivery] = useState('');
  const [formCategories, setFormCategories] = useState<MarketCategoryId[]>([]);
  const [formNotes, setFormNotes] = useState('');
  const [formVerified, setFormVerified] = useState(false);

  const filtered = useMemo(() => {
    const normQ = normalizeSearchText(query);
    return suppliers.filter((s) => {
      if (regionFilter !== 'all' && s.region !== regionFilter) return false;
      if (categoryFilter !== 'all' && !s.categories.includes(categoryFilter as MarketCategoryId)) return false;
      if (normQ) {
        const hay = normalizeSearchText(`${s.name} ${s.address} ${s.region} ${s.notes} ${s.phone}`);
        if (!hay.includes(normQ)) return false;
      }
      return true;
    });
  }, [suppliers, query, regionFilter, categoryFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormName('');
    setFormPhone('');
    setFormRegion(UZBEK_REGIONS[0]);
    setFormAddress('');
    setFormDelivery('');
    setFormCategories(['cement_concrete']);
    setFormNotes('');
    setFormVerified(false);
    setModalOpen(true);
  };

  const openEdit = (s: SupplierRecord) => {
    setEditing(s);
    setFormName(s.name);
    setFormPhone(s.phone);
    setFormRegion(s.region);
    setFormAddress(s.address);
    setFormDelivery(s.deliveryOptions);
    setFormCategories([...s.categories]);
    setFormNotes(s.notes);
    setFormVerified(s.verified);
    setModalOpen(true);
  };

  const toggleCat = (id: MarketCategoryId) => {
    setFormCategories((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      onNotify('Yetkazib beruvchi nomini kiriting', 'warning');
      return;
    }
    const payload: Omit<SupplierRecord, 'id' | 'createdAt'> = {
      name: formName.trim(),
      phone: formPhone.trim(),
      region: formRegion,
      address: formAddress.trim(),
      deliveryOptions: formDelivery.trim(),
      categories: formCategories.length > 0 ? formCategories : ['other'],
      notes: formNotes.trim(),
      verified: formVerified,
    };
    if (editing) onUpdate(editing.id, payload);
    else onAdd(payload);
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Do‘kon yoki hudud qidirish..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            />
          </div>

          <select
            value={regionFilter}
            onChange={(e) => setRegionFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm"
          >
            <option value="all">Barcha hududlar</option>
            {UZBEK_REGIONS.map((reg) => (
              <option key={reg} value={reg}>
                {reg}
              </option>
            ))}
          </select>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm"
          >
            <option value="all">Barcha toifalar</option>
            {MARKET_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Yetkazuvchi qo‘shish
          </button>
        )}
      </div>

      {/* Directory Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-10 text-center space-y-2">
          <Building2 className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Mos keladigan yetkazib beruvchi topilmadi.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map((s) => (
            <article
              key={s.id}
              className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 flex flex-col gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {s.name}
                    </h4>
                    {s.verified && (
                      <BadgeCheck
                        className="w-4 h-4 text-emerald-500 shrink-0"
                        aria-label="Tasdiqlangan yetkazuvchi"
                      />
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" />
                    <span className="truncate">{s.region}</span>
                  </p>
                </div>

                {isAdmin && (
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(s)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-cyan-500/10"
                      aria-label="Tahrirlash"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(s)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>

              <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                <p className="flex items-center gap-2 font-mono tabular-nums">
                  <Phone className="w-3.5 h-3.5 text-cyan-500 shrink-0" />
                  <span>{s.phone || 'Kiritilmagan'}</span>
                </p>
                <p className="text-slate-500 dark:text-slate-400">{s.address || 'Manzil ko‘rsatilmagan'}</p>
                <p className="flex items-start gap-2">
                  <Truck className="w-3.5 h-3.5 text-[#D4A843] shrink-0 mt-0.5" />
                  <span>{s.deliveryOptions || 'Yetkazib berish shartlari kelishiladi'}</span>
                </p>
              </div>

              <div className="text-[11px] text-slate-500 dark:text-slate-400 border-t border-slate-100 dark:border-[#1E2C47] pt-2.5">
                <span className="font-medium text-slate-600 dark:text-slate-300">Toifalar: </span>
                {s.categories.map((c) => MARKET_CATEGORY_MAP[c]?.shortLabel ?? c).join(' · ')}
              </div>

              {s.notes && (
                <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                  {s.notes}
                </p>
              )}
            </article>
          ))}
        </div>
      )}

      {/* Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? 'Yetkazuvchini tahrirlash' : 'Yangi yetkazib beruvchi'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Nomi *</span>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Telefon</span>
              <input
                type="text"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="+998 90 ..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Hudud</span>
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
              <span>Manzil</span>
              <input
                type="text"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
            <span>Yetkazib berish shartlari</span>
            <input
              type="text"
              value={formDelivery}
              onChange={(e) => setFormDelivery(e.target.value)}
              placeholder="Masalan: Gazel / Kamaz (1 kun)"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            />
          </label>

          <div className="space-y-1.5">
            <span className="text-xs text-slate-600 dark:text-slate-300 block">Asosiy toifalar</span>
            <div className="flex flex-wrap gap-1.5">
              {MARKET_CATEGORIES.map((c) => {
                const active = formCategories.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => toggleCat(c.id)}
                    className={`px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors ${
                      active
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-600 dark:text-cyan-300'
                        : 'border-slate-300 dark:border-[#1E2C47] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {c.shortLabel}
                  </button>
                );
              })}
            </div>
          </div>

          <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
            <span>Izoh</span>
            <textarea
              rows={2}
              value={formNotes}
              onChange={(e) => setFormNotes(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            />
          </label>

          <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={formVerified}
              onChange={(e) => setFormVerified(e.target.checked)}
              className="rounded border-slate-300 text-emerald-600"
            />
            Tasdiqlangan yetkazuvchi belgisi (verified)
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
        title="Yetkazuvchini o‘chirish"
        description={`"${deleteTarget?.name ?? ''}" yozuvini ro‘yxatdan o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
      />
    </div>
  );
}
