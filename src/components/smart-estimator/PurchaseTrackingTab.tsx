import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  PackagePlus,
  RefreshCw,
  Wallet,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../../context/StoreContext';
import type { ActualPurchaseRecord } from '../../types';
import { formatNumber, formatUZS, todayISO } from '../../utils/format';

interface PurchaseTrackingTabProps {
  projectId?: string;
  projectName: string;
  records: ActualPurchaseRecord[];
  onChangeRecords: (next: ActualPurchaseRecord[]) => void;
  onSyncFromPlanned: () => void;
}

export function PurchaseTrackingTab({
  projectId,
  projectName,
  records,
  onChangeRecords,
  onSyncFromPlanned,
}: PurchaseTrackingTabProps) {
  const { db, addTransaction, addMaterial, recordMovement, notify, currentRole } = useStore();
  const isAdmin = currentRole === 'admin';
  const isDark = db.settings.theme === 'dark';

  const [viewMode, setViewMode] = useState<'compare' | 'planned' | 'actual'>('compare');

  const summary = useMemo(() => {
    let plannedTotal = 0;
    let actualTotal = 0;
    let remainingValue = 0;
    let remainingItemsCount = 0;

    for (const r of records) {
      plannedTotal += Math.round(Math.max(0, r.plannedQuantity) * Math.max(0, r.plannedUnitPrice));
      actualTotal += Math.round(Math.max(0, r.purchasedQuantity) * Math.max(0, r.actualUnitPrice));
      const remQty = Math.max(0, r.purchasedQuantity - r.usedQuantity);
      if (remQty > 0) {
        remainingItemsCount += 1;
        remainingValue += Math.round(remQty * Math.max(0, r.actualUnitPrice));
      }
    }
    const variance = actualTotal - plannedTotal; // positive = over budget, negative = saved
    const variancePct = plannedTotal > 0 ? (variance / plannedTotal) * 100 : 0;

    return {
      plannedTotal,
      actualTotal,
      variance,
      variancePct,
      remainingValue,
      remainingItemsCount,
    };
  }, [records]);

  const chartData = useMemo(
    () => [
      {
        label: 'Umumiy byudjet',
        reja: Number((summary.plannedTotal / 1_000_000).toFixed(2)),
        amalda: Number((summary.actualTotal / 1_000_000).toFixed(2)),
      },
      {
        label: 'Qolgan zaxira',
        reja: 0,
        amalda: Number((summary.remainingValue / 1_000_000).toFixed(2)),
      },
    ],
    [summary]
  );

  const updateRecord = (id: string, patch: Partial<ActualPurchaseRecord>) => {
    onChangeRecords(records.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const handleSyncExpensesToFinance = () => {
    if (!isAdmin) {
      notify('Moliyaga yozish faqat Administrator uchun mavjud', 'warning');
      return;
    }
    const pending = records.filter(
      (r) => !r.syncedToFinance && r.purchasedQuantity > 0 && r.actualUnitPrice > 0
    );
    if (pending.length === 0) {
      notify('Yozilmagan yangi xaridlar topilmadi', 'info');
      return;
    }
    const totalPending = pending.reduce(
      (s, r) => s + Math.round(r.purchasedQuantity * r.actualUnitPrice),
      0
    );
    addTransaction({
      type: 'xarajat',
      category: 'Materiallar',
      amount: totalPending,
      date: todayISO(),
      projectId: projectId || undefined,
      description: `${projectName || 'Uy smetasi'} — amaldagi material xaridi (${pending.length} pozitsiya)`,
    });
    const syncedIds = new Set(pending.map((p) => p.id));
    onChangeRecords(
      records.map((r) => (syncedIds.has(r.id) ? { ...r, syncedToFinance: true } : r))
    );
  };

  const handleSyncRemainingToInventory = () => {
    const withRemaining = records.filter(
      (r) => !r.syncedToInventory && r.purchasedQuantity - r.usedQuantity > 0
    );
    if (withRemaining.length === 0) {
      notify('Omborga yuborish uchun qolgan materiallar yo‘q', 'info');
      return;
    }
    let count = 0;
    for (const r of withRemaining) {
      const remQty = Number((r.purchasedQuantity - r.usedQuantity).toFixed(2));
      if (remQty <= 0) continue;
      const existing = db.materials.find(
        (m) => m.name.toLowerCase() === r.materialName.toLowerCase()
      );
      const targetMat =
        existing ??
        addMaterial({
          name: r.materialName,
          category: 'Boshqa',
          unit: r.unit,
          stock: 0,
          minStock: 1,
          purchasePrice: r.actualUnitPrice,
          supplier: r.supplier || 'Uy smetasi qoldig‘i',
        });
      recordMovement(
        {
          materialId: targetMat.id,
          type: 'kirim',
          quantity: remQty,
          unitPrice: r.actualUnitPrice,
          date: r.purchaseDate || todayISO(),
          projectId: projectId || undefined,
          note: `${projectName || 'Uy smetasi'} — ortiqcha/qolgan material`,
        },
        false
      );
      count += 1;
    }
    const syncedIds = new Set(withRemaining.map((x) => x.id));
    onChangeRecords(
      records.map((r) => (syncedIds.has(r.id) ? { ...r, syncedToInventory: true } : r))
    );
    notify(`${count} ta qolgan material omborga kirim qilindi`);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Xaridgacha (Reja) va Xariddan keyin (Amalda)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Rejadagi xarajatni real xarid narxlari bilan solishtiring va ishlatilmagan qoldiq materiallarni omborga kiriting.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onSyncFromPlanned}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-medium text-cyan-700 dark:text-cyan-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Rejadan to‘ldirish
          </button>
          <button
            type="button"
            onClick={handleSyncRemainingToInventory}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-[#131E33]"
          >
            <PackagePlus className="w-3.5 h-3.5 text-cyan-500" />
            Qoldiqni omborga
          </button>
          {isAdmin && (
            <button
              type="button"
              onClick={handleSyncExpensesToFinance}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
            >
              <Wallet className="w-3.5 h-3.5" />
              Moliyaga yozish
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Reja bo‘yicha (Xaridgacha)</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-blue-600 dark:text-blue-400">
            {formatUZS(summary.plannedTotal, true)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Amalda sarflangan (Xarid)</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatUZS(summary.actualTotal, true)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Farq (Amalda − Reja)</p>
          <p
            className={`mt-1 text-xl font-bold font-mono tabular-nums ${
              summary.variance > 0
                ? 'text-red-500'
                : summary.variance < 0
                  ? 'text-emerald-500'
                  : 'text-slate-400'
            }`}
          >
            {summary.variance > 0 ? '+' : ''}
            {formatUZS(summary.variance, true)}
          </p>
          <p className="text-[10px] font-mono tabular-nums text-slate-500">
            {summary.variance > 0
              ? `Byudjetdan +${summary.variancePct.toFixed(1)}% oshgan`
              : summary.variance < 0
                ? `${Math.abs(summary.variancePct).toFixed(1)}% tejalgan`
                : 'Reja bilan teng'}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-[#D4A843]/40 bg-[#D4A843]/5 dark:bg-[#11192D]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Qolgan / ishlatilmagan zaxira</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#B58927] dark:text-[#D4A843]">
            {formatUZS(summary.remainingValue, true)}
          </p>
          <p className="text-[10px] text-slate-500">{summary.remainingItemsCount} ta pozitsiyada qoldiq</p>
        </div>
      </div>

      {/* View Mode Switch + Comparison Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col justify-between">
          <div>
            <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
              Ko‘rinish rejimi
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'compare', label: 'Taqqoslash' },
                  { id: 'planned', label: 'Reja' },
                  { id: 'actual', label: 'Amalda' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setViewMode(m.id)}
                  className={`py-2 rounded-lg text-xs font-medium border transition-colors ${
                    viewMode === m.id
                      ? 'border-blue-500 bg-blue-600/12 text-blue-700 dark:text-cyan-300'
                      : 'border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <p className="mt-4 text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Har bir material uchun sotib olingan va ishlatilgan miqdorni kiriting. <strong>Qoldiq = Sotib olingan − Ishlatilgan</strong>. Ortiqcha materiallarni bir tugma bilan omborga qaytarishingiz mumkin.
          </p>
        </div>

        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4">
          <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-2">
            Reja vs Amalda xarajatlar (mln so‘m)
          </div>
          <div className="h-[150px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E2C47' : '#E2E8F0'} />
                <XAxis dataKey="label" tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    `${Number(v).toFixed(2)} mln so‘m`,
                    name === 'reja' ? 'Reja' : 'Amalda',
                  ]}
                  contentStyle={{
                    backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                    borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="reja" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={44} />
                <Bar dataKey="amalda" fill="#D4A843" radius={[4, 4, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Detailed Comparison Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 font-medium">
              <tr>
                <th className="py-3 px-4 min-w-[180px]">Material</th>
                {viewMode !== 'actual' && (
                  <>
                    <th className="py-3 px-2 text-right">Reja miqdor</th>
                    <th className="py-3 px-2 text-right">Reja narx</th>
                    <th className="py-3 px-3 text-right">Reja jami</th>
                  </>
                )}
                {viewMode !== 'planned' && (
                  <>
                    <th className="py-3 px-2 text-right">Xarid miqd.</th>
                    <th className="py-3 px-2 text-right">Real narx</th>
                    <th className="py-3 px-2 text-right">Ishlatilgan</th>
                    <th className="py-3 px-2 text-right">Qoldiq</th>
                    <th className="py-3 px-2">Yetkazuvchi</th>
                    <th className="py-3 px-2">Sana</th>
                    <th className="py-3 px-3 text-right">Amalda jami</th>
                  </>
                )}
                {viewMode === 'compare' && (
                  <th className="py-3 px-4 text-right">Farq</th>
                )}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
              {records.map((r) => {
                const pTotal = Math.round(r.plannedQuantity * r.plannedUnitPrice);
                const aTotal = Math.round(r.purchasedQuantity * r.actualUnitPrice);
                const diff = aTotal - pTotal;
                const rem = Math.max(0, Number((r.purchasedQuantity - r.usedQuantity).toFixed(2)));
                return (
                  <tr key={r.id} className="hover:bg-slate-50/60 dark:hover:bg-[#131E33]/40">
                    <td className="py-2.5 px-4">
                      <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                        {r.materialName}
                        {r.syncedToFinance && (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" aria-label="Moliyaga yozilgan" />
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400">{r.unit}</div>
                    </td>

                    {viewMode !== 'actual' && (
                      <>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300">
                          {formatNumber(r.plannedQuantity, 1)}
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatUZS(r.plannedUnitPrice)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-blue-600 dark:text-blue-400 whitespace-nowrap">
                          {formatUZS(pTotal)}
                        </td>
                      </>
                    )}

                    {viewMode !== 'planned' && (
                      <>
                        <td className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={r.purchasedQuantity}
                            onChange={(e) =>
                              updateRecord(r.id, {
                                purchasedQuantity: Math.max(0, Number(e.target.value) || 0),
                                syncedToFinance: false,
                                syncedToInventory: false,
                              })
                            }
                            className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step={1000}
                            value={r.actualUnitPrice}
                            onChange={(e) =>
                              updateRecord(r.id, {
                                actualUnitPrice: Math.max(0, Number(e.target.value) || 0),
                                syncedToFinance: false,
                              })
                            }
                            className="w-24 px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-right">
                          <input
                            type="number"
                            min={0}
                            step="0.5"
                            value={r.usedQuantity}
                            onChange={(e) =>
                              updateRecord(r.id, {
                                usedQuantity: Math.max(0, Number(e.target.value) || 0),
                                syncedToInventory: false,
                              })
                            }
                            className="w-16 px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono tabular-nums"
                          />
                        </td>
                        <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-600 dark:text-amber-400 font-semibold whitespace-nowrap">
                          {rem > 0 ? `${rem} ${r.unit}` : '0'}
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="text"
                            value={r.supplier}
                            onChange={(e) => updateRecord(r.id, { supplier: e.target.value })}
                            placeholder="Do‘kon"
                            className="w-24 px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221]"
                          />
                        </td>
                        <td className="py-2.5 px-2">
                          <input
                            type="date"
                            value={r.purchaseDate}
                            onChange={(e) => updateRecord(r.id, { purchaseDate: e.target.value })}
                            className="px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] font-mono"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatUZS(aTotal)}
                        </td>
                      </>
                    )}

                    {viewMode === 'compare' && (
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          diff > 0
                            ? 'text-red-500'
                            : diff < 0
                              ? 'text-emerald-500'
                              : 'text-slate-400'
                        }`}
                      >
                        {diff > 0 ? '+' : ''}
                        {formatUZS(diff, true)}
                      </td>
                    )}
                  </tr>
                );
              })}
              {records.length === 0 && (
                <tr>
                  <td colSpan={12} className="py-10 text-center text-sm text-slate-500">
                    Hozircha xarid ro‘yxati shakllantirilmagan. <strong>“Rejadan to‘ldirish”</strong> tugmasini bosing.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
