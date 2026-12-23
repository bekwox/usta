import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Bot,
  Calculator,
  Check,
  CheckCircle2,
  ClipboardList,
  Copy,
  Database,
  FileBarChart2,
  Hammer,
  Home,
  Layers,
  Plus,
  RotateCcw,
  Ruler,
  Scale,
  ShieldCheck,
  Table2,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type {
  ActualPurchaseRecord,
  CustomMaterialItem,
  InteractiveEstimateRow,
  LaborLineItem,
  LaborPricingMode,
  MaterialRuleOverride,
  PendingEstimateMaterial,
  RenovationWorkKey,
  SmartEstimatorCategory,
  SmartHouseEstimate,
  SmartRoom,
} from '../types';
import {
  RENOVATION_WORKS,
  ROOM_TEMPLATES,
  SMART_CATEGORY_LABELS,
  SMART_CATEGORY_ORDER,
  createInitialSmartDraft,
} from '../data/smartEstimatorCatalog';
import {
  calculateSmartHouseReport,
  computeRoomMetrics,
  daysSincePriceUpdate,
  getAutoLaborQuantity,
  getLaborBasisNote,
} from '../utils/smartEstimatorEngine';
import { formatNumber, formatUZS, generateId, todayISO } from '../utils/format';
import { PriceCatalogTab } from './smart-estimator/PriceCatalogTab';
import { CostReportTab } from './smart-estimator/CostReportTab';
import { InteractiveEstimateTab } from './smart-estimator/InteractiveEstimateTab';
import { PurchaseTrackingTab } from './smart-estimator/PurchaseTrackingTab';
import { EstimateAssistantTab } from './smart-estimator/EstimateAssistantTab';

type EstimatorTab =
  | 'wizard'
  | 'materials'
  | 'interactive'
  | 'purchases'
  | 'catalog'
  | 'labor'
  | 'assistant'
  | 'report';
type WizardStep = 1 | 2 | 3;

const LABOR_MODE_LABELS: Record<LaborPricingMode, string> = {
  per_m2: 'm² bo‘yicha',
  per_rm: 'pogon metr',
  per_item: 'dona bo‘yicha',
  per_day: 'kunbay',
  fixed: 'qat’iy summa',
};

const TABS: Array<{
  id: EstimatorTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'wizard', label: 'Yangi uy smetasi', icon: ClipboardList },
  { id: 'materials', label: 'Materiallar', icon: Layers },
  { id: 'interactive', label: 'Interaktiv jadval', icon: Table2 },
  { id: 'purchases', label: 'Reja va amalda', icon: Scale },
  { id: 'catalog', label: 'Narxlar katalogi', icon: Database },
  { id: 'labor', label: 'Ish haqi', icon: Hammer },
  { id: 'assistant', label: 'AI yordamchi', icon: Bot },
  { id: 'report', label: 'PDF hisobot', icon: FileBarChart2 },
];

