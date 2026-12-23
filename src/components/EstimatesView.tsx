import React, { useEffect, useMemo, useState } from 'react';
import {
  FileText,
  Plus,
  Printer,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Estimate, EstimateMaterialRow } from '../types';
import { formatNumber, formatUZS, formatUzDate, generateId, todayISO } from '../utils/format';
import { ConfirmDialog } from './ui/ConfirmDialog';

function calcEstimateTotals(est: {
  laborCost: number;
  materials: EstimateMaterialRow[];
  additionalExpenses: number;
  discount: number;
  paidAmount: number;
}) {
  const materialsTotal = est.materials.reduce(
    (sum, r) => sum + Math.max(0, r.quantity) * Math.max(0, r.unitPrice),
    0
  );
  const subtotal = materialsTotal + Math.max(0, est.laborCost) + Math.max(0, est.additionalExpenses);
  const total = Math.max(0, subtotal - Math.max(0, est.discount));
  const remaining = Math.max(0, total - Math.max(0, est.paidAmount));
  return { materialsTotal, subtotal, total, remaining };
}

function makeEmptyEstimate(count: number): Omit<Estimate, 'id' | 'updatedAt'> {
  return {
    number: `SM-${new Date().getFullYear()}-${String(count + 1).padStart(3, '0')}`,
    date: todayISO(),
    customerId: '',
    customerName: '',
    projectId: '',
    projectName: '',
    workDescription: '',
    laborCost: 0,
    materials: [
      { id: generateId('em'), name: '', unit: 'm²', quantity: 1, unitPrice: 0 },
    ],
    additionalExpenses: 0,
    discount: 0,
    paidAmount: 0,
    approvedForClient: false,
    notes: 'Narxlar smeta tuzilgan sana bo‘yicha taxminiy hisoblangan. Qo‘shimcha ishlar alohida kelishiladi.',
  };
}

