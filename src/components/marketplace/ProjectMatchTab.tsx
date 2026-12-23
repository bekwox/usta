import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Home,
  PackageCheck,
  ShoppingCart,
} from 'lucide-react';
import type {
  CatalogProduct,
  MarketplaceProduct,
  Project,
  SmartHouseEstimate,
} from '../../types';
import {
  MARKET_CATEGORY_MAP,
  smartSearchMarketplaceProducts,
} from '../../data/marketplaceData';
import { calculateSmartHouseReport } from '../../utils/smartEstimatorEngine';
import { formatNumber, formatUZS } from '../../utils/format';

interface ProjectMatchTabProps {
  smartEstimates: SmartHouseEstimate[];
  catalogProducts: CatalogProduct[];
  marketplaceProducts: MarketplaceProduct[];
  projects: Project[];
  onAddMatchedItem: (params: {
    projectId: string;
    product: MarketplaceProduct;
    materialName: string;
    plannedQuantity: number;
    note: string;
  }) => void;
  onGoToSmartEstimator: () => void;
}

interface MatchedRow {
  materialId: string;
  materialName: string;
  estimateUnit: string;
  netQty: number;
  wastePercent: number;
  totalQty: number;
  estimatePrice: number;
  candidates: MarketplaceProduct[];
}

