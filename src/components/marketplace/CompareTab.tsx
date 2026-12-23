import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Plus,
  Scale,
  ShoppingCart,
  Trash2,
  Truck,
} from 'lucide-react';
import type { MarketplaceProduct } from '../../types';
import { MARKET_CATEGORY_MAP } from '../../data/marketplaceData';
import { formatNumber, formatUZS, formatUzDate } from '../../utils/format';
import { daysSincePriceUpdate, isPriceOutdated } from '../../utils/smartEstimatorEngine';

interface CompareTabProps {
  products: MarketplaceProduct[];
  compareIds: string[];
  onToggleCompare: (id: string) => void;
  onClearCompare: () => void;
  onAddToShoppingList: (product: MarketplaceProduct, quantity: number) => void;
  dateFormat: 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
}

export function CompareTab({
  products,
  compareIds,
  onToggleCompare,
  onClearCompare,
  onAddToShoppingList,
  dateFormat,
}: CompareTabProps) {
  const [orderQty, setOrderQty] = useState<number>(10);

  const selected = useMemo(
    () =>
      compareIds
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is MarketplaceProduct => Boolean(p)),
    [compareIds, products]
  );

  // Detect spec / unit mismatch to avoid comparing dissimilar items as identical
  const specCheck = useMemo(() => {
    if (selected.length < 2) return { isSafeComparable: true, groups: [] as string[], units: [] as string[] };
    const groups = Array.from(new Set(selected.map((p) => p.specGroup || p.category)));
    const units = Array.from(new Set(selected.map((p) => p.unit.toLowerCase().trim())));
    return {
      isSafeComparable: groups.length === 1 && units.length === 1,
      groups,
      units,
    };
  }, [selected]);

  // Cheapest verified (and fresh) offer — only computed when items share identical specGroup & unit
  const cheapestVerifiedId = useMemo(() => {
    if (selected.length < 2 || !specCheck.isSafeComparable) return null;
    const verifiedFresh = selected.filter(
      (p) => p.verificationStatus === 'verified' && !isPriceOutdated(p.updatedAt, 30) && p.availability !== 'Tugagan'
    );
    const pool = verifiedFresh.length > 0 ? verifiedFresh : selected.filter((p) => p.verificationStatus === 'verified');
    if (pool.length === 0) return null;
    const qty = Math.max(1, orderQty);
    return pool
      .slice()
      .sort((a, b) => a.price * qty + a.deliveryCost - (b.price * qty + b.deliveryCost))[0].id;
  }, [selected, specCheck.isSafeComparable, orderQty]);

  const suggestedMatches = useMemo(() => {
    if (selected.length >= 4) return [];
    if (selected.length === 0) {
      // Offer first pair with same specGroup for one-click comparison
      const countMap = new Map<string, MarketplaceProduct[]>();
      for (const p of products) {
        const list = countMap.get(p.specGroup) ?? [];
        list.push(p);
        countMap.set(p.specGroup, list);
      }
      const pairGroup = Array.from(countMap.values()).find((g) => g.length >= 2);
      return pairGroup ? pairGroup.slice(0, 4) : products.slice(0, 4);
    }
    const anchor = selected[0];
    const selectedSet = new Set(compareIds);
    return products
      .filter((p) => !selectedSet.has(p.id) && (p.specGroup === anchor.specGroup || p.category === anchor.category))
      .slice(0, 4);
  }, [products, selected, compareIds]);

  const safeQty = Math.max(1, orderQty);

  return (
    <div className="space-y-5">
      {/* Header & controls */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Scale className="w-4 h-4 text-cyan-500" />
            Narx va texnik xususiyatlarni taqqoslash ({selected.length}/4)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Yetkazib berish narxi bilan yakuniy buyurtma summasini va tasdiqlangan eng arzon taklifni solishtiring.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
            <span>Buyurtma miqdori:</span>
            <input
              type="number"
              min={1}
              max={10000}
              value={orderQty}
              onChange={(e) => setOrderQty(Math.max(1, Number(e.target.value) || 1))}
              className="w-20 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-right font-mono tabular-nums text-sm"
            />
          </label>
          {selected.length > 0 && (
            <button
              type="button"
              onClick={onClearCompare}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300 hover:text-red-500 hover:border-red-500/40 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Tozalash
            </button>
          )}
        </div>
      </div>

      {/* Spec mismatch warning */}
      {selected.length >= 2 && !specCheck.isSafeComparable && (
        <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-4 flex items-start gap-3 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <p className="font-semibold">
              Diqqat: turli texnik xususiyat yoki o‘lchov birliklari tanlangan!
            </p>
            <p>
              Tanlangan mahsulotlar bir xil spetsifikatsiya guruhiga mansub emas ({specCheck.groups.length} guruh, birliklar: {specCheck.units.join(', ')}). Ularni narx bo‘yicha to‘g‘ridan-to‘g‘ri teng deb solishtirish noto‘g‘ri xulosa berishi mumkin, shu sababli “eng arzon” belgisi o‘chirilgan.
            </p>
          </div>
        </div>
      )}

      {/* Comparison table */}
      {selected.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-8 text-center space-y-3">
          <Scale className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Taqqoslash uchun mahsulotlar tanlanmagan
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            “Katalog va qidiruv” bo‘limidan 2–4 ta mahsulotda “Taqqoslash” tugmasini bosing yoki quyidagi o‘xshash takliflardan birini qo‘shing.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm border-collapse min-w-[680px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221]">
                  <th className="p-4 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 w-44 align-top">
                    Ko‘rsatkich
                  </th>
                  {selected.map((p) => {
                    const isWinner = cheapestVerifiedId === p.id;
                    return (
                      <th
                        key={p.id}
                        className={`p-4 text-left align-top border-l border-slate-200 dark:border-[#1E2C47] ${
                          isWinner ? 'bg-emerald-500/8' : ''
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            {isWinner && (
                              <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 mb-1">
                                <Award className="w-3.5 h-3.5" />
                                Eng arzon tasdiqlangan
                              </span>
                            )}
                            <p className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                              {p.name}
                            </p>
                            <p className="text-xs font-normal text-slate-500 dark:text-slate-400 mt-0.5">
                              {MARKET_CATEGORY_MAP[p.category]?.label}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => onToggleCompare(p.id)}
                            className="text-slate-400 hover:text-red-500 text-xs shrink-0"
                            aria-label={`${p.name} ni olib tashlash`}
                          >
                            Olib tashlash
                          </button>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Brend / Ishlab chiqaruvchi</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 text-slate-800 dark:text-slate-200">
                      <span className="font-medium">{p.brand}</span>
                      <span className="block text-xs text-slate-500 dark:text-slate-400">{p.manufacturer}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Texnik xususiyat</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 text-xs text-slate-700 dark:text-slate-300">
                      {p.specification}
                      <span className="block mt-1 text-[11px] font-mono text-slate-400">Guruh: {p.specGroup}</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Qadoq hajmi</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 font-mono tabular-nums text-xs text-slate-800 dark:text-slate-200">
                      {p.packageUnitLabel} ({formatNumber(p.packageSize, 2)} · birlik: {p.unit})
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">1 qadoq / birlik narxi</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 font-mono tabular-nums font-semibold text-slate-900 dark:text-white">
                      {formatUZS(p.price)}
                      {p.packageSize > 0 && p.packageSize !== 1 && (
                        <span className="block text-[11px] font-normal text-slate-500 dark:text-slate-400">
                          ≈ {formatUZS(p.price / p.packageSize)} / qadoq ichidagi birlik
                        </span>
                      )}
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                    Yetkazib berish (taxminiy)
                  </td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 font-mono tabular-nums text-slate-700 dark:text-slate-300">
                      <span className="inline-flex items-center gap-1">
                        <Truck className="w-3.5 h-3.5 text-cyan-500" />
                        {formatUZS(p.deliveryCost)}
                      </span>
                      <span className="block text-[11px] font-sans text-slate-500 dark:text-slate-400 mt-0.5">
                        {p.deliveryNote}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr className="bg-slate-50/70 dark:bg-[#0B1221]/60">
                  <td className="p-3.5 text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Yakuniy summa ({safeQty} dona)
                  </td>
                  {selected.map((p) => {
                    const total = p.price * safeQty + p.deliveryCost;
                    const isWinner = cheapestVerifiedId === p.id;
                    return (
                      <td
                        key={p.id}
                        className={`p-3.5 border-l border-slate-200 dark:border-[#1E2C47] font-mono tabular-nums font-bold ${
                          isWinner
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-slate-900 dark:text-white'
                        }`}
                      >
                        {formatUZS(total)}
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Yetkazib beruvchi</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 text-xs text-slate-700 dark:text-slate-300">
                      {p.supplierName}
                      <span className="block mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Holat: {p.availability}
                      </span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Narx holati va sana</td>
                  {selected.map((p) => {
                    const outdated = isPriceOutdated(p.updatedAt, 30);
                    const days = daysSincePriceUpdate(p.updatedAt);
                    return (
                      <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70 text-xs space-y-1">
                        <div className="flex items-center gap-1.5">
                          {p.verificationStatus === 'verified' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-medium">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Tasdiqlangan
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-amber-600 dark:text-amber-400 font-medium">
                              <Clock className="w-3.5 h-3.5" />
                              Qo‘lda kiritilgan
                            </span>
                          )}
                        </div>
                        <p className={`font-mono tabular-nums ${outdated ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>
                          {formatUzDate(p.updatedAt, dateFormat)}
                          {days !== null ? ` (${days} kun oldin${outdated ? ' · Eskirgan' : ''})` : ''}
                        </p>
                      </td>
                    );
                  })}
                </tr>
                <tr>
                  <td className="p-3.5 text-xs font-medium text-slate-500 dark:text-slate-400">Xarid</td>
                  {selected.map((p) => (
                    <td key={p.id} className="p-3.5 border-l border-slate-100 dark:border-[#1E2C47]/70">
                      <button
                        type="button"
                        onClick={() => onAddToShoppingList(p, safeQty)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium transition-colors whitespace-nowrap"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        Ro‘yxatga qo‘shish
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Suggestions to add */}
      {suggestedMatches.length > 0 && (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            {selected.length === 0 ? 'Tezkor taqqoslash uchun o‘xshash takliflar' : 'Solishtirishga qo‘shish mumkin'}
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {suggestedMatches.map((p) => (
              <div
                key={p.id}
                className="rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] p-3 flex flex-col justify-between gap-2"
              >
                <div>
                  <p className="text-xs font-semibold text-slate-900 dark:text-white line-clamp-2">{p.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                    {p.brand} · {p.supplierName}
                  </p>
                </div>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="text-xs font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
                    {formatUZS(p.price)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onToggleCompare(p.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded border border-blue-500/40 text-blue-600 dark:text-cyan-300 text-[11px] font-medium hover:bg-blue-500/10"
                  >
                    <Plus className="w-3 h-3" />
                    Qo‘shish
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