export function EstimatesView() {
  const {
    db,
    addEstimate,
    updateEstimate,
    deleteEstimate,
    consumePendingEstimateMaterials,
    notify,
  } = useStore();

  const [selectedId, setSelectedId] = useState<string | null>(db.estimates[0]?.id ?? null);
  const [draft, setDraft] = useState<Omit<Estimate, 'id' | 'updatedAt'>>(() => {
    const existing = db.estimates[0];
    if (existing) {
      const { id: _id, updatedAt: _u, ...rest } = existing;
      return rest;
    }
    return makeEmptyEstimate(db.estimates.length);
  });
  const [previewOpen, setPreviewOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Estimate | null>(null);

  // Pull materials sent from CalculatorsView
  useEffect(() => {
    const pending = consumePendingEstimateMaterials();
    if (pending.length > 0) {
      setDraft((prev) => ({
        ...prev,
        materials: [
          ...prev.materials.filter((r) => r.name.trim() !== ''),
          ...pending.map((p) => ({
            id: generateId('em'),
            name: p.name,
            unit: p.unit,
            quantity: p.quantity,
            unitPrice: p.unitPrice ?? 0,
          })),
        ],
      }));
    }
  }, [consumePendingEstimateMaterials]);

  const totals = useMemo(() => calcEstimateTotals(draft), [draft]);

  const handleSelectEstimate = (est: Estimate) => {
    setSelectedId(est.id);
    const { id: _id, updatedAt: _u, ...rest } = est;
    setDraft(rest);
  };

  const handleNewEstimate = () => {
    setSelectedId(null);
    setDraft(makeEmptyEstimate(db.estimates.length));
  };

  const handleSave = () => {
    if (!draft.customerName.trim() && !draft.projectName.trim()) {
      notify('Mijoz yoki loyiha nomini kiriting', 'warning');
      return;
    }
    if (selectedId) {
      updateEstimate(selectedId, draft);
    } else {
      const created = addEstimate(draft);
      setSelectedId(created.id);
    }
  };

  const handleAddRow = () => {
    setDraft((prev) => ({
      ...prev,
      materials: [
        ...prev.materials,
        { id: generateId('em'), name: '', unit: 'dona', quantity: 1, unitPrice: 0 },
      ],
    }));
  };

  const handleUpdateRow = (id: string, patch: Partial<EstimateMaterialRow>) => {
    setDraft((prev) => ({
      ...prev,
      materials: prev.materials.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const handleDeleteRow = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      materials: prev.materials.filter((r) => r.id !== id),
    }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Professional smeta generatori
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Avtomatik hisob-kitob, saqlash va chop etish / PDF hujjat tayyorlash.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleNewEstimate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
          >
            <Plus className="w-4 h-4" />
            Yangi
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Save className="w-4 h-4" />
            Saqlash
          </button>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D4A843]/20 hover:bg-[#D4A843]/30 text-[#8B6816] dark:text-[#E5C168] text-sm font-medium"
          >
            <Printer className="w-4 h-4" />
            PDF / Chop etish
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start no-print">
        {/* Saved Estimates List */}
        <aside className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 dark:border-[#1E2C47] text-xs font-semibold text-slate-500 dark:text-slate-400">
            Saqlangan smetalar ({db.estimates.length})
          </div>
          {db.estimates.length === 0 ? (
            <p className="p-4 text-xs text-slate-500 dark:text-slate-400">
              Hali saqlangan smeta yo‘q.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
              {db.estimates.map((est) => {
                const t = calcEstimateTotals(est);
                const active = selectedId === est.id;
                return (
                  <li key={est.id} className="relative group">
                    <button
                      type="button"
                      onClick={() => handleSelectEstimate(est)}
                      className={`w-full text-left px-4 py-3 pr-10 transition-colors ${
                        active
                          ? 'bg-blue-600/10 dark:bg-blue-500/15'
                          : 'hover:bg-slate-50 dark:hover:bg-[#131E33]/70'
                      }`}
                    >
                      <p className="text-xs font-mono text-blue-600 dark:text-blue-400">
                        {est.number}
                      </p>
                      <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-white truncate">
                        {est.projectName || est.customerName || 'Nomsiz smeta'}
                      </p>
                      <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUZS(t.total, true)}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(est)}
                      className="p-1.5 absolute right-2 top-3 text-slate-400 hover:text-red-500"
                      aria-label="Smetani o‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </aside>

        {/* Builder Workspace */}
        <section className="xl:col-span-9 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Smeta raqami
              </label>
              <input
                type="text"
                value={draft.number}
                onChange={(e) => setDraft((d) => ({ ...d, number: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft((d) => ({ ...d, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Mijozni tanlash (ixtiyoriy)
              </label>
              <select
                value={draft.customerId}
                onChange={(e) => {
                  const found = db.customers.find((c) => c.id === e.target.value);
                  setDraft((d) => ({
                    ...d,
                    customerId: e.target.value,
                    customerName: found ? found.fullName : d.customerName,
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="">Ro‘yxatdan tanlang...</option>
                {db.customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.fullName}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Mijoz ismi
              </label>
              <input
                type="text"
                value={draft.customerName}
                onChange={(e) => setDraft((d) => ({ ...d, customerName: e.target.value }))}
                placeholder="F.I.Sh."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Loyiha nomi
              </label>
              <input
                type="text"
                value={draft.projectName}
                onChange={(e) => setDraft((d) => ({ ...d, projectName: e.target.value }))}
                placeholder="Masalan: 3 xonali kvartira ta’miri"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Loyihaga bog‘lash (ixtiyoriy)
              </label>
              <select
                value={draft.projectId ?? ''}
                onChange={(e) => {
                  const found = db.projects.find((p) => p.id === e.target.value);
                  setDraft((d) => ({
                    ...d,
                    projectId: e.target.value,
                    projectName: found ? found.title : d.projectName,
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="">Bog‘lanmagan</option>
                {db.projects.map((p) => (
                  <option key={p.id} value={p.id}>{p.title}</option>
                ))}
              </select>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer pt-5">
              <input
                type="checkbox"
                checked={Boolean(draft.approvedForClient)}
                onChange={(e) => setDraft((d) => ({ ...d, approvedForClient: e.target.checked }))}
                className="rounded border-slate-300 accent-emerald-500"
              />
              <span>Mijoz portalida ko‘rsatish (tasdiqlangan smeta)</span>
            </label>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Ishlar tavsifi
            </label>
            <textarea
              rows={2}
              value={draft.workDescription}
              onChange={(e) => setDraft((d) => ({ ...d, workDescription: e.target.value }))}
              placeholder="Smetaga kiruvchi asosiy ta’mirlash va qurilish ishlari..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>

          {/* Materials Table */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                Materiallar ro‘yxati
              </h3>
              <button
                type="button"
                onClick={handleAddRow}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 text-xs font-medium"
              >
                <Plus className="w-3.5 h-3.5" />
                Qator qo‘shish
              </button>
            </div>

            <div className="overflow-x-auto border border-slate-200 dark:border-[#1E2C47] rounded-lg">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-3 min-w-[180px]">Material nomi</th>
                    <th className="py-2.5 px-2 w-24">Birlik</th>
                    <th className="py-2.5 px-2 w-24 text-right">Miqdor</th>
                    <th className="py-2.5 px-2 w-32 text-right">Narxi (UZS)</th>
                    <th className="py-2.5 px-3 w-36 text-right">Jami</th>
                    <th className="py-2.5 px-2 w-10"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                  {draft.materials.map((row) => (
                    <tr key={row.id}>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.name}
                          onChange={(e) => handleUpdateRow(row.id, { name: e.target.value })}
                          placeholder="Material..."
                          className="w-full px-2.5 py-1.5 rounded border border-transparent hover:border-slate-300 dark:hover:border-[#1E2C47] focus:border-blue-500 bg-transparent text-sm focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="text"
                          value={row.unit}
                          onChange={(e) => handleUpdateRow(row.id, { unit: e.target.value })}
                          className="w-full px-2 py-1.5 rounded border border-transparent hover:border-slate-300 dark:hover:border-[#1E2C47] focus:border-blue-500 bg-transparent text-sm focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          step="0.1"
                          value={row.quantity}
                          onChange={(e) => handleUpdateRow(row.id, { quantity: Number(e.target.value) || 0 })}
                          className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-300 dark:hover:border-[#1E2C47] focus:border-blue-500 bg-transparent font-mono tabular-nums text-sm focus:outline-none"
                        />
                      </td>
                      <td className="p-2">
                        <input
                          type="number"
                          min="0"
                          step="1000"
                          value={row.unitPrice}
                          onChange={(e) => handleUpdateRow(row.id, { unitPrice: Number(e.target.value) || 0 })}
                          className="w-full px-2 py-1.5 text-right rounded border border-transparent hover:border-slate-300 dark:hover:border-[#1E2C47] focus:border-blue-500 bg-transparent font-mono tabular-nums text-sm focus:outline-none"
                        />
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {formatNumber(row.quantity * row.unitPrice, 0)}
                      </td>
                      <td className="p-2 text-center">
                        <button
                          type="button"
                          onClick={() => handleDeleteRow(row.id)}
                          className="p-1 text-slate-400 hover:text-red-500"
                          aria-label="Qatorni o‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Numeric Cost Controls + Totals */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
            <div className="lg:col-span-7 grid grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Mehnat haqi (UZS)
                </label>
                <input
                  type="number"
                  min="0"
                  value={draft.laborCost}
                  onChange={(e) => setDraft((d) => ({ ...d, laborCost: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Qo‘shimcha xarajatlar (UZS)
                </label>
                <input
                  type="number"
                  min="0"
                  value={draft.additionalExpenses}
                  onChange={(e) => setDraft((d) => ({ ...d, additionalExpenses: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Chegirma (UZS)
                </label>
                <input
                  type="number"
                  min="0"
                  value={draft.discount}
                  onChange={(e) => setDraft((d) => ({ ...d, discount: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  To‘langan summa (UZS)
                </label>
                <input
                  type="number"
                  min="0"
                  value={draft.paidAmount}
                  onChange={(e) => setDraft((d) => ({ ...d, paidAmount: Number(e.target.value) || 0 }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                />
              </div>
              <div className="col-span-2">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Izoh / shartlar
                </label>
                <input
                  type="text"
                  value={draft.notes}
                  onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
                />
              </div>
            </div>

            <div className="lg:col-span-5 p-5 rounded-xl bg-slate-50 dark:bg-[#0B1221] border border-slate-200 dark:border-[#1E2C47] space-y-2.5">
              <SummaryRow label="Materiallar jami" value={formatUZS(totals.materialsTotal)} />
              <SummaryRow label="Mehnat haqi" value={formatUZS(draft.laborCost)} />
              <SummaryRow label="Qo‘shimcha xarajatlar" value={formatUZS(draft.additionalExpenses)} />
              <SummaryRow label="Chegirma" value={`-${formatUZS(draft.discount)}`} muted />
              <div className="pt-3 mt-2 border-t border-slate-200 dark:border-[#1E2C47] flex items-baseline justify-between gap-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">Umumiy summa</span>
                <span className="text-xl font-mono font-semibold tabular-nums text-[#B58927] dark:text-[#D4A843]">
                  {formatUZS(totals.total)}
                </span>
              </div>
              <SummaryRow label="To‘langan" value={formatUZS(draft.paidAmount)} green />
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <span className="font-medium text-slate-700 dark:text-slate-300">Qolgan qoldiq</span>
                <span className="font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                  {formatUZS(totals.remaining)}
                </span>
              </div>
            </div>
          </div>
        </section>
      </div>

      {/* Printable A4 Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 overflow-y-auto p-4 sm:p-8 flex justify-center print-only-sheet">
          <div className="w-full max-w-[210mm] bg-white text-slate-900 rounded-xl shadow-2xl overflow-hidden print-only-sheet">
            {/* Non-printable action bar */}
            <div className="no-print px-6 py-3 bg-slate-900 text-white flex items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-sm font-medium">
                <FileText className="w-4 h-4 text-[#D4A843]" />
                Smeta hujjati ko‘rinishi (A4)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-xs font-medium"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Chop etish / PDF saqlash
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-1.5 rounded-lg hover:bg-slate-800"
                  aria-label="Yopish"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Branded White-Paper Invoice/SMETA */}
            <div className="p-8 sm:p-10 space-y-6">
              <div className="flex items-start justify-between gap-6 border-b border-slate-200 pb-6">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    {db.settings.companyName}
                  </h2>
                  <p className="mt-1 text-xs text-slate-600">{db.settings.tagline}</p>
                  <p className="mt-2 text-xs text-slate-500">{db.settings.companyAddress}</p>
                  <p className="text-xs text-slate-500 font-mono">
                    Tel: {db.settings.companyPhone} {db.settings.companyTin ? `· STIR: ${db.settings.companyTin}` : ''}
                  </p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-xs uppercase tracking-wider text-slate-500">SMETA</p>
                  <p className="mt-1 text-lg font-mono font-semibold text-slate-900">{draft.number}</p>
                  <p className="mt-1 text-xs font-mono text-slate-600">
                    Sana: {formatUzDate(draft.date, db.settings.dateFormat)}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-6 text-sm">
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Buyurtmachi</p>
                  <p className="font-semibold text-slate-900">{draft.customerName || '—'}</p>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500 mb-1">Obyekt / loyiha</p>
                  <p className="font-semibold text-slate-900">{draft.projectName || '—'}</p>
                </div>
              </div>

              {draft.workDescription && (
                <div className="text-sm text-slate-700 leading-relaxed">
                  <p className="text-xs font-medium text-slate-500 mb-1">Ishlar tavsifi</p>
                  <p>{draft.workDescription}</p>
                </div>
              )}

              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-y border-slate-300 text-left text-xs font-semibold text-slate-600">
                    <th className="py-2 pr-2">#</th>
                    <th className="py-2 px-2">Material / mahsulot</th>
                    <th className="py-2 px-2 text-right">Miqdor</th>
                    <th className="py-2 px-2 text-right">Narxi (UZS)</th>
                    <th className="py-2 pl-2 text-right">Summa (UZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {draft.materials.filter((m) => m.name.trim()).map((m, idx) => (
                    <tr key={m.id}>
                      <td className="py-2 pr-2 font-mono text-xs text-slate-500">{idx + 1}</td>
                      <td className="py-2 px-2 text-slate-900">{m.name}</td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {m.quantity} {m.unit}
                      </td>
                      <td className="py-2 px-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumber(m.unitPrice, 0)}
                      </td>
                      <td className="py-2 pl-2 text-right font-mono tabular-nums whitespace-nowrap">
                        {formatNumber(m.quantity * m.unitPrice, 0)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="flex justify-end">
                <div className="w-full max-w-xs space-y-1.5 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Materiallar</span>
                    <span className="font-mono tabular-nums">{formatUZS(totals.materialsTotal)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Mehnat haqi</span>
                    <span className="font-mono tabular-nums">{formatUZS(draft.laborCost)}</span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>Qo‘shimcha xarajat</span>
                    <span className="font-mono tabular-nums">{formatUZS(draft.additionalExpenses)}</span>
                  </div>
                  {draft.discount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Chegirma</span>
                      <span className="font-mono tabular-nums">-{formatUZS(draft.discount)}</span>
                    </div>
                  )}
                  <div className="pt-2 border-t border-slate-900 flex justify-between font-bold text-slate-900 text-base">
                    <span>Jami</span>
                    <span className="font-mono tabular-nums">{formatUZS(totals.total)}</span>
                  </div>
                  <div className="flex justify-between text-emerald-700">
                    <span>To‘langan</span>
                    <span className="font-mono tabular-nums">{formatUZS(draft.paidAmount)}</span>
                  </div>
                  <div className="flex justify-between font-semibold text-slate-900">
                    <span>Qoldiq</span>
                    <span className="font-mono tabular-nums">{formatUZS(totals.remaining)}</span>
                  </div>
                </div>
              </div>

              {draft.notes && (
                <p className="text-xs text-slate-500 border-t border-slate-200 pt-4 leading-relaxed">
                  Izoh: {draft.notes}
                </p>
              )}

              <div className="pt-8 grid grid-cols-2 gap-12 text-xs text-slate-600">
                <div>
                  <p className="mb-8 font-medium">Ijrochi ({db.settings.masterName})</p>
                  <div className="border-b border-slate-400" />
                </div>
                <div>
                  <p className="mb-8 font-medium">Buyurtmachi ({draft.customerName || '______________'})</p>
                  <div className="border-b border-slate-400" />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Smetani o‘chirish"
        description={`"${deleteTarget?.number ?? ''}" smetasini o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          if (deleteTarget) {
            deleteEstimate(deleteTarget.id);
            if (selectedId === deleteTarget.id) handleNewEstimate();
          }
        }}
      />
    </div>
  );
}

function SummaryRow({
  label,
  value,
  muted,
  green,
}: {
  label: string;
  value: string;
  muted?: boolean;
  green?: boolean;
}) {
  return (
    <div className="flex items-center justify-between gap-2 text-xs">
      <span className="text-slate-500 dark:text-slate-400">{label}</span>
      <span
        className={`font-mono tabular-nums ${
          green
            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
            : muted
              ? 'text-slate-500 dark:text-slate-400'
              : 'text-slate-800 dark:text-slate-200'
        }`}
      >
        {value}
      </span>
    </div>
  );
}