function normUnit(u: string): string {
  return u.toLowerCase().replace(/[‘’'`´ʻʼ\s]/g, '');
}

function computePackageSuggestion(
  totalQty: number,
  estimateUnit: string,
  product: MarketplaceProduct
): { packages: number; basisNote: string; exactMatch: boolean } {
  const eu = normUnit(estimateUnit);
  const pu = normUnit(product.unit);

  if (eu === pu) {
    return {
      packages: Math.max(1, Math.ceil(totalQty)),
      basisNote: `Birliklar mos (${product.unit}).`,
      exactMatch: true,
    };
  }

  // Known safe package conversions when product packageSize expresses area/length/weight
  if (eu === 'kg' && pu === 'qop' && product.packageSize > 0) {
    return {
      packages: Math.max(1, Math.ceil(totalQty / product.packageSize)),
      basisNote: `${formatNumber(totalQty, 1)} kg ÷ ${product.packageSize} kg/qop`,
      exactMatch: true,
    };
  }
  if ((eu === 'l' || eu === 'litr') && pu === 'chelak' && product.packageSize > 0) {
    return {
      packages: Math.max(1, Math.ceil(totalQty / product.packageSize)),
      basisNote: `${formatNumber(totalQty, 1)} l ÷ ${product.packageSize} l/chelak`,
      exactMatch: true,
    };
  }
  if ((eu === 'm2' || eu === 'm²') && (pu === 'list' || pu === 'qadoq' || pu === 'rulon') && product.packageSize > 0) {
    return {
      packages: Math.max(1, Math.ceil(totalQty / product.packageSize)),
      basisNote: `${formatNumber(totalQty, 1)} m² ÷ ${product.packageSize} m²/${product.unit}`,
      exactMatch: true,
    };
  }

  return {
    packages: Math.max(1, Math.ceil(totalQty)),
    basisNote: `Diqqat: smeta (${estimateUnit}) va bozor (${product.unit}) birliklari farqli — miqdorni qo‘lda tekshiring.`,
    exactMatch: false,
  };
}

export function ProjectMatchTab({
  smartEstimates,
  catalogProducts,
  marketplaceProducts,
  projects,
  onAddMatchedItem,
  onGoToSmartEstimator,
}: ProjectMatchTabProps) {
  const [selectedEstId, setSelectedEstId] = useState<string>(smartEstimates[0]?.id ?? '');
  const [pickedProductMap, setPickedProductMap] = useState<Record<string, string>>({});
  const [addedIds, setAddedIds] = useState<Set<string>>(new Set());

  const activeEstimate = useMemo(
    () => smartEstimates.find((e) => e.id === selectedEstId) ?? smartEstimates[0] ?? null,
    [smartEstimates, selectedEstId]
  );

  const report = useMemo(() => {
    if (!activeEstimate) return null;
    return calculateSmartHouseReport(activeEstimate, catalogProducts);
  }, [activeEstimate, catalogProducts]);

  const rows: MatchedRow[] = useMemo(() => {
    if (!report) return [];
    return report.materials.map((m) => {
      // Search using first 2 meaningful words + brand
      const q = m.name.split(/\s+/).slice(0, 3).join(' ');
      let candidates = smartSearchMarketplaceProducts(marketplaceProducts, q).slice(0, 6);
      if (candidates.length === 0) {
        candidates = smartSearchMarketplaceProducts(marketplaceProducts, m.brand).slice(0, 4);
      }
      return {
        materialId: m.id,
        materialName: m.name,
        estimateUnit: m.unit,
        netQty: m.netQuantity,
        wastePercent: m.wastePercent,
        totalQty: m.totalQuantity,
        estimatePrice: m.unitPrice,
        candidates,
      };
    });
  }, [report, marketplaceProducts]);

  const targetProjectId = useMemo(() => {
    if (!activeEstimate) return '';
    return activeEstimate.linkedProjectId || projects[0]?.id || '';
  }, [activeEstimate, projects]);

  const totalMatchedEstimate = useMemo(() => {
    let base = 0;
    let delivery = 0;
    let count = 0;
    for (const r of rows) {
      const pickedId = pickedProductMap[r.materialId] ?? r.candidates[0]?.id;
      const prod = r.candidates.find((c) => c.id === pickedId);
      if (!prod) continue;
      const calc = computePackageSuggestion(r.totalQty, r.estimateUnit, prod);
      base += calc.packages * prod.price;
      delivery += prod.deliveryCost;
      count += 1;
    }
    return { base, delivery, count };
  }, [rows, pickedProductMap]);

  if (smartEstimates.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-10 text-center space-y-4">
        <div className="w-12 h-12 rounded-xl bg-[#D4A843]/15 border border-[#D4A843]/30 flex items-center justify-center mx-auto">
          <Home className="w-6 h-6 text-[#D4A843]" />
        </div>
        <div className="space-y-1 max-w-md mx-auto">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Hali saqlangan Uy Smetasi yo‘q
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Loyihangizdagi materiallarni bozor katalogi bilan avtomatik moslash uchun avval “Uy Smetasi PRO” bo‘limida smeta yaratib saqlang.
          </p>
        </div>
        <button
          type="button"
          onClick={onGoToSmartEstimator}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
        >
          Uy Smetasi PRO ga o‘tish
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Selector & Summary */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="space-y-2 flex-1 max-w-xl">
          <label className="text-xs font-medium text-slate-500 dark:text-slate-400 block">
            Uy Smetasi PRO dan loyihani tanlang
          </label>
          <select
            value={activeEstimate?.id ?? ''}
            onChange={(e) => {
              setSelectedEstId(e.target.value);
              setAddedIds(new Set());
            }}
            className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
          >
            {smartEstimates.map((est) => (
              <option key={est.id} value={est.id}>
                {est.property.projectName || 'Nomsiz smeta'} — {est.rooms.length} xona ({est.property.totalAreaManual} m²)
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-3 gap-4 text-right shrink-0">
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Mos topilgan</p>
            <p className="text-lg font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
              {totalMatchedEstimate.count}/{rows.length}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Material qiymati</p>
            <p className="text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatUZS(totalMatchedEstimate.base, true)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Taxminiy yetkazish</p>
            <p className="text-base font-mono font-semibold tabular-nums text-[#C99B35] dark:text-[#D4A843]">
              {formatUZS(totalMatchedEstimate.delivery, true)}
            </p>
          </div>
        </div>
      </div>

      {/* Matches table */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm min-w-[780px]">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                <th className="py-3 px-4">Smeta materiali</th>
                <th className="py-3 px-3 text-right">Talab (zaxira bilan)</th>
                <th className="py-3 px-4">Bozordagi mos mahsulot (muqobillar)</th>
                <th className="py-3 px-3 text-right">Qadoq soni</th>
                <th className="py-3 px-3 text-right">Summa</th>
                <th className="py-3 px-4 text-right">Amal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
              {rows.map((r) => {
                const pickedId = pickedProductMap[r.materialId] ?? r.candidates[0]?.id;
                const prod = r.candidates.find((c) => c.id === pickedId);
                const pkg = prod ? computePackageSuggestion(r.totalQty, r.estimateUnit, prod) : null;
                const estTotal = prod && pkg ? pkg.packages * prod.price : 0;
                const isAdded = addedIds.has(r.materialId);

                return (
                  <tr key={r.materialId} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50 align-top">
                    <td className="py-3.5 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{r.materialName}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                        Sof: {formatNumber(r.netQty, 1)} {r.estimateUnit} · Zaxira: +{r.wastePercent}%
                      </p>
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums text-slate-800 dark:text-slate-200 whitespace-nowrap">
                      {formatNumber(r.totalQty, 1)} {r.estimateUnit}
                    </td>
                    <td className="py-3.5 px-4 max-w-[300px]">
                      {r.candidates.length === 0 ? (
                        <p className="text-xs text-slate-400">
                          Katalogda to‘g‘ridan-to‘g‘ri moslik topilmadi
                        </p>
                      ) : (
                        <div className="space-y-1">
                          <select
                            value={pickedId}
                            onChange={(e) =>
                              setPickedProductMap((prev) => ({
                                ...prev,
                                [r.materialId]: e.target.value,
                              }))
                            }
                            className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs text-slate-900 dark:text-slate-100"
                          >
                            {r.candidates.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name} — {formatUZS(c.price)} ({c.supplierName})
                              </option>
                            ))}
                          </select>
                          {prod && pkg && (
                            <p
                              className={`text-[11px] flex items-start gap-1 ${
                                pkg.exactMatch
                                  ? 'text-slate-500 dark:text-slate-400'
                                  : 'text-amber-600 dark:text-amber-400'
                              }`}
                            >
                              {!pkg.exactMatch && <AlertTriangle className="w-3 h-3 shrink-0 mt-0.5" />}
                              <span>
                                {MARKET_CATEGORY_MAP[prod.category]?.shortLabel} · {pkg.basisNote}
                              </span>
                            </p>
                          )}
                        </div>
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap">
                      {prod && pkg ? (
                        <span className="font-semibold text-cyan-600 dark:text-cyan-400">
                          {pkg.packages} {prod.unit}
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-3 text-right font-mono tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                      {prod ? formatUZS(estTotal) : '—'}
                    </td>
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      {prod && pkg ? (
                        <button
                          type="button"
                          onClick={() => {
                            onAddMatchedItem({
                              projectId: targetProjectId,
                              product: prod,
                              materialName: prod.name,
                              plannedQuantity: pkg.packages,
                              note: `Smetadan: ${activeEstimate?.property.projectName || 'Uy smetasi'} (${r.wastePercent}% zaxira bilan)`,
                            });
                            setAddedIds((prev) => new Set(prev).add(r.materialId));
                          }}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors ${
                            isAdded
                              ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30'
                              : 'bg-blue-600 hover:bg-blue-700 text-white'
                          }`}
                        >
                          {isAdded ? <Check className="w-3.5 h-3.5" /> : <ShoppingCart className="w-3.5 h-3.5" />}
                          {isAdded ? 'Qo‘shildi' : 'Ro‘yxatga'}
                        </button>
                      ) : (
                        <span className="text-xs text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="px-5 py-3 border-t border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221]/60 flex items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1.5">
            <PackageCheck className="w-4 h-4 text-cyan-500" />
            Qadoq soni yuqoriga yaxlitlangan. Yetkazib berish narxi yakuniy xaridda birlashtirilishi mumkin.
          </span>
        </div>
      </div>
    </div>
  );
}
