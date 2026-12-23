import {
  AlertTriangle,
  ArrowRight,
  Link2,
  Printer,
  Save,
  ShieldCheck,
  Trash2,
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
import type { SmartHouseEstimate } from '../../types';
import { SMART_CATEGORY_LABELS } from '../../data/smartEstimatorCatalog';
import type { ComputedHouseReport } from '../../utils/smartEstimatorEngine';
import { formatNumber, formatUZS, formatUzDate } from '../../utils/format';
import { BrandLogo } from '../ui/BrandLogo';

interface CostReportTabProps {
  draft: SmartHouseEstimate;
  report: ComputedHouseReport;
  onUpdateExtras: (patch: Partial<SmartHouseEstimate['extras']>) => void;
  onUpdateNotes: (notes: string) => void;
  onUpdateLinks: (patch: { linkedProjectId?: string; linkedCustomerId?: string }) => void;
  onSaveEstimate: () => void;
  onSendToSmeta: () => void;
  onLoadSaved: (est: SmartHouseEstimate) => void;
}

export function CostReportTab({
  draft,
  report,
  onUpdateExtras,
  onUpdateNotes,
  onUpdateLinks,
  onSaveEstimate,
  onSendToSmeta,
  onLoadSaved,
}: CostReportTabProps) {
  const { db, deleteSmartEstimate, updateProject, notify, currentRole } = useStore();
  const isDark = db.settings.theme === 'dark';
  const isAdmin = currentRole === 'admin';
  const s = report.summary;

  const categoryChartData = report.perCategory.map((c) => ({
    name: SMART_CATEGORY_LABELS[c.category].replace(/^[A-F]\.\s*/, ''),
    mln: Number((c.materialCost / 1_000_000).toFixed(2)),
    raw: c.materialCost,
  }));

  const roomChartData = report.perRoom.map((r) => ({
    name: r.roomName,
    mln: Number((r.estimatedCost / 1_000_000).toFixed(2)),
    raw: r.estimatedCost,
  }));

  const effectiveArea =
    draft.property.totalAreaManual > 0 ? draft.property.totalAreaManual : report.totals.floorArea;

  const linkedProject = db.projects.find((p) => p.id === draft.linkedProjectId);
  const linkedCustomer = db.customers.find((c) => c.id === draft.linkedCustomerId);

  const handleApplyToProjectContract = () => {
    if (!linkedProject || !isAdmin) return;
    updateProject(linkedProject.id, { contractAmount: s.grandTotal });
    notify(`“${linkedProject.title}” shartnoma summasi ${formatUZS(s.grandTotal)} ga yangilandi`);
  };

  return (
    <div className="space-y-6">
      {/* Top Action Bar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
            Professional PDF smeta va to‘liq hisobot
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {draft.property.projectName || 'Nomsiz loyiha'} · {formatNumber(effectiveArea, 1)} m² · {draft.rooms.length} xona
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onSaveEstimate}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-[#131E33]"
          >
            <Save className="w-4 h-4 text-emerald-500" />
            Hisobni saqlash
          </button>
          <button
            type="button"
            onClick={onSendToSmeta}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-cyan-600/15 border border-cyan-500/40 text-xs font-medium text-cyan-700 dark:text-cyan-300 hover:bg-cyan-600/25"
          >
            Smetaga yuborish
            <ArrowRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
          >
            <Printer className="w-4 h-4" />
            Chop etish / PDF
          </button>
        </div>
      </div>

      {/* Project & Customer Links Bar (no-print) */}
      <div className="no-print rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col lg:flex-row lg:items-end gap-3">
        <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Loyihaga biriktirish
            </label>
            <select
              value={draft.linkedProjectId ?? ''}
              onChange={(e) => onUpdateLinks({ linkedProjectId: e.target.value || undefined })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
            >
              <option value="">Biriktirilmagan</option>
              {db.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1">
              Mijozga biriktirish
            </label>
            <select
              value={draft.linkedCustomerId ?? ''}
              onChange={(e) => onUpdateLinks({ linkedCustomerId: e.target.value || undefined })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
            >
              <option value="">Biriktirilmagan</option>
              {db.customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullName}
                </option>
              ))}
            </select>
          </div>
        </div>
        {linkedProject && isAdmin && (
          <button
            type="button"
            onClick={handleApplyToProjectContract}
            className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D4A843]/50 bg-[#D4A843]/10 text-xs font-medium text-[#A97E1F] dark:text-[#D4A843] hover:bg-[#D4A843]/20 shrink-0"
          >
            <Link2 className="w-3.5 h-3.5" />
            Shartnoma summasiga qo‘llash
          </button>
        )}
      </div>

      {/* Warnings */}
      {report.warnings.length > 0 && (
        <div className="no-print rounded-xl border border-amber-500/35 bg-amber-500/10 p-4 space-y-1.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
            <AlertTriangle className="w-4 h-4" />
            Hisob bo‘yicha ogohlantirishlar ({report.warnings.length})
          </div>
          <ul className="list-disc pl-5 text-xs text-amber-800 dark:text-amber-200 space-y-0.5">
            {report.warnings.slice(0, 6).map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {/* BRANDED PRINTABLE PDF SHEET */}
      <div className="print-sheet space-y-6">
        {/* Branded Header */}
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-200 dark:border-[#1E2C47] pb-5">
            <div className="flex items-center gap-3">
              <BrandLogo size="lg" showText={false} />
              <div>
                <div className="text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {db.settings.companyName || 'USTA PRO AI'}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  {db.settings.companyAddress} · {db.settings.companyPhone}
                </div>
                {db.settings.companyTin && (
                  <div className="text-[11px] font-mono text-slate-400">
                    STIR: {db.settings.companyTin}
                  </div>
                )}
              </div>
            </div>
            <div className="text-left sm:text-right text-xs space-y-0.5">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                TA’MIRLASH SMETASI
              </div>
              <div className="font-mono text-cyan-600 dark:text-cyan-400">
                № {draft.estimateNumber || draft.id.slice(-6).toUpperCase()}
              </div>
              <div className="font-mono text-slate-500">
                Sana: {formatUzDate(draft.updatedAt, db.settings.dateFormat)}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-4 text-xs">
            <div>
              <span className="text-slate-400 block">Loyiha</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {draft.property.projectName || 'Nomsiz loyiha'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Mijoz</span>
              <span className="font-semibold text-slate-900 dark:text-white">
                {linkedCustomer?.fullName || draft.property.customerName || 'Ko‘rsatilmagan'}
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Obyekt / Maydon</span>
              <span className="font-semibold font-mono text-slate-900 dark:text-white">
                {draft.property.propertyType} · {formatNumber(effectiveArea, 1)} m² · {draft.property.floors} qavat
              </span>
            </div>
            <div>
              <span className="text-slate-400 block">Manzil</span>
              <span className="font-medium text-slate-700 dark:text-slate-200">
                {draft.property.address || 'Ko‘rsatilmagan'}
              </span>
            </div>
          </div>
        </div>

        {/* Summary & Extras */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#1E2C47] pb-3">
              <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                Yakuniy xarajatlar smetasi (UZS)
              </h4>
              <span className="text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-semibold">
                1 m² = {formatUZS(s.costPerM2)}
              </span>
            </div>

            <div className="space-y-2.5 text-sm">
              <Row label="1. Jami material miqdori (pozitsiyalar)" value={`${s.totalMaterialPositions} ta`} />
              <Row label="2. Jami material qiymati (sof)" value={formatUZS(s.totalMaterialNetCost)} />
              <Row label="3. Jami usta haqi (mehnat)" value={formatUZS(s.totalLaborCost)} />
              {s.customWorksCost > 0 && (
                <Row label="   Qo‘shimcha maxsus ishlar" value={formatUZS(s.customWorksCost)} subtle />
              )}
              <Row label="4. Yetkazib berish xarajati" value={formatUZS(s.deliveryCost)} />
              <Row label="5. Asbob-uskuna ijarasi" value={formatUZS(s.equipmentRental)} />
              <Row label="6. Qo‘shimcha xarajatlar" value={formatUZS(s.additionalExpenses)} />
              <Row label="7. Zaxira (otxod) qiymati" value={formatUZS(s.totalWasteCost)} subtle />
              <Row label="   Materiallar jami (zaxira bilan)" value={formatUZS(s.totalMaterialCost)} bold />
              <div className="border-t border-slate-100 dark:border-[#1A263F] my-2" />
              <Row
                label="8. Chegirma"
                value={s.discount > 0 ? `-${formatUZS(s.discount)}` : '0 so‘m'}
                accent={s.discount > 0 ? 'text-emerald-600 dark:text-emerald-400' : undefined}
              />
              <Row
                label={`9. Kutilmagan zaxira (${s.contingencyPercent}%)`}
                value={formatUZS(s.contingencyCost)}
                accent="text-amber-600 dark:text-amber-400"
              />
              <div className="pt-3 mt-2 border-t-2 border-slate-300 dark:border-[#2B4068] flex items-baseline justify-between gap-2">
                <span className="text-base font-bold text-slate-900 dark:text-white">
                  10. UMUMIY YAKUNIY SUMMA
                </span>
                <span className="text-2xl font-bold font-mono tabular-nums text-[#B58927] dark:text-[#D4A843]">
                  {formatUZS(s.grandTotal)}
                </span>
              </div>
            </div>
          </div>

          {/* Editable Extra Costs Card */}
          <div className="no-print lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6 space-y-4">
            <h4 className="text-base font-semibold text-slate-900 dark:text-white">
              Qo‘shimcha xarajatlar va zaxira
            </h4>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <ExtraField
                label="Yetkazib berish (UZS)"
                value={draft.extras.deliveryCost}
                onChange={(v) => onUpdateExtras({ deliveryCost: v })}
              />
              <ExtraField
                label="Asbob-uskuna ijarasi (UZS)"
                value={draft.extras.equipmentRental}
                onChange={(v) => onUpdateExtras({ equipmentRental: v })}
              />
              <ExtraField
                label="Qo‘shimcha xarajat (UZS)"
                value={draft.extras.additionalExpenses}
                onChange={(v) => onUpdateExtras({ additionalExpenses: v })}
              />
              <ExtraField
                label="Chegirma (UZS)"
                value={draft.extras.discount}
                onChange={(v) => onUpdateExtras({ discount: v })}
              />
              <ExtraField
                label="Kutilmagan zaxira (%)"
                value={draft.extras.contingencyPercent}
                onChange={(v) => onUpdateExtras({ contingencyPercent: Math.min(35, v) })}
                step={1}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                Smeta izohi (chop etishda ko‘rinadi)
              </label>
              <textarea
                rows={2}
                value={draft.notes}
                onChange={(e) => onUpdateNotes(e.target.value)}
                placeholder="To‘lov shartlari, kafolat yoki muhim eslatmalar..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>
        </div>

        {/* Room Measurements Table (for PDF) */}
        {report.roomMetrics.length > 0 && (
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2C47] font-semibold text-sm text-slate-900 dark:text-white">
              Xonalar o‘lchami ({report.roomMetrics.length} ta)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 border-b border-slate-200 dark:border-[#1E2C47]">
                  <tr>
                    <th className="py-2.5 px-4">Xona</th>
                    <th className="py-2.5 px-3 text-right">U × K × B (m)</th>
                    <th className="py-2.5 px-3 text-right">Ochilishlar</th>
                    <th className="py-2.5 px-3 text-right">Pol</th>
                    <th className="py-2.5 px-3 text-right">Devor (sof)</th>
                    <th className="py-2.5 px-4 text-right">Shift</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {report.roomMetrics.map((rm) => (
                    <tr key={rm.room.id}>
                      <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100">{rm.room.name}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                        {rm.room.length} × {rm.room.width} × {rm.room.height}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                        {formatNumber(rm.openingsArea, 1)} m²
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatNumber(rm.floorArea, 1)} m²
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
                        {formatNumber(rm.wallArea, 1)} m²
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums text-slate-900 dark:text-white">
                        {formatNumber(rm.ceilingArea, 1)} m²
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Charts (Screen Only) */}
        <div className="no-print grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Material kategoriyasi bo‘yicha xarajat (mln so‘m)
            </h4>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryChartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E2C47' : '#E2E8F0'} />
                  <XAxis dataKey="name" tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v: unknown) => [`${Number(v).toFixed(2)} mln so‘m`, 'Qiymat']}
                    contentStyle={{
                      backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                      borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="mln" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-4">
              Xona bo‘yicha taxminiy xarajat (mln so‘m)
            </h4>
            <div className="h-[240px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={roomChartData} margin={{ top: 8, right: 8, left: -14, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={isDark ? '#1E2C47' : '#E2E8F0'} />
                  <XAxis dataKey="name" tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 11 }} axisLine={false} tickLine={false} />
                  <Tooltip
                    formatter={(v: unknown) => [`${Number(v).toFixed(2)} mln so‘m`, 'Taxminiy narx']}
                    contentStyle={{
                      backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                      borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="mln" fill="#D4A843" radius={[4, 4, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>

        {/* Stage Breakdown & Room Table */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2C47] font-semibold text-sm text-slate-900 dark:text-white">
              Bosqichlar bo‘yicha xarajat
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 border-b border-slate-200 dark:border-[#1E2C47]">
                  <tr>
                    <th className="py-2.5 px-4">Bosqich</th>
                    <th className="py-2.5 px-3 text-right">Material</th>
                    <th className="py-2.5 px-3 text-right">Ish haqi</th>
                    <th className="py-2.5 px-4 text-right">Jami</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {report.perStage.map((st) => (
                    <tr key={st.stageLabel}>
                      <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100">{st.stageLabel}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatUZS(st.materialCost)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-600 dark:text-slate-300 whitespace-nowrap">{formatUZS(st.laborCost)}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">{formatUZS(st.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2C47] font-semibold text-sm text-slate-900 dark:text-white">
              Material toifasi bo‘yicha xarajat (A–F)
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 border-b border-slate-200 dark:border-[#1E2C47]">
                  <tr>
                    <th className="py-2.5 px-4">Toifa</th>
                    <th className="py-2.5 px-3 text-right">Ulushi</th>
                    <th className="py-2.5 px-4 text-right">Summa (UZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {report.perCategory.map((c) => {
                    const pct = s.totalMaterialCost > 0 ? (c.materialCost / s.totalMaterialCost) * 100 : 0;
                    return (
                      <tr key={c.category}>
                        <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100">
                          {SMART_CATEGORY_LABELS[c.category]}
                        </td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">
                          {pct.toFixed(1)}%
                        </td>
                        <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatUZS(c.materialCost)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Detailed Materials Specification */}
        {report.materials.length > 0 && (
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2C47] flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                Materiallar spetsifikatsiyasi ({report.materials.length} pozitsiya)
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Jami: {formatUZS(s.totalMaterialCost)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 border-b border-slate-200 dark:border-[#1E2C47]">
                  <tr>
                    <th className="py-2.5 px-4">Material (brend)</th>
                    <th className="py-2.5 px-3 text-right">Sof</th>
                    <th className="py-2.5 px-3 text-right">Zaxira</th>
                    <th className="py-2.5 px-3 text-right">Jami</th>
                    <th className="py-2.5 px-3 text-right">Narx</th>
                    <th className="py-2.5 px-4 text-right">Summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {report.materials.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2 px-4 text-slate-900 dark:text-slate-100">
                        <span className="font-medium">{m.name}</span>{' '}
                        <span className="text-slate-400">({m.brand})</span>
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatNumber(m.netQuantity, 1)} {m.unit}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {m.wastePercent}%
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatNumber(m.totalQuantity, 1)} {m.unit}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                        {formatUZS(m.unitPrice)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                        {formatUZS(m.totalCost)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Labor Lines */}
        {report.laborLines.length > 0 && (
          <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-[#1E2C47] flex items-center justify-between gap-2">
              <span className="font-semibold text-sm text-slate-900 dark:text-white">
                Usta haqi hisob-kitobi ({report.laborLines.length} ish turi)
              </span>
              <span className="text-xs font-mono tabular-nums text-slate-500">
                Jami: {formatUZS(s.totalLaborCost)}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead className="bg-slate-50/70 dark:bg-[#0B1221] text-slate-500 border-b border-slate-200 dark:border-[#1E2C47]">
                  <tr>
                    <th className="py-2.5 px-4">Ish turi</th>
                    <th className="py-2.5 px-3 text-right">Miqdor</th>
                    <th className="py-2.5 px-3 text-right">Tarif (UZS)</th>
                    <th className="py-2.5 px-4 text-right">Summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {report.laborLines.map((l) => (
                    <tr key={l.id}>
                      <td className="py-2 px-4 font-medium text-slate-900 dark:text-slate-100">{l.title}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500">{formatNumber(l.quantity, 1)}</td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">{formatUZS(l.unitRate)}</td>
                      <td className="py-2 px-4 text-right font-mono tabular-nums font-semibold text-slate-900 dark:text-white whitespace-nowrap">{formatUZS(l.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Notes & Safety Verification Footer */}
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] px-5 py-4 space-y-2 text-xs text-slate-600 dark:text-slate-300">
          {draft.notes && (
            <div>
              <strong className="text-slate-900 dark:text-white">Izoh va taxminlar:</strong> {draft.notes}
            </div>
          )}
          <div className="flex items-start gap-2 text-[11px] text-slate-500 dark:text-slate-400">
            <ShieldCheck className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
            <span>
              <strong>Xavfsizlik eslatmasi:</strong> Yuk ko‘taruvchi konstruksiyalar, armatura kesimi, elektr xavfsizligi va gaz/suv tarmoqlari bo‘yicha texnik qarorlar malakali muhandis-konstruktor yoki litsenziyalangan mutaxassis tomonidan tasdiqlanishi shart.
            </span>
          </div>
        </div>
      </div>

      {/* Saved Smart Estimates History */}
      {db.smartEstimates.length > 0 && (
        <section className="no-print rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 space-y-3">
          <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
            Saqlangan uy smetalari ({db.smartEstimates.length})
          </h4>
          <ul className="divide-y divide-slate-100 dark:divide-[#1A263F]">
            {db.smartEstimates.map((se) => {
              const pr = db.projects.find((p) => p.id === se.linkedProjectId);
              return (
                <li key={se.id} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {se.property.projectName}
                    </div>
                    <div className="text-xs text-slate-500 font-mono tabular-nums">
                      {se.property.propertyType} · {se.rooms.length} xona · {formatUzDate(se.updatedAt, db.settings.dateFormat)}
                      {pr ? ` · ${pr.title}` : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onLoadSaved(se)}
                      className="px-3 py-1 rounded-md border border-blue-500/40 text-xs font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-500/10"
                    >
                      Ochish
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteSmartEstimate(se.id)}
                      className="p-1.5 text-slate-400 hover:text-red-500"
                      aria-label="Smetani o‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}

function Row({
  label,
  value,
  bold,
  subtle,
  accent,
}: {
  label: string;
  value: string;
  bold?: boolean;
  subtle?: boolean;
  accent?: string;
}) {
  return (
    <div className={`flex items-center justify-between gap-3 ${subtle ? 'text-xs text-slate-500 dark:text-slate-400' : ''}`}>
      <span className={bold ? 'font-semibold text-slate-900 dark:text-white' : ''}>{label}</span>
      <span className={`font-mono tabular-nums whitespace-nowrap ${bold ? 'font-semibold text-slate-900 dark:text-white' : ''} ${accent ?? ''}`}>
        {value}
      </span>
    </div>
  );
}

function ExtraField({
  label,
  value,
  onChange,
  step = 100000,
}: {
  label: string;
  value: number;
  onChange: (val: number) => void;
  step?: number;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
        {label}
      </label>
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
      />
    </div>
  );
}