export function SmartHouseEstimatorView() {
  const { db, saveSmartEstimate, queueMaterialsForEstimate, notify } = useStore();

  const [activeTab, setActiveTab] = useState<EstimatorTab>('wizard');
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [draft, setDraft] = useState<SmartHouseEstimate>(() => createInitialSmartDraft());

  // Materials tab state
  const [matCatFilter, setMatCatFilter] = useState<'all' | SmartEstimatorCategory>('all');
  const [showCustomMatForm, setShowCustomMatForm] = useState(false);
  const [customMatForm, setCustomMatForm] = useState({
    name: '',
    category: 'basic' as SmartEstimatorCategory,
    unit: 'dona',
    quantity: '1',
    wastePercent: '5',
    unitPrice: '0',
    note: '',
  });

  // Step 3 custom work inline form
  const [customWorkTitle, setCustomWorkTitle] = useState('');
  const [customWorkCost, setCustomWorkCost] = useState('');

  // Room manual override expand state
  const [expandedRoomIds, setExpandedRoomIds] = useState<Record<string, boolean>>({});

  // Labor filter: show only selected works or all
  const [showAllLabor, setShowAllLabor] = useState(false);

  const report = useMemo(
    () => calculateSmartHouseReport(draft, db.catalogProducts),
    [draft, db.catalogProducts]
  );

  const effectiveArea =
    draft.property.totalAreaManual > 0 ? draft.property.totalAreaManual : report.totals.floorArea;

  const outdatedInReport = useMemo(
    () => report.materials.filter((m) => m.isOutdatedPrice).length,
    [report.materials]
  );

  // --- Draft helpers ---
  const updateProperty = (patch: Partial<SmartHouseEstimate['property']>) => {
    setDraft((prev) => ({
      ...prev,
      property: { ...prev.property, ...patch },
    }));
  };

  const updateExtras = (patch: Partial<SmartHouseEstimate['extras']>) => {
    setDraft((prev) => ({
      ...prev,
      extras: { ...prev.extras, ...patch },
    }));
  };

  const addRoomFromTemplate = (tpl?: Omit<SmartRoom, 'id'>) => {
    const newRoom: SmartRoom = tpl
      ? { ...tpl, id: generateId('rm') }
      : {
          id: generateId('rm'),
          name: `Xona ${draft.rooms.length + 1}`,
          length: 4,
          width: 3.5,
          height: draft.property.ceilingHeight || 2.9,
          doorsCount: 1,
          doorWidth: 0.9,
          doorHeight: 2.1,
          windowsCount: 1,
          windowWidth: 1.5,
          windowHeight: 1.5,
          isWetRoom: false,
        };
    setDraft((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      property: { ...prev.property, roomsCount: prev.rooms.length + 1 },
    }));
  };

  const duplicateRoom = (room: SmartRoom) => {
    const copy: SmartRoom = {
      ...room,
      id: generateId('rm'),
      name: `${room.name} (nusxa)`,
    };
    setDraft((prev) => ({
      ...prev,
      rooms: [...prev.rooms, copy],
      property: { ...prev.property, roomsCount: prev.rooms.length + 1 },
    }));
  };

  const updateRoom = (id: string, patch: Partial<SmartRoom>) => {
    setDraft((prev) => ({
      ...prev,
      rooms: prev.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
    }));
  };

  const deleteRoom = (id: string) => {
    setDraft((prev) => {
      const next = prev.rooms.filter((r) => r.id !== id);
      return {
        ...prev,
        rooms: next,
        property: { ...prev.property, roomsCount: next.length },
      };
    });
  };

  const toggleWork = (key: RenovationWorkKey) => {
    setDraft((prev) => {
      const exists = prev.selectedWorks.includes(key);
      const selectedWorks = exists
        ? prev.selectedWorks.filter((w) => w !== key)
        : [...prev.selectedWorks, key];
      const laborItems = prev.laborItems.map((li) =>
        li.workKey === key ? { ...li, enabled: !exists } : li
      );
      return { ...prev, selectedWorks, laborItems };
    });
  };

  const addCustomWork = (e: React.FormEvent) => {
    e.preventDefault();
    const title = customWorkTitle.trim();
    const cost = Math.max(0, Number(customWorkCost) || 0);
    if (!title) return;
    setDraft((prev) => ({
      ...prev,
      selectedWorks: prev.selectedWorks.includes('custom')
        ? prev.selectedWorks
        : [...prev.selectedWorks, 'custom'],
      customWorks: [...prev.customWorks, { id: generateId('cw'), title, cost: Math.round(cost) }],
    }));
    setCustomWorkTitle('');
    setCustomWorkCost('');
  };

  const removeCustomWork = (id: string) => {
    setDraft((prev) => ({
      ...prev,
      customWorks: prev.customWorks.filter((cw) => cw.id !== id),
    }));
  };

  const updateRuleOverride = (ruleKey: string, patch: Partial<MaterialRuleOverride>) => {
    setDraft((prev) => ({
      ...prev,
      ruleOverrides: {
        ...prev.ruleOverrides,
        [ruleKey]: { ...(prev.ruleOverrides[ruleKey] ?? {}), ...patch },
      },
    }));
  };

  const resetRuleOverrides = () => {
    setDraft((prev) => ({ ...prev, ruleOverrides: {} }));
    notify('Sarf normalari va zaxira foizlari standart holatga qaytarildi', 'info');
  };

  const handleAddCustomMaterial = (e: React.FormEvent) => {
    e.preventDefault();
    const name = customMatForm.name.trim();
    const quantity = Math.max(0, Number(customMatForm.quantity) || 0);
    const wastePercent = Math.max(0, Number(customMatForm.wastePercent) || 0);
    const unitPrice = Math.max(0, Number(customMatForm.unitPrice) || 0);
    if (!name || quantity <= 0) {
      notify('Material nomi va miqdorini to‘g‘ri kiriting', 'warning');
      return;
    }
    const item: CustomMaterialItem = {
      id: generateId('cm'),
      name,
      category: customMatForm.category,
      unit: customMatForm.unit.trim() || 'dona',
      quantity,
      wastePercent,
      unitPrice: Math.round(unitPrice),
      note: customMatForm.note.trim(),
    };
    setDraft((prev) => ({
      ...prev,
      customMaterials: [...prev.customMaterials, item],
    }));
    setCustomMatForm({
      name: '',
      category: 'basic',
      unit: 'dona',
      quantity: '1',
      wastePercent: '5',
      unitPrice: '0',
      note: '',
    });
    setShowCustomMatForm(false);
    notify('Maxsus material qo‘shildi');
  };

  const removeCustomMaterial = (customId: string) => {
    setDraft((prev) => ({
      ...prev,
      customMaterials: prev.customMaterials.filter((cm) => cm.id !== customId),
    }));
  };

  const updateLaborItem = (id: string, patch: Partial<LaborLineItem>) => {
    setDraft((prev) => ({
      ...prev,
      laborItems: prev.laborItems.map((li) => (li.id === id ? { ...li, ...patch } : li)),
    }));
  };

  const handleSaveEstimate = () => {
    const saved = saveSmartEstimate(draft);
    setDraft(saved);
  };

  const handleSendToSmeta = () => {
    if (report.materials.length === 0) {
      notify('Yuborish uchun materiallar mavjud emas', 'warning');
      return;
    }
    const items: PendingEstimateMaterial[] = report.materials.map((m) => ({
      name: `${m.name} (${m.brand})`,
      unit: m.unit,
      quantity: m.totalQuantity,
      unitPrice: m.unitPrice,
    }));
    queueMaterialsForEstimate(items);
  };

  const handleLoadSaved = (est: SmartHouseEstimate) => {
    setDraft(est);
    notify(`“${est.property.projectName}” yuklandi`, 'info');
  };

  const handleResetDraft = () => {
    setDraft(createInitialSmartDraft());
    setWizardStep(1);
    notify('Yangi bo‘sh namuna ochildi', 'info');
  };

  const syncInteractiveFromEngine = () => {
    const customExisting = (draft.interactiveRows ?? []).filter((r) => r.isCustom);
    const engineRows: InteractiveEstimateRow[] = report.materials.map((m) => ({
      id: `ir_${m.ruleKey}`,
      sourceRuleKey: m.ruleKey,
      name: `${m.name} (${m.brand})`,
      category: m.category,
      quantity: m.totalQuantity,
      unit: m.unit,
      unitPrice: m.unitPrice,
      discountPercent: 0,
      excluded: false,
      isCustom: false,
    }));
    setDraft((prev) => ({
      ...prev,
      interactiveRows: [...engineRows, ...customExisting],
    }));
    notify('Interaktiv jadval avtomatik hisobdan yangilandi', 'info');
  };

  const syncPurchasesFromPlanned = () => {
    const existingMap = new Map(
      (draft.actualPurchases ?? []).map((p) => [p.rowId, p])
    );
    const activeInteractive = (draft.interactiveRows ?? []).filter((r) => !r.excluded);
    const sourceItems =
      activeInteractive.length > 0
        ? activeInteractive.map((r) => ({
            rowId: r.sourceRuleKey || r.id,
            name: r.name,
            unit: r.unit,
            qty: r.quantity,
            price: Math.round(r.unitPrice * (1 - Math.min(100, Math.max(0, r.discountPercent)) / 100)),
          }))
        : report.materials.map((m) => ({
            rowId: m.ruleKey,
            name: `${m.name} (${m.brand})`,
            unit: m.unit,
            qty: m.totalQuantity,
            price: m.unitPrice,
          }));

    const next: ActualPurchaseRecord[] = sourceItems.map((item) => {
      const prev = existingMap.get(item.rowId);
      if (prev) {
        return {
          ...prev,
          materialName: item.name,
          unit: item.unit,
          plannedQuantity: item.qty,
          plannedUnitPrice: item.price,
        };
      }
      return {
        id: generateId('pur'),
        rowId: item.rowId,
        materialName: item.name,
        unit: item.unit,
        plannedQuantity: item.qty,
        plannedUnitPrice: item.price,
        purchasedQuantity: item.qty,
        actualUnitPrice: item.price,
        usedQuantity: item.qty,
        supplier: '',
        purchaseDate: todayISO(),
      };
    });

    setDraft((prev) => ({ ...prev, actualPurchases: next }));
    notify(`${next.length} ta pozitsiya reja bo‘yicha to‘ldirildi`, 'info');
  };

  const filteredMaterials = useMemo(() => {
    if (matCatFilter === 'all') return report.materials;
    return report.materials.filter((m) => m.category === matCatFilter);
  }, [report.materials, matCatFilter]);

  const displayedLaborItems = useMemo(() => {
    if (showAllLabor) return draft.laborItems;
    return draft.laborItems.filter((li) => draft.selectedWorks.includes(li.workKey));
  }, [draft.laborItems, draft.selectedWorks, showAllLabor]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="no-print hero-surface rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-600 dark:text-cyan-400">
            <Home className="w-4 h-4" />
            <span>Uy Smetasi PRO</span>
          </div>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
            To‘liq uy ta’mirlash kalkulyatori va smetasi
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Xona o‘lchamlari, material sarf normalari, narxlar katalogi va usta haqi asosida real hisob-kitob
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleResetDraft}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 dark:border-[#1E2C47] bg-white/80 dark:bg-[#0D1526]/80 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Yangi namuna
          </button>
          <button
            type="button"
            onClick={handleSaveEstimate}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-xs font-medium shadow-sm transition-all"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            Smetani saqlash
          </button>
        </div>
      </div>

      {/* Live Summary Strip */}
      <div className="no-print grid grid-cols-2 lg:grid-cols-5 gap-3">
        <SummaryMetric
          label="Umumiy pol maydoni"
          value={`${formatNumber(effectiveArea, 1)} m²`}
          sub={`${draft.rooms.length} ta xona`}
        />
        <SummaryMetric
          label="Devor maydoni (sof)"
          value={`${formatNumber(report.totals.wallArea, 1)} m²`}
          sub={`Eshik: ${report.totals.totalDoors} · Deraza: ${report.totals.totalWindows}`}
        />
        <SummaryMetric
          label="Materiallar qiymati"
          value={formatUZS(report.summary.totalMaterialCost, true)}
          sub={`${report.summary.totalMaterialPositions} pozitsiya`}
          accent="text-blue-600 dark:text-blue-400"
        />
        <SummaryMetric
          label="Usta haqi (mehnat)"
          value={formatUZS(report.summary.totalLaborCost + report.summary.customWorksCost, true)}
          sub={`${draft.selectedWorks.length} ta ish turi`}
          accent="text-cyan-600 dark:text-cyan-400"
        />
        <SummaryMetric
          label="Taxminiy jami smeta"
          value={formatUZS(report.summary.grandTotal, true)}
          sub={`1 m² = ${formatUZS(report.summary.costPerM2, true)}`}
          accent="text-[#B58927] dark:text-[#D4A843]"
          highlight
        />
      </div>

      {/* Tab Bar */}
      <div className="no-print border-b border-slate-200 dark:border-[#1E2C47] overflow-x-auto">
        <nav className="flex gap-1 min-w-max" aria-label="Uy smetasi bo‘limlari">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
                  active
                    ? 'border-blue-600 dark:border-cyan-400 text-blue-700 dark:text-cyan-300'
                    : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                {t.label}
                {t.id === 'materials' && outdatedInReport > 0 && (
                  <span className="ml-1 text-[11px] font-mono text-amber-500">
                    ({outdatedInReport})
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* TAB 1: WIZARD */}
      {activeTab === 'wizard' && (
        <div className="space-y-6">
          {/* 3-Step Stepper */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              { step: 1 as WizardStep, title: '1-qadam: Obyekt ma’lumotlari', desc: 'Turi, qavat, shift, manzil' },
              { step: 2 as WizardStep, title: '2-qadam: Xona o‘lchamlari', desc: `${draft.rooms.length} xona · ${formatNumber(report.totals.floorArea, 1)} m²` },
              { step: 3 as WizardStep, title: '3-qadam: Ta’mirlash ishlari', desc: `${draft.selectedWorks.length} ta ish tanlangan` },
            ].map((s) => {
              const active = wizardStep === s.step;
              const done = wizardStep > s.step;
              return (
                <button
                  key={s.step}
                  type="button"
                  onClick={() => setWizardStep(s.step)}
                  className={`text-left p-4 rounded-xl border transition-colors flex items-start gap-3 ${
                    active
                      ? 'border-blue-500 dark:border-cyan-500/70 bg-blue-50/70 dark:bg-blue-500/10'
                      : 'border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] hover:border-slate-300 dark:hover:border-[#2C426B]'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 ${
                      done
                        ? 'bg-emerald-500/20 text-emerald-600 dark:text-emerald-400'
                        : active
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-[#131E33] text-slate-500'
                    }`}
                  >
                    {done ? <Check className="w-4 h-4" /> : s.step}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {s.title}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {s.desc}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Step 1: Property info */}
          {wizardStep === 1 && (
            <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6 space-y-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  Obyekt haqida asosiy ma’lumotlar
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Loyiha nomi, mijoz va uy/kvartira parametrlarini kiriting.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="md:col-span-2 lg:col-span-1">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Loyiha nomi *
                  </label>
                  <input
                    type="text"
                    value={draft.property.projectName}
                    onChange={(e) => updateProperty({ projectName: e.target.value })}
                    placeholder="Masalan: 3 xonali kvartira ta’miri"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Mijoz ismi
                  </label>
                  <input
                    type="text"
                    list="smart-customers-list"
                    value={draft.property.customerName}
                    onChange={(e) => updateProperty({ customerName: e.target.value })}
                    placeholder="Mijozni tanlang yoki yozing"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
                  />
                  <datalist id="smart-customers-list">
                    {db.customers.map((c) => (
                      <option key={c.id} value={c.fullName} />
                    ))}
                  </datalist>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Obyekt turi
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Kvartira', 'Uy'] as const).map((type) => (
                      <button
                        key={type}
                        type="button"
                        onClick={() => updateProperty({ propertyType: type })}
                        className={`py-2 rounded-lg border text-sm font-medium transition-colors ${
                          draft.property.propertyType === type
                            ? 'border-blue-500 bg-blue-600/10 text-blue-700 dark:text-cyan-300'
                            : 'border-slate-300 dark:border-[#1E2C47] text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {type}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Umumiy maydon (m², ixtiyoriy qo‘lda)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.1"
                    value={draft.property.totalAreaManual || ''}
                    onChange={(e) =>
                      updateProperty({ totalAreaManual: Math.max(0, Number(e.target.value) || 0) })
                    }
                    placeholder={`Avto: ${formatNumber(report.totals.floorArea, 1)} m²`}
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Qavatlar soni
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={draft.property.floors}
                    onChange={(e) =>
                      updateProperty({ floors: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Xonalar soni
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={draft.property.roomsCount}
                    onChange={(e) =>
                      updateProperty({ roomsCount: Math.max(1, Number(e.target.value) || 1) })
                    }
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Standart shift balandligi (m)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1.8}
                      max={8}
                      step="0.05"
                      value={draft.property.ceilingHeight}
                      onChange={(e) =>
                        updateProperty({ ceilingHeight: Math.max(1.8, Number(e.target.value) || 2.8) })
                      }
                      className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setDraft((prev) => ({
                          ...prev,
                          rooms: prev.rooms.map((r) => ({ ...r, height: prev.property.ceilingHeight })),
                        }));
                        notify('Shift balandligi barcha xonalarga qo‘llandi', 'info');
                      }}
                      className="px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-[11px] font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/60 whitespace-nowrap shrink-0"
                    >
                      Hammasiga
                    </button>
                  </div>
                </div>

                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1">
                    Obyekt manzili
                  </label>
                  <input
                    type="text"
                    value={draft.property.address}
                    onChange={(e) => updateProperty({ address: e.target.value })}
                    placeholder="Shahar, tuman, ko‘cha, uy/kvartira"
                    className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
                  />
                </div>
              </div>
            </section>
          )}

          {/* Step 2: Unlimited Rooms */}
          {wizardStep === 2 && (
            <section className="space-y-4">
              <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
                    Tezkor shablon:
                  </span>
                  {ROOM_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.name}
                      type="button"
                      onClick={() => addRoomFromTemplate(tpl)}
                      className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/60 hover:text-cyan-600 dark:hover:text-cyan-300 transition-colors"
                    >
                      + {tpl.name}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => addRoomFromTemplate()}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Bo‘sh xona qo‘shish
                </button>
              </div>

              <div className="space-y-3">
                {draft.rooms.map((room, idx) => {
                  const m = computeRoomMetrics(room);
                  const expanded = Boolean(expandedRoomIds[room.id] || m.hasManualOverride);
                  return (
                    <div
                      key={room.id}
                      className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 space-y-4"
                    >
                      {/* Room header row */}
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
                          <span className="text-xs font-mono text-slate-400 w-6">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <input
                            type="text"
                            value={room.name}
                            onChange={(e) => updateRoom(room.id, { name: e.target.value })}
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-medium flex-1 max-w-[220px]"
                          />
                          <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 dark:text-slate-300 cursor-pointer whitespace-nowrap">
                            <input
                              type="checkbox"
                              checked={Boolean(room.isWetRoom)}
                              onChange={(e) => updateRoom(room.id, { isWetRoom: e.target.checked })}
                              className="rounded border-slate-300"
                            />
                            Nam xona (kafel/santexnika)
                          </label>
                        </div>

                        <div className="flex items-center gap-3 text-xs font-mono tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            Pol: <strong className="text-slate-900 dark:text-white">{formatNumber(m.floorArea, 1)}</strong> m²
                          </span>
                          <span className="text-slate-500 dark:text-slate-400">
                            Devor: <strong className="text-cyan-600 dark:text-cyan-400">{formatNumber(m.wallArea, 1)}</strong> m²
                          </span>
                          <span className="text-slate-500 dark:text-slate-400 hidden sm:inline">
                            Shift: <strong className="text-slate-900 dark:text-white">{formatNumber(m.ceilingArea, 1)}</strong> m²
                          </span>
                          <button
                            type="button"
                            onClick={() => duplicateRoom(room)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-500 hover:bg-cyan-500/10"
                            title="Nusxa olish"
                            aria-label="Xonadan nusxa olish"
                          >
                            <Copy className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteRoom(room.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                            title="O‘chirish"
                            aria-label="Xonani o‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Dimensions grid */}
                      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-2.5">
                        <NumInput
                          label="Uzunlik (m)"
                          value={room.length}
                          step={0.1}
                          onChange={(v) => updateRoom(room.id, { length: v })}
                        />
                        <NumInput
                          label="Kenglik (m)"
                          value={room.width}
                          step={0.1}
                          onChange={(v) => updateRoom(room.id, { width: v })}
                        />
                        <NumInput
                          label="Balandlik (m)"
                          value={room.height}
                          step={0.05}
                          onChange={(v) => updateRoom(room.id, { height: v })}
                        />
                        <NumInput
                          label="Eshiklar soni"
                          value={room.doorsCount}
                          step={1}
                          onChange={(v) => updateRoom(room.id, { doorsCount: Math.round(v) })}
                        />
                        <NumInput
                          label="Eshik eni (m)"
                          value={room.doorWidth}
                          step={0.05}
                          onChange={(v) => updateRoom(room.id, { doorWidth: v })}
                        />
                        <NumInput
                          label="Eshik bal. (m)"
                          value={room.doorHeight}
                          step={0.05}
                          onChange={(v) => updateRoom(room.id, { doorHeight: v })}
                        />
                        <NumInput
                          label="Derazalar soni"
                          value={room.windowsCount}
                          step={1}
                          onChange={(v) => updateRoom(room.id, { windowsCount: Math.round(v) })}
                        />
                        <NumInput
                          label="Deraza eni (m)"
                          value={room.windowWidth}
                          step={0.05}
                          onChange={(v) => updateRoom(room.id, { windowWidth: v })}
                        />
                        <NumInput
                          label="Deraza bal. (m)"
                          value={room.windowHeight}
                          step={0.05}
                          onChange={(v) => updateRoom(room.id, { windowHeight: v })}
                        />
                      </div>

                      {/* Manual area overrides */}
                      <div className="pt-2 border-t border-slate-100 dark:border-[#1A263F] flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span
                          className={`font-mono tabular-nums ${
                            m.openingsArea > m.grossWallArea && room.manualWallArea === undefined
                              ? 'text-amber-500 font-medium'
                              : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          Devor (ochilishlarsiz): {formatNumber(m.grossWallArea, 1)} − {formatNumber(m.openingsArea, 1)} ={' '}
                          {formatNumber(Math.max(0, m.grossWallArea - m.openingsArea), 1)} m²
                          {m.openingsArea > m.grossWallArea && room.manualWallArea === undefined && ' · Tekshiring!'}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedRoomIds((prev) => ({ ...prev, [room.id]: !expanded }))
                          }
                          className="inline-flex items-center gap-1 text-blue-600 dark:text-cyan-400 hover:underline font-medium"
                        >
                          <Ruler className="w-3.5 h-3.5" />
                          {expanded ? 'Qo‘lda kiritishni yopish' : 'Qo‘lda tuzatish'}
                        </button>
                      </div>

                      {expanded && (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 dark:bg-[#0B1221]">
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Qo‘lda pol maydoni (m²)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={room.manualFloorArea ?? ''}
                              placeholder="Avtomatik"
                              onChange={(e) =>
                                updateRoom(room.id, {
                                  manualFloorArea: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Qo‘lda devor maydoni (m²)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={room.manualWallArea ?? ''}
                              placeholder="Avtomatik"
                              onChange={(e) =>
                                updateRoom(room.id, {
                                  manualWallArea: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-mono"
                            />
                          </div>
                          <div>
                            <label className="block text-[11px] font-medium text-slate-500 mb-1">
                              Qo‘lda shift maydoni (m²)
                            </label>
                            <input
                              type="number"
                              min={0}
                              step="0.1"
                              value={room.manualCeilingArea ?? ''}
                              placeholder="Avtomatik"
                              onChange={(e) =>
                                updateRoom(room.id, {
                                  manualCeilingArea: e.target.value === '' ? undefined : Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-mono"
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
                {draft.rooms.length === 0 && (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#243554] p-10 text-center text-sm text-slate-500">
                    Hozircha xona qo‘shilmagan. Yuqoridagi shablonlardan birini bosing.
                  </div>
                )}
              </div>

              {/* Totals summary bar */}
              <div className="rounded-xl border border-blue-500/30 bg-blue-50/60 dark:bg-[#0B1426] p-4 grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                <div>
                  <span className="text-slate-500 block">Jami pol</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatNumber(report.totals.floorArea, 1)} m²
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Jami devor (sof)</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-cyan-600 dark:text-cyan-400">
                    {formatNumber(report.totals.wallArea, 1)} m²
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Jami shift</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatNumber(report.totals.ceilingArea, 1)} m²
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Perimetr</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-slate-900 dark:text-white">
                    {formatNumber(report.totals.totalPerimeter, 1)} m
                  </span>
                </div>
                <div>
                  <span className="text-slate-500 block">Nam xonalar</span>
                  <span className="font-mono text-sm font-bold tabular-nums text-[#B58927] dark:text-[#D4A843]">
                    {report.totals.wetRoomsCount} ta ({formatNumber(report.totals.wetFloorArea, 1)} m²)
                  </span>
                </div>
              </div>
            </section>
          )}

          {/* Step 3: Renovation work selection */}
          {wizardStep === 3 && (
            <div className="space-y-5">
              {/* Technical parameters */}
              <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 space-y-4">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Asosiy hisoblash parametrlari
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <NumInput
                    label="Suvoq qalinligi (mm)"
                    value={draft.extras.plasterThicknessMm}
                    step={5}
                    onChange={(v) => updateExtras({ plasterThicknessMm: Math.max(5, v) })}
                  />
                  <NumInput
                    label="Styajka qalinligi (mm)"
                    value={draft.extras.screedThicknessMm}
                    step={5}
                    onChange={(v) => updateExtras({ screedThicknessMm: Math.max(10, v) })}
                  />
                  <NumInput
                    label="Bo‘yoq qatlamlari soni"
                    value={draft.extras.paintCoats}
                    step={1}
                    onChange={(v) => updateExtras({ paintCoats: Math.max(1, Math.min(5, Math.round(v))) })}
                  />
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Pol styajkasi turi
                    </label>
                    <select
                      value={draft.extras.useReadyMixScreed ? 'ready' : 'manual'}
                      onChange={(e) =>
                        updateExtras({ useReadyMixScreed: e.target.value === 'ready' })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-medium"
                    >
                      <option value="ready">Tayyor styajka aralashmasi</option>
                      <option value="manual">Sement + daryo qumi (1:3)</option>
                    </select>
                  </div>
                </div>

                {/* Optional Category A (Basic construction) & D (Exterior paint) */}
                <div className="pt-4 border-t border-slate-100 dark:border-[#1A263F] space-y-3">
                  <div className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Asosiy qurilish va fasad hajmlari (ixtiyoriy — 0 bo‘lsa hisoblanmaydi)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                    <NumInput
                      label="Beton hajmi (m³)"
                      value={draft.extras.concreteVolumeM3 ?? 0}
                      step={0.5}
                      onChange={(v) => updateExtras({ concreteVolumeM3: v })}
                    />
                    <div>
                      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 truncate">
                        Beton tayyorlash turi
                      </label>
                      <select
                        value={draft.extras.useReadyMixConcrete !== false ? 'ready' : 'mix'}
                        onChange={(e) =>
                          updateExtras({ useReadyMixConcrete: e.target.value === 'ready' })
                        }
                        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                      >
                        <option value="ready">Tayyor beton (zavod)</option>
                        <option value="mix">Sement + qum + shag‘al</option>
                      </select>
                    </div>
                    <NumInput
                      label="G‘isht pardevor (m²)"
                      value={draft.extras.brickWallAreaM2 ?? 0}
                      step={1}
                      onChange={(v) => updateExtras({ brickWallAreaM2: v })}
                    />
                    <NumInput
                      label="Armatura Ø10 (kg)"
                      value={draft.extras.reinforcementKg ?? 0}
                      step={10}
                      onChange={(v) => updateExtras({ reinforcementKg: v })}
                    />
                    <NumInput
                      label="Fasad bo‘yoq maydoni (m²)"
                      value={draft.extras.exteriorPaintAreaM2 ?? 0}
                      step={5}
                      onChange={(v) => updateExtras({ exteriorPaintAreaM2: v })}
                    />
                  </div>
                </div>
              </section>

              {/* Work checklist */}
              <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                      Kerakli ta’mirlash ishlarini tanlang
                    </h3>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Faqat belgilangan ishlar uchun materiallar va usta haqi hisoblanadi.
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400 font-semibold">
                    {draft.selectedWorks.length} / {RENOVATION_WORKS.length} tanlandi
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                  {RENOVATION_WORKS.map((work) => {
                    const checked = draft.selectedWorks.includes(work.key);
                    return (
                      <label
                        key={work.key}
                        className={`flex items-start gap-3 p-3.5 rounded-xl border cursor-pointer transition-colors ${
                          checked
                            ? 'border-blue-500/70 bg-blue-50/70 dark:bg-blue-500/10'
                            : 'border-slate-200 dark:border-[#1E2C47] bg-slate-50/40 dark:bg-[#0B1221]/50 hover:border-slate-300 dark:hover:border-[#2C426B]'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleWork(work.key)}
                          className="mt-0.5 rounded border-slate-300"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900 dark:text-white">
                              {work.label}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400">
                              {work.stageCode}
                            </span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                            {work.description}
                          </p>
                          {work.defaultLaborRate > 0 && (
                            <p className="text-[11px] font-mono tabular-nums text-cyan-600 dark:text-cyan-400 mt-1">
                              ~{formatUZS(work.defaultLaborRate)} / {work.defaultUnit}
                            </p>
                          )}
                        </div>
                      </label>
                    );
                  })}
                </div>
              </section>

              {/* Custom works */}
              <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-5 space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
                  Boshqa maxsus ishlar ({draft.customWorks.length})
                </h4>
                <form onSubmit={addCustomWork} className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="text"
                    value={customWorkTitle}
                    onChange={(e) => setCustomWorkTitle(e.target.value)}
                    placeholder="Masalan: Balkon issiqlik izolatsiyasi"
                    className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
                  />
                  <input
                    type="number"
                    min={0}
                    step={50000}
                    value={customWorkCost}
                    onChange={(e) => setCustomWorkCost(e.target.value)}
                    placeholder="Narxi (UZS)"
                    className="w-full sm:w-44 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    Qo‘shish
                  </button>
                </form>

                {draft.customWorks.length > 0 && (
                  <ul className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                    {draft.customWorks.map((cw) => (
                      <li key={cw.id} className="py-2 flex items-center justify-between gap-3 text-sm">
                        <span className="text-slate-800 dark:text-slate-200">{cw.title}</span>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                            {formatUZS(cw.cost)}
                          </span>
                          <button
                            type="button"
                            onClick={() => removeCustomWork(cw.id)}
                            className="p-1 text-slate-400 hover:text-red-500"
                            aria-label="Maxsus ishni o‘chirish"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}

          {/* Wizard Navigation Buttons */}
          <div className="flex items-center justify-between pt-2">
            <button
              type="button"
              disabled={wizardStep === 1}
              onClick={() => setWizardStep((prev) => (prev > 1 ? ((prev - 1) as WizardStep) : prev))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm font-medium disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" />
              Oldingi qadam
            </button>

            {wizardStep < 3 ? (
              <button
                type="button"
                onClick={() => setWizardStep((prev) => (prev < 3 ? ((prev + 1) as WizardStep) : prev))}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
              >
                Keyingi qadam
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setActiveTab('materials')}
                className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-700 text-white text-sm font-medium"
              >
                <Calculator className="w-4 h-4" />
                Materiallar hisobini ko‘rish
              </button>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: MATERIALS CALCULATION ENGINE */}
      {activeTab === 'materials' && (
        <div className="space-y-5">
          {/* Anti-double-counting notice */}
          {report.antiDoubleCountNotes.length > 0 && (
            <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                <ShieldCheck className="w-4 h-4" />
                Ikki marta hisoblashning oldini olish faol
              </div>
              <ul className="list-disc pl-5 text-xs text-emerald-800 dark:text-emerald-200 space-y-0.5">
                {report.antiDoubleCountNotes.map((n, i) => (
                  <li key={i}>{n}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Filter & Actions */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMatCatFilter('all')}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  matCatFilter === 'all'
                    ? 'border-blue-500 bg-blue-600/12 text-blue-700 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-400'
                }`}
              >
                Barchasi ({report.materials.length})
              </button>
              {SMART_CATEGORY_ORDER.map((cat) => {
                const count = report.materials.filter((m) => m.category === cat).length;
                if (count === 0) return null;
                return (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setMatCatFilter(cat)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                      matCatFilter === cat
                        ? 'border-blue-500 bg-blue-600/12 text-blue-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {SMART_CATEGORY_LABELS[cat]} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {Object.keys(draft.ruleOverrides).length > 0 && (
                <button
                  type="button"
                  onClick={resetRuleOverrides}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Standartga qaytarish
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowCustomMatForm((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
              >
                <Plus className="w-4 h-4" />
                Maxsus material qo‘shish
              </button>
            </div>
          </div>

          {/* Inline Custom Material Form */}
          {showCustomMatForm && (
            <form
              onSubmit={handleAddCustomMaterial}
              className="rounded-xl border border-blue-500/40 bg-white dark:bg-[#0F172A] p-5 space-y-4"
            >
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                Yangi maxsus material qo‘shish
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="lg:col-span-2">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Nomi *</label>
                  <input
                    type="text"
                    required
                    value={customMatForm.name}
                    onChange={(e) => setCustomMatForm((s) => ({ ...s, name: e.target.value }))}
                    placeholder="Masalan: Dekorativ gips panel"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Toifa</label>
                  <select
                    value={customMatForm.category}
                    onChange={(e) =>
                      setCustomMatForm((s) => ({
                        ...s,
                        category: e.target.value as SmartEstimatorCategory,
                      }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                  >
                    {SMART_CATEGORY_ORDER.map((c) => (
                      <option key={c} value={c}>
                        {SMART_CATEGORY_LABELS[c]}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Miqdor *</label>
                  <input
                    type="number"
                    min={0.1}
                    step="0.1"
                    required
                    value={customMatForm.quantity}
                    onChange={(e) => setCustomMatForm((s) => ({ ...s, quantity: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Birlik</label>
                  <input
                    type="text"
                    value={customMatForm.unit}
                    onChange={(e) => setCustomMatForm((s) => ({ ...s, unit: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Zaxira (%)</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={customMatForm.wastePercent}
                    onChange={(e) =>
                      setCustomMatForm((s) => ({ ...s, wastePercent: e.target.value }))
                    }
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Birlik narxi (UZS)</label>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={customMatForm.unitPrice}
                    onChange={(e) => setCustomMatForm((s) => ({ ...s, unitPrice: e.target.value }))}
                    className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-medium text-slate-500 mb-1">Izoh</label>
                  <input
                    type="text"
                    value={customMatForm.note}
                    onChange={(e) => setCustomMatForm((s) => ({ ...s, note: e.target.value }))}
                    placeholder="Qaysi xona yoki ish uchun"
                    className="w-full px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                  />
                </div>
                <div className="lg:col-span-2 flex items-end justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowCustomMatForm(false)}
                    className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs"
                  >
                    Bekor
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium"
                  >
                    Qo‘shish
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Materials table */}
          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] text-xs font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Material va formula</th>
                    <th className="py-3 px-3">Brend / Mahsulot</th>
                    <th className="py-3 px-3 text-right">Sof miqdor</th>
                    <th className="py-3 px-3 text-right">Zaxira %</th>
                    <th className="py-3 px-3 text-right">Jami miqdor</th>
                    <th className="py-3 px-3 text-right">Narx</th>
                    <th className="py-3 px-4 text-right">Summa (UZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {filteredMaterials.map((m) => {
                    const sameCatProducts = db.catalogProducts.filter(
                      (p) => p.category === m.category
                    );
                    const supportsRateOverride = [
                      'screed_mix',
                      'wall_plaster',
                      'primer_base',
                      'wall_putty',
                      'tile_adhesive',
                      'tile_grout',
                    ].includes(m.ruleKey);
                    const supportsThickness = ['wall_plaster', 'wall_putty'].includes(m.ruleKey);
                    const supportsCoats = ['interior_paint', 'exterior_paint'].includes(m.ruleKey);
                    const supportsCoverage = [
                      'interior_paint',
                      'exterior_paint',
                      'wallpaper_rolls',
                      'drywall_sheet',
                    ].includes(m.ruleKey);
                    const ov = draft.ruleOverrides[m.ruleKey];
                    const priceAge = daysSincePriceUpdate(m.priceUpdatedAt);
                    return (
                      <tr key={m.id} className="align-top hover:bg-slate-50/60 dark:hover:bg-[#131E33]/40">
                        <td className="py-3 px-4 max-w-[360px]">
                          <div className="flex items-start justify-between gap-2">
                            <div className="font-medium text-slate-900 dark:text-slate-100 flex items-center gap-1.5">
                              {m.name}
                              {m.isOutdatedPrice && (
                                <span
                                  title={`Narx eskigan (${priceAge ?? '?'} kun oldin) — katalogda yangilang`}
                                  className="text-amber-500 shrink-0"
                                >
                                  <AlertTriangle className="w-3.5 h-3.5" />
                                </span>
                              )}
                            </div>
                            {m.isCustom && (
                              <button
                                type="button"
                                onClick={() => removeCustomMaterial(m.ruleKey.replace(/^custom_/, ''))}
                                className="text-slate-400 hover:text-red-500"
                                aria-label="Maxsus materialni o‘chirish"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="mt-1 text-[11px] font-mono text-cyan-600 dark:text-cyan-400">
                            {m.formula}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                            {m.assumption}
                          </div>
                          {m.warning && (
                            <div className="mt-1 text-[11px] text-amber-600 dark:text-amber-400 flex items-start gap-1">
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                              <span>{m.warning}</span>
                            </div>
                          )}
                          {(supportsRateOverride || supportsThickness || supportsCoats || supportsCoverage) && (
                            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[11px] text-slate-500">
                              {supportsRateOverride && (
                                <label className="inline-flex items-center gap-1">
                                  <span>Sarf:</span>
                                  <input
                                    type="number"
                                    step="0.05"
                                    min={0.01}
                                    value={ov?.consumptionRate ?? m.consumptionRate}
                                    onChange={(e) =>
                                      updateRuleOverride(m.ruleKey, {
                                        consumptionRate: Math.max(0.01, Number(e.target.value) || m.consumptionRate),
                                      })
                                    }
                                    className="w-16 px-1.5 py-0.5 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] font-mono text-[11px]"
                                  />
                                </label>
                              )}
                              {supportsThickness && (
                                <label className="inline-flex items-center gap-1">
                                  <span>Qalinlik (mm):</span>
                                  <input
                                    type="number"
                                    step="1"
                                    min={1}
                                    value={
                                      ov?.thicknessMm ??
                                      (m.ruleKey === 'wall_plaster' ? draft.extras.plasterThicknessMm : 2)
                                    }
                                    onChange={(e) =>
                                      updateRuleOverride(m.ruleKey, {
                                        thicknessMm: Math.max(1, Number(e.target.value) || 1),
                                      })
                                    }
                                    className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] font-mono text-[11px]"
                                  />
                                </label>
                              )}
                              {supportsCoats && (
                                <label className="inline-flex items-center gap-1">
                                  <span>Qatlam:</span>
                                  <input
                                    type="number"
                                    step="1"
                                    min={1}
                                    max={5}
                                    value={
                                      ov?.coats ??
                                      (m.ruleKey === 'interior_paint' ? draft.extras.paintCoats : 2)
                                    }
                                    onChange={(e) =>
                                      updateRuleOverride(m.ruleKey, {
                                        coats: Math.max(1, Math.min(5, Math.round(Number(e.target.value) || 2))),
                                      })
                                    }
                                    className="w-12 px-1.5 py-0.5 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] font-mono text-[11px]"
                                  />
                                </label>
                              )}
                              {supportsCoverage && (
                                <label className="inline-flex items-center gap-1">
                                  <span>Qoplash:</span>
                                  <input
                                    type="number"
                                    step="0.5"
                                    min={0.5}
                                    value={ov?.coverageRate ?? m.coverageRate ?? 1}
                                    onChange={(e) =>
                                      updateRuleOverride(m.ruleKey, {
                                        coverageRate: Math.max(0.5, Number(e.target.value) || 1),
                                      })
                                    }
                                    className="w-14 px-1.5 py-0.5 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] font-mono text-[11px]"
                                  />
                                </label>
                              )}
                            </div>
                          )}
                        </td>

                        <td className="py-3 px-3">
                          {!m.isCustom ? (
                            <select
                              value={ov?.selectedProductId ?? m.productId ?? ''}
                              onChange={(e) =>
                                updateRuleOverride(m.ruleKey, { selectedProductId: e.target.value })
                              }
                              className="w-full max-w-[180px] px-2 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                            >
                              {sameCatProducts.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.brand} — {formatUZS(p.price, true)}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="text-xs text-slate-500">Maxsus</span>
                          )}
                          <div className="mt-1 text-[10px] text-slate-400">
                            {m.stageLabel}
                          </div>
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatNumber(m.netQuantity, 2)} {m.unit}
                        </td>

                        <td className="py-3 px-3 text-right whitespace-nowrap">
                          {!m.isCustom ? (
                            <input
                              type="number"
                              min={0}
                              max={50}
                              value={ov?.wastePercent ?? m.wastePercent}
                              onChange={(e) =>
                                updateRuleOverride(m.ruleKey, {
                                  wastePercent: Math.max(0, Math.min(50, Number(e.target.value) || 0)),
                                })
                              }
                              className="w-14 px-1.5 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                            />
                          ) : (
                            <span className="font-mono text-xs tabular-nums text-slate-500">
                              {m.wastePercent}%
                            </span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                          {formatNumber(m.totalQuantity, m.isCustom ? 2 : 1)} {m.unit}
                        </td>

                        <td className="py-3 px-3 text-right font-mono text-xs tabular-nums whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {formatUZS(m.unitPrice)}
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                          {formatUZS(m.totalCost)}
                          {m.wasteCost > 0 && (
                            <div className="text-[10px] font-normal text-amber-600 dark:text-amber-400">
                              zaxira: {formatUZS(m.wasteCost, true)}
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredMaterials.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-sm text-slate-500">
                        Bu toifada hisoblangan material yo‘q. 2-qadamda xona va 3-qadamda ishlarni belgilang.
                      </td>
                    </tr>
                  )}
                </tbody>
                {filteredMaterials.length > 0 && (
                  <tfoot className="bg-slate-50/80 dark:bg-[#0B1221] border-t border-slate-200 dark:border-[#1E2C47] text-xs">
                    <tr>
                      <td colSpan={6} className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-200">
                        Ko‘rsatilgan materiallar jami (zaxira bilan):
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#B58927] dark:text-[#D4A843] whitespace-nowrap">
                        {formatUZS(filteredMaterials.reduce((s, x) => s + x.totalCost, 0))}
                      </td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2B: INTERACTIVE ESTIMATE TABLE */}
      {activeTab === 'interactive' && (
        <InteractiveEstimateTab
          report={report}
          rows={draft.interactiveRows ?? []}
          onChangeRows={(interactiveRows) =>
            setDraft((prev) => ({ ...prev, interactiveRows }))
          }
          onSyncFromEngine={syncInteractiveFromEngine}
        />
      )}

      {/* TAB 2C: BEFORE / AFTER PURCHASE TRACKING */}
      {activeTab === 'purchases' && (
        <PurchaseTrackingTab
          projectId={draft.linkedProjectId}
          projectName={draft.property.projectName}
          records={draft.actualPurchases ?? []}
          onChangeRecords={(actualPurchases) =>
            setDraft((prev) => ({ ...prev, actualPurchases }))
          }
          onSyncFromPlanned={syncPurchasesFromPlanned}
        />
      )}

      {/* TAB 3: MATERIAL PRICE CATALOG */}
      {activeTab === 'catalog' && <PriceCatalogTab />}

      {/* TAB 4: LABOR COST CALCULATOR */}
      {activeTab === 'labor' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Usta haqi va mehnat xarajatlari kalkulyatori
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                5 xil narxlash usuli: m², pogon metr, dona, kunbay va qat’iy summa. Miqdorlar xonalardan avtomatik olinadi.
              </p>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={showAllLabor}
                onChange={(e) => setShowAllLabor(e.target.checked)}
                className="rounded border-slate-300"
              />
              Tanlanmagan ishlarni ham ko‘rsatish
            </label>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] text-xs font-medium text-slate-500">
                  <tr>
                    <th className="py-3 px-4">Ish turi</th>
                    <th className="py-3 px-3">Narxlash usuli</th>
                    <th className="py-3 px-3 text-center">Avto hajm</th>
                    <th className="py-3 px-3 text-right">Miqdor</th>
                    <th className="py-3 px-3 text-right">Tarif (UZS)</th>
                    <th className="py-3 px-4 text-right">Jami (UZS)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                  {displayedLaborItems.map((item) => {
                    const workSelected = draft.selectedWorks.includes(item.workKey);
                    const autoQty = getAutoLaborQuantity(item.workKey, report.totals, draft.selectedWorks);
                    const basisNote = getLaborBasisNote(item.workKey, draft.selectedWorks);
                    const effQty = item.pricingMode === 'fixed' ? 1 : item.autoQuantity ? autoQty : item.quantity;
                    const rowTotal =
                      item.pricingMode === 'fixed'
                        ? Math.round(item.unitRate)
                        : Math.round(effQty * item.unitRate);
                    const active = item.enabled && workSelected;

                    return (
                      <tr
                        key={item.id}
                        className={!active ? 'opacity-60' : 'hover:bg-slate-50/60 dark:hover:bg-[#131E33]/40'}
                      >
                        <td className="py-3 px-4">
                          <label className="flex items-center gap-2.5 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={item.enabled}
                              onChange={(e) =>
                                updateLaborItem(item.id, { enabled: e.target.checked })
                              }
                              className="rounded border-slate-300"
                            />
                            <div>
                              <div className="font-medium text-slate-900 dark:text-slate-100">
                                {item.title}
                              </div>
                              <div className="text-[10px] text-slate-500 dark:text-slate-400">
                                {item.pricingMode === 'fixed' ? 'Qat’iy summa' : item.autoQuantity ? basisNote : 'Qo‘lda kiritilgan hajm'}
                              </div>
                              {!workSelected && (
                                <div className="text-[10px] text-amber-500">
                                  3-qadamda ish belgilanmagan
                                </div>
                              )}
                            </div>
                          </label>
                        </td>

                        <td className="py-3 px-3">
                          <select
                            value={item.pricingMode}
                            onChange={(e) =>
                              updateLaborItem(item.id, {
                                pricingMode: e.target.value as LaborPricingMode,
                              })
                            }
                            className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                          >
                            {(Object.keys(LABOR_MODE_LABELS) as LaborPricingMode[]).map((mode) => (
                              <option key={mode} value={mode}>
                                {LABOR_MODE_LABELS[mode]}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="py-3 px-3 text-center">
                          {item.pricingMode !== 'fixed' ? (
                            <input
                              type="checkbox"
                              checked={item.autoQuantity}
                              onChange={(e) =>
                                updateLaborItem(item.id, {
                                  autoQuantity: e.target.checked,
                                  quantity: e.target.checked ? autoQty : item.quantity || autoQty,
                                })
                              }
                              className="rounded border-slate-300"
                              title="Xona o‘lchamlaridan avtomatik olish"
                            />
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>

                        <td className="py-3 px-3 text-right">
                          {item.pricingMode === 'fixed' ? (
                            <span className="font-mono text-xs text-slate-400">1</span>
                          ) : item.autoQuantity ? (
                            <span className="font-mono text-xs tabular-nums text-cyan-600 dark:text-cyan-400 font-semibold">
                              {formatNumber(autoQty, 1)}
                            </span>
                          ) : (
                            <input
                              type="number"
                              min={0}
                              step="0.5"
                              value={item.quantity}
                              onChange={(e) =>
                                updateLaborItem(item.id, {
                                  quantity: Math.max(0, Number(e.target.value) || 0),
                                })
                              }
                              className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                            />
                          )}
                        </td>

                        <td className="py-3 px-3 text-right">
                          <input
                            type="number"
                            min={0}
                            step={5000}
                            value={item.unitRate}
                            onChange={(e) =>
                              updateLaborItem(item.id, {
                                unitRate: Math.max(0, Number(e.target.value) || 0),
                              })
                            }
                            className="w-28 px-2 py-1 rounded border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono text-xs tabular-nums"
                          />
                        </td>

                        <td className="py-3 px-4 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap text-slate-900 dark:text-white">
                          {active ? formatUZS(rowTotal) : '0 so‘m'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-slate-50/80 dark:bg-[#0B1221] border-t border-slate-200 dark:border-[#1E2C47] text-xs">
                  <tr>
                    <td colSpan={5} className="py-3 px-4 text-right font-semibold text-slate-700 dark:text-slate-200">
                      Jami usta haqi (maxsus ishlar: {formatUZS(report.summary.customWorksCost)}):
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-cyan-600 dark:text-cyan-400 whitespace-nowrap">
                      {formatUZS(report.summary.totalLaborCost + report.summary.customWorksCost)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4B: AI ESTIMATE ASSISTANT */}
      {activeTab === 'assistant' && (
        <EstimateAssistantTab
          draft={draft}
          report={report}
          onAppendNote={(noteText) => {
            setDraft((prev) => ({
              ...prev,
              notes: prev.notes ? `${prev.notes}\n\n[AI tavsiya] ${noteText}` : `[AI tavsiya] ${noteText}`,
            }));
            notify('Tanlangan AI tavsiyasi smeta izohiga qo‘shildi', 'info');
          }}
        />
      )}

      {/* TAB 5: FULL COST REPORT */}
      {activeTab === 'report' && (
        <CostReportTab
          draft={draft}
          report={report}
          onUpdateExtras={updateExtras}
          onUpdateNotes={(notes) => setDraft((prev) => ({ ...prev, notes }))}
          onUpdateLinks={(patch) => setDraft((prev) => ({ ...prev, ...patch }))}
          onSaveEstimate={handleSaveEstimate}
          onSendToSmeta={handleSendToSmeta}
          onLoadSaved={handleLoadSaved}
        />
      )}
    </div>
  );
}

function SummaryMetric({
  label,
  value,
  sub,
  accent,
  highlight,
}: {
  label: string;
  value: string;
  sub: string;
  accent?: string;
  highlight?: boolean;
}) {
  return (
    <div
      className={`glass-panel card-lift p-4 rounded-2xl border ${
        highlight
          ? 'border-[#D4A843]/45 bg-[#D4A843]/8 dark:bg-[#11192D]'
          : 'border-slate-200/80 dark:border-[#1E2C47]'
      }`}
    >
      <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate">
        {label}
      </p>
      <p className={`mt-1 text-lg sm:text-xl font-bold font-mono tabular-nums truncate ${accent ?? 'text-slate-900 dark:text-white'}`}>
        {value}
      </p>
      <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate">
        {sub}
      </p>
    </div>
  );
}

function NumInput({
  label,
  value,
  step = 1,
  onChange,
}: {
  label: string;
  value: number;
  step?: number;
  onChange: (val: number) => void;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium text-slate-500 dark:text-slate-400 mb-1 truncate">
        {label}
      </label>
      <input
        type="number"
        min={0}
        step={step}
        value={value}
        onChange={(e) => onChange(Math.max(0, Number(e.target.value) || 0))}
        className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
      />
    </div>
  );
}
