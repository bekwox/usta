import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Edit3,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { MaterialCategory, MaterialItem } from '../types';
import { formatUZS, formatUzDate, todayISO } from '../utils/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

const CATEGORIES: MaterialCategory[] = [
  'Sement',
  'Qum',
  'Shag‘al',
  'Suvoq',
  'Kafel',
  'Bo‘yoq',
  'Quvurlar',
  'Elektr materiallari',
  'Boshqa',
];

export function InventoryView() {
  const { db, addMaterial, updateMaterial, deleteMaterial, recordMovement } = useStore();

  const [tab, setTab] = useState<'stock' | 'history'>('stock');
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'Barchasi' | MaterialCategory>('Barchasi');
  const [materialModalOpen, setMaterialModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<MaterialItem | null>(null);

  const [movementModalOpen, setMovementModalOpen] = useState(false);
  const [movementType, setMovementType] = useState<'kirim' | 'chiqim'>('kirim');
  const [movementMaterialId, setMovementMaterialId] = useState('');
  const [movementQty, setMovementQty] = useState('');
  const [movementPrice, setMovementPrice] = useState('');
  const [movementProjectId, setMovementProjectId] = useState('');
  const [movementNote, setMovementNote] = useState('');
  const [movementDate, setMovementDate] = useState(todayISO());
  const [syncExpense, setSyncExpense] = useState(true);

  const [form, setForm] = useState({
    name: '',
    category: 'Sement' as MaterialCategory,
    unit: 'qop',
    stock: '0',
    minStock: '10',
    purchasePrice: '0',
    supplier: '',
  });

  const summary = useMemo(() => {
    const totalValue = db.materials.reduce((sum, m) => sum + m.stock * m.purchasePrice, 0);
    const lowCount = db.materials.filter((m) => m.stock <= m.minStock).length;
    return { totalItems: db.materials.length, totalValue, lowCount };
  }, [db.materials]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.materials.filter((m) => {
      if (categoryFilter !== 'Barchasi' && m.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        m.name.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q) ||
        m.supplier.toLowerCase().includes(q)
      );
    });
  }, [db.materials, search, categoryFilter]);

  const sortedMovements = useMemo(
    () => [...db.movements].sort((a, b) => b.date.localeCompare(a.date)),
    [db.movements]
  );

  const openCreateMaterial = () => {
    setEditing(null);
    setForm({
      name: '',
      category: 'Sement',
      unit: 'qop',
      stock: '0',
      minStock: '10',
      purchasePrice: '0',
      supplier: '',
    });
    setMaterialModalOpen(true);
  };

  const openEditMaterial = (m: MaterialItem) => {
    setEditing(m);
    setForm({
      name: m.name,
      category: m.category,
      unit: m.unit,
      stock: String(m.stock),
      minStock: String(m.minStock),
      purchasePrice: String(m.purchasePrice),
      supplier: m.supplier,
    });
    setMaterialModalOpen(true);
  };

  const openMovement = (m: MaterialItem, type: 'kirim' | 'chiqim') => {
    setMovementMaterialId(m.id);
    setMovementType(type);
    setMovementQty('');
    setMovementPrice(String(m.purchasePrice));
    setMovementProjectId(db.projects.find((p) => p.status === 'Jarayonda')?.id ?? '');
    setMovementNote('');
    setMovementDate(todayISO());
    setSyncExpense(type === 'kirim');
    setMovementModalOpen(true);
  };

  const handleSaveMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const payload = {
      name: form.name.trim(),
      category: form.category,
      unit: form.unit.trim() || 'dona',
      stock: Math.max(0, Number(form.stock) || 0),
      minStock: Math.max(0, Number(form.minStock) || 0),
      purchasePrice: Math.max(0, Number(form.purchasePrice) || 0),
      supplier: form.supplier.trim(),
    };
    if (editing) {
      updateMaterial(editing.id, payload);
    } else {
      addMaterial(payload);
    }
    setMaterialModalOpen(false);
  };

  const handleSaveMovement = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(movementQty);
    if (!movementMaterialId || !qty || qty <= 0) return;
    recordMovement(
      {
        materialId: movementMaterialId,
        type: movementType,
        quantity: qty,
        unitPrice: Math.max(0, Number(movementPrice) || 0),
        projectId: movementProjectId || undefined,
        note: movementNote.trim() || (movementType === 'kirim' ? 'Material xaridi' : 'Obyektga chiqim'),
        date: movementDate,
      },
      movementType === 'kirim' && syncExpense
    );
    setMovementModalOpen(false);
  };

  const activeMovementMaterial = db.materials.find((m) => m.id === movementMaterialId);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Ombor va materiallar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Xaridlar, ishlatilgan materiallar, qoldiq va kam qolish ogohlantirishlari.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateMaterial}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Material qo‘shish
        </button>
      </div>

      {/* Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Jami material turlari</p>
          <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            {summary.totalItems}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Ombor qiymati (xarid narxida)</p>
          <p className="mt-2 text-2xl font-mono font-semibold tabular-nums text-[#B58927] dark:text-[#D4A843]">
            {formatUZS(summary.totalValue)}
          </p>
        </div>
        <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Kam qolgan materiallar</p>
          <p className={`mt-2 text-2xl font-mono font-semibold tabular-nums ${summary.lowCount > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
            {summary.lowCount}
          </p>
        </div>
      </div>

      {/* Tabs & Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E2C47] self-start">
          <button
            type="button"
            onClick={() => setTab('stock')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
              tab === 'stock'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Ombor qoldig‘i ({db.materials.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md ${
              tab === 'history'
                ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Kirim-chiqim tarixi ({db.movements.length})
          </button>
        </div>

        {tab === 'stock' && (
          <div className="flex flex-col sm:flex-row gap-2 flex-1 md:max-w-lg">
            <div className="relative flex-1">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Material qidirish..."
                className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm"
              />
            </div>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'Barchasi' | MaterialCategory)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm"
            >
              <option value="Barchasi">Barcha toifalar</option>
              {CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>{cat}</option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Content */}
      {tab === 'stock' ? (
        <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          {filteredMaterials.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Material topilmadi.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2C47] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Material</th>
                    <th className="py-3 px-3 hidden md:table-cell">Toifa</th>
                    <th className="py-3 px-3 text-right">Qoldiq</th>
                    <th className="py-3 px-3 text-right hidden sm:table-cell">Xarid narxi</th>
                    <th className="py-3 px-3">Holat</th>
                    <th className="py-3 px-5 text-right">Amallar</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                  {filteredMaterials.map((m) => {
                    const isLow = m.stock <= m.minStock;
                    return (
                      <tr key={m.id} className="hover:bg-slate-50 dark:hover:bg-[#131E33]/60">
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900 dark:text-slate-100">{m.name}</div>
                          <div className="text-xs text-slate-500 dark:text-slate-400">
                            {m.supplier || 'Yetkazib beruvchi ko‘rsatilmagan'}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 hidden md:table-cell whitespace-nowrap">
                          {m.category}
                        </td>
                        <td className="py-3 px-3 text-right font-mono font-semibold tabular-nums whitespace-nowrap">
                          {m.stock} {m.unit}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 hidden sm:table-cell whitespace-nowrap">
                          {formatUZS(m.purchasePrice)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {isLow ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-600 dark:text-amber-400">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              Kam qoldi
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Yetarli
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-5 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openMovement(m, 'kirim')}
                              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/10"
                              title="Kirim / Xarid"
                            >
                              + Kirim
                            </button>
                            <button
                              type="button"
                              onClick={() => openMovement(m, 'chiqim')}
                              className="px-2.5 py-1.5 rounded-md text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                              title="Chiqim / Ishlatish"
                            >
                              - Chiqim
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditMaterial(m)}
                              className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-slate-100"
                              aria-label="Tahrirlash"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(m)}
                              className="p-1.5 text-slate-400 hover:text-red-500"
                              aria-label="O‘chirish"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : (
        <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          {sortedMovements.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Hali kirim-chiqim yozuvlari yo‘q.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2C47] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Sana</th>
                    <th className="py-3 px-3">Amal</th>
                    <th className="py-3 px-3">Material</th>
                    <th className="py-3 px-3 hidden md:table-cell">Loyiha / Izoh</th>
                    <th className="py-3 px-3 text-right">Miqdor</th>
                    <th className="py-3 px-5 text-right">Summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                  {sortedMovements.map((mv) => {
                    const mat = db.materials.find((m) => m.id === mv.materialId);
                    const proj = db.projects.find((p) => p.id === mv.projectId);
                    return (
                      <tr key={mv.id}>
                        <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                          {formatUzDate(mv.date, db.settings.dateFormat)}
                        </td>
                        <td className="py-3 px-3 whitespace-nowrap">
                          {mv.type === 'kirim' ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              <ArrowDownLeft className="w-3.5 h-3.5" />
                              Kirim
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 dark:text-blue-400">
                              <ArrowUpRight className="w-3.5 h-3.5" />
                              Chiqim
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                          {mat?.name ?? 'O‘chirilgan material'}
                        </td>
                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400 hidden md:table-cell">
                          {proj ? `${proj.title} — ` : ''}{mv.note}
                        </td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                          {mv.type === 'kirim' ? '+' : '-'}{mv.quantity} {mat?.unit ?? ''}
                        </td>
                        <td className="py-3 px-5 text-right font-mono tabular-nums whitespace-nowrap">
                          {formatUZS(mv.totalPrice)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* Material Create/Edit Modal */}
      <Modal
        open={materialModalOpen}
        onClose={() => setMaterialModalOpen(false)}
        title={editing ? 'Materialni tahrirlash' : 'Yangi material qo‘shish'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveMaterial} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Material nomi *
            </label>
            <input
              type="text"
              value={form.name}
              onChange={(e) => setForm((s) => ({ ...s, name: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              required
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Toifa
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((s) => ({ ...s, category: e.target.value as MaterialCategory }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                O‘lchov birligi
              </label>
              <input
                type="text"
                value={form.unit}
                onChange={(e) => setForm((s) => ({ ...s, unit: e.target.value }))}
                placeholder="qop, m³, m², dona, l"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Qoldiq
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.stock}
                onChange={(e) => setForm((s) => ({ ...s, stock: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Min. chegara
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                value={form.minStock}
                onChange={(e) => setForm((s) => ({ ...s, minStock: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Narxi (UZS)
              </label>
              <input
                type="number"
                min="0"
                value={form.purchasePrice}
                onChange={(e) => setForm((s) => ({ ...s, purchasePrice: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Yetkazib beruvchi / do‘kon
            </label>
            <input
              type="text"
              value={form.supplier}
              onChange={(e) => setForm((s) => ({ ...s, supplier: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setMaterialModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium">
              Bekor qilish
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      {/* Stock Movement Modal */}
      <Modal
        open={movementModalOpen}
        onClose={() => setMovementModalOpen(false)}
        title={movementType === 'kirim' ? 'Material kirimi (xarid)' : 'Material chiqimi (ishlatish)'}
        subtitle={activeMovementMaterial ? `${activeMovementMaterial.name} · Joriy qoldiq: ${activeMovementMaterial.stock} ${activeMovementMaterial.unit}` : undefined}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveMovement} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Miqdor ({activeMovementMaterial?.unit}) *
              </label>
              <input
                type="number"
                step="0.1"
                min="0.1"
                value={movementQty}
                onChange={(e) => setMovementQty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Birlik narxi (UZS)
              </label>
              <input
                type="number"
                min="0"
                value={movementPrice}
                onChange={(e) => setMovementPrice(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={movementDate}
                onChange={(e) => setMovementDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Loyiha (ixtiyoriy)
              </label>
              <select
                value={movementProjectId}
                onChange={(e) => setMovementProjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="">Umumiy ombor</option>
                {db.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Izoh
            </label>
            <input
              type="text"
              value={movementNote}
              onChange={(e) => setMovementNote(e.target.value)}
              placeholder={movementType === 'kirim' ? 'Yetkazib berish yoki chek raqami' : 'Qaysi ishga sarflandi'}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>

          {movementType === 'kirim' && (
            <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={syncExpense}
                onChange={(e) => setSyncExpense(e.target.checked)}
                className="rounded border-slate-300"
              />
              Moliyaga avtomatik xarajat sifatida qo‘shish
            </label>
          )}

          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setMovementModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium">
              Bekor qilish
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Qayd etish
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Materialni o‘chirish"
        description={`"${deleteTarget?.name ?? ''}" materialini va unga bog‘liq kirim-chiqim tarixini o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          if (deleteTarget) deleteMaterial(deleteTarget.id);
        }}
      />
    </div>
  );
}
