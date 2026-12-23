import React, { useMemo, useState } from 'react';
import {
  Plus,
  RefreshCw,
  RotateCcw,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  InteractiveEstimateRow,
  SmartEstimatorCategory,
} from '../../types';
import {
  SMART_CATEGORY_LABELS,
  SMART_CATEGORY_ORDER,
} from '../../data/smartEstimatorCatalog';
import type { ComputedHouseReport } from '../../utils/smartEstimatorEngine';
import { formatNumber, formatUZS, generateId } from '../../utils/format';

interface InteractiveEstimateTabProps {
  report: ComputedHouseReport;
  rows: InteractiveEstimateRow[];
  onChangeRows: (rows: InteractiveEstimateRow[]) => void;
  onSyncFromEngine: () => void;
}

export function InteractiveEstimateTab({
  report,
  rows,
  onChangeRows,
  onSyncFromEngine,
}: InteractiveEstimateTabProps) {
  const [newName, setNewName] = useState('');
  const [newCategory, setNewCategory] = useState<SmartEstimatorCategory>('basic');
  const [newQty, setNewQty] = useState('1');
  const [newUnit, setNewUnit] = useState('dona');
  const [newPrice, setNewPrice] = useState('');
  const [newDiscount, setNewDiscount] = useState('0');
  const [showExcluded, setShowExcluded] = useState(false);

  const rowTotal = (r: InteractiveEstimateRow) => {
    const gross = Math.max(0, r.quantity) * Math.max(0, r.unitPrice);
    const disc = Math.min(100, Math.max(0, r.discountPercent)) / 100;
    return Math.round(gross * (1 - disc));
  };

  const rowDiscountAmt = (r: InteractiveEstimateRow) => {
    const gross = Math.max(0, r.quantity) * Math.max(0, r.unitPrice);
    return Math.max(0, Math.round(gross) - rowTotal(r));
  };

  const stats = useMemo(() => {
    const active = rows.filter((r) => !r.excluded);
    const gross = active.reduce(
      (s, r) => s + Math.round(Math.max(0, r.quantity) * Math.max(0, r.unitPrice)),
      0
    );
    const net = active.reduce((s, r) => s + rowTotal(r), 0);
    const discount = Math.max(0, gross - net);
    const diffFromEngine = net - report.summary.totalMaterialCost;
    return {
      activeCount: active.length,
      excludedCount: rows.length - active.length,
      gross,
      discount,
      net,
      diffFromEngine,
    };
  }, [rows, report.summary.totalMaterialCost]);

  const updateRow = (id: string, patch: Partial<InteractiveEstimateRow>) => {
    onChangeRows(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  const removeOrExcludeRow = (row: InteractiveEstimateRow) => {
    if (row.isCustom) {
      onChangeRows(rows.filter((r) => r.id !== row.id));
    } else {
      updateRow(row.id, { excluded: true });
    }
  };

  const handleAddRow = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    const qty = Math.max(0, Number(newQty) || 0);
    const price = Math.max(0, Number(newPrice) || 0);
    const disc = Math.min(100, Math.max(0, Number(newDiscount) || 0));
    if (!name || qty <= 0) return;

    const added: InteractiveEstimateRow = {
      id: generateId('irow'),
      name,
      category: newCategory,
      quantity: qty,
      unit: newUnit.trim() || 'dona',
      unitPrice: Math.round(price),
      discountPercent: disc,
      isCustom: true,
    };
    onChangeRows([...rows, added]);
    setNewName('');
    setNewQty('1');
    setNewPrice('');
    setNewDiscount('0');
  };

  const visibleRows = showExcluded ? rows : rows.filter((r) => !r.excluded);

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Interaktiv smeta jadvali (Material | Miqdor | Birlik | Narx | Jami)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Miqdor, birlik, narx va chegirmalarni bevosita jadvalda tahrirlang — barcha summalar darhol qayta hisoblanadi.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {stats.excludedCount > 0 && (
            <button
              type="button"
              onClick={() => setShowExcluded((v) => !v)}
              className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              {showExcluded ? 'Olib tashlanganlarni yashirish' : `Olib tashlanganlar (${stats.excludedCount})`}
            </button>
          )}
          <button
            type="button"
            onClick={onSyncFromEngine}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs font-medium text-cyan-700 dark:text-cyan-300"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Avto hisobdan yangilash
          </button>
        </div>
      </div>

      {/* Live Totals Bar */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Faol qatorlar</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.activeCount} ta
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Chegirmagacha summa</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-700 dark:text-slate-200">
            {formatUZS(stats.gross, true)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Jami chegirma</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            -{formatUZS(stats.discount, true)}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-[#D4A843]/40 bg-[#D4A843]/5 dark:bg-[#11192D]">
          <p className="text-[11px] text-slate-500 dark:text-slate-400">Yakuniy jadval summasi</p>
          <p className="mt-1 text-xl font-bold font-mono tabular-nums text-[#B58927] dark:text-[#D4A843]">
            {formatUZS(stats.net, true)}
          </p>
          {stats.diffFromEngine !== 0 && (
            <p className="text-[10px] font-mono tabular-nums text-slate-500">
              Avto hisobga farq: {stats.diffFromEngine > 0 ? '+' : ''}
              {formatUZS(stats.diffFromEngine, true)}
            </p>
          )}
        </div>
      </div>

      {/* Add Custom Row Form */}
      <form
        onSubmit={handleAddRow}
        className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4"
      >
        <div className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-3">
          Yangi qator qo‘shish
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-2.5">
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Material nomi"
            className="col-span-2 sm:col-span-2 lg:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
          />
          <select
            value={newCategory}
            onChange={(e) => setNewCategory(e.target.value as SmartEstimatorCategory)}
            className="col-span-2 sm:col-span-2 lg:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
          >
            {SMART_CATEGORY_ORDER.map((c) => (
              <option key={c} value={c}>
                {SMART_CATEGORY_LABELS[c]}
              </option>
            ))}
          </select>
          <input
            type="number"
            min={0.1}
            step="0.1"
            required
            value={newQty}
            onChange={(e) => setNewQty(e.target.value)}
            placeholder="Miqdor"
            className="col-span-1 lg:col-span-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
          />
          <input
            type="text"
            value={newUnit}
            onChange={(e) => setNewUnit(e.target.value)}
            placeholder="Birlik"
            className="col-span-1 lg:col-span-1 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
          />
          <input
            type="number"
            min={0}
            step={1000}
            required
            value={newPrice}
            onChange={(e) => setNewPrice(e.target.value)}
            placeholder="Narxi (UZS)"
            className="col-span-1 lg:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
          />
          <input
            type="number"
            min={0}
            max={100}
            value={newDiscount}
            onChange={(e) => setNewDiscount(e.target.value)}
            placeholder="Cheg. %"
            className="col-span-1 lg:col-span-1 px-2 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
          />
          <button
            type="submit"
            className="col-span-2 sm:col-span-4 lg:col-span-2 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Plus className="w-4 h-4" />
            Qator qo‘shish
          </button>
        </div>
      </form>

      {/* Editable Table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] text-xs font-medium text-slate-500">
              <tr>
                <th className="py-3 px-4 min-w-[200px]">Material</th>
                <th className="py-3 px-2 text-right">Miqdor</th>
                <th className="py-3 px-2">Birlik</th>
                <th className="py-3 px-2 text-right">Birlik narxi (UZS)</th>
                <th className="py-3 px-2 text-right">Chegirma %</th>
                <th className="py-3 px-4 text-right">Jami (UZS)</th>
                <th className="py-3 px-3 text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
              {visibleRows.map((row) => {
                const total = rowTotal(row);
                const discAmt = rowDiscountAmt(row);
                return (
                  <tr
                    key={row.id}
                    className={
                      row.excluded
                        ? 'opacity-45 line-through bg-slate-50/40 dark:bg-[#0B1221]/40'
                        : 'hover:bg-slate-50/60 dark:hover:bg-[#131E33]/40'
                    }
                  >
                    <td className="py-2.5 px-4">
                      <input
                        type="text"
                        value={row.name}
                        disabled={row.excluded}
                        onChange={(e) => updateRow(row.id, { name: e.target.value })}
                        className="w-full px-2 py-1 rounded border border-transparent hover:border-slate-300 dark:hover:border-[#1E2C47] focus:border-blue-500 bg-transparent text-xs sm:text-sm font-medium text-slate-900 dark:text-slate-100"
                      />
                      <div className="px-2 text-[10px] text-slate-400">
                        {SMART_CATEGORY_LABELS[row.category]}
                        {row.isCustom ? ' · maxsus' : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <input
                        type="number"
                        min={0}
                        step="0.5"
                        disabled={row.excluded}
                        value={row.quantity}
                        onChange={(e) =>
                          updateRow(row.id, {
                            quantity: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2">
                      <input
                        type="text"
                        disabled={row.excluded}
                        value={row.unit}
                        onChange={(e) => updateRow(row.id, { unit: e.target.value })}
                        className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <input
                        type="number"
                        min={0}
                        step={1000}
                        disabled={row.excluded}
                        value={row.unitPrice}
                        onChange={(e) =>
                          updateRow(row.id, {
                            unitPrice: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-2 text-right">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        disabled={row.excluded}
                        value={row.discountPercent}
                        onChange={(e) =>
                          updateRow(row.id, {
                            discountPercent: Math.min(100, Math.max(0, Number(e.target.value) || 0)),
                          })
                        }
                        className="w-16 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                      />
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                      {formatUZS(total)}
                      {discAmt > 0 && (
                        <div className="text-[10px] font-normal text-emerald-500">
                          -{formatUZS(discAmt, true)}
                        </div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap">
                      {row.excluded ? (
                        <button
                          type="button"
                          onClick={() => updateRow(row.id, { excluded: false })}
                          className="p-1.5 rounded text-cyan-500 hover:bg-cyan-500/10"
                          title="Qaytarish"
                          aria-label="Qatorni qaytarish"
                        >
                          <Undo2 className="w-4 h-4" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => removeOrExcludeRow(row)}
                          className="p-1.5 rounded text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                          title="Olib tashlash"
                          aria-label="Qatorni olib tashlash"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
              {visibleRows.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                    Jadval bo‘sh.{' '}
                    <button
                      type="button"
                      onClick={onSyncFromEngine}
                      className="text-cyan-500 hover:underline inline-flex items-center gap-1"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      Avto hisobdan yuklash
                    </button>
                  </td>
                </tr>
              )}
            </tbody>
            {stats.activeCount > 0 && (
              <tfoot className="bg-slate-50/80 dark:bg-[#0B1221] border-t border-slate-200 dark:border-[#1E2C47] text-xs">
                <tr>
                  <td colSpan={5} className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-200">
                    Jami ({formatNumber(stats.activeCount, 0)} ta faol pozitsiya):
                  </td>
                  <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#B58927] dark:text-[#D4A843] whitespace-nowrap">
                    {formatUZS(stats.net)}
                  </td>
                  <td />
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
}
