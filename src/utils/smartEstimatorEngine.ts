import type {
  CatalogProduct,
  RenovationWorkKey,
  SmartEstimatorCategory,
  SmartHouseEstimate,
  SmartRoom,
} from '../types';
import { RENOVATION_WORKS } from '../data/smartEstimatorCatalog';

export interface ComputedRoomMetrics {
  room: SmartRoom;
  floorArea: number;
  perimeter: number;
  openingsArea: number;
  grossWallArea: number;
  wallArea: number;
  ceilingArea: number;
  hasManualOverride: boolean;
}

export interface ComputedMaterialLine {
  id: string;
  ruleKey: string;
  productId?: string;
  name: string;
  brand: string;
  category: SmartEstimatorCategory;
  workKey: RenovationWorkKey;
  stageLabel: string;
  unit: string;
  netQuantity: number;
  wastePercent: number;
  wasteQuantity: number;
  totalQuantity: number; // ceiled for discrete packs/items
  unitPrice: number;
  netCost: number;
  wasteCost: number;
  totalCost: number;
  formula: string;
  assumption: string;
  consumptionRate: number;
  coverageRate?: number;
  priceUpdatedAt?: string;
  isOutdatedPrice: boolean;
  isCustom?: boolean;
  warning?: string;
}

export interface ComputedHouseReport {
  roomMetrics: ComputedRoomMetrics[];
  totals: {
    floorArea: number;
    wallArea: number;
    ceilingArea: number;
    wetFloorArea: number;
    dryFloorArea: number;
    wetWallArea: number;
    dryWallArea: number;
    totalDoors: number;
    totalWindows: number;
    totalPerimeter: number;
    wetRoomsCount: number;
  };
  materials: ComputedMaterialLine[];
  laborLines: Array<{
    id: string;
    workKey: RenovationWorkKey;
    title: string;
    stageLabel: string;
    pricingMode: string;
    quantity: number;
    unitRate: number;
    total: number;
  }>;
  warnings: string[];
  antiDoubleCountNotes: string[];
  summary: {
    totalMaterialPositions: number;
    totalMaterialNetCost: number;
    totalWasteCost: number;
    totalMaterialCost: number;
    totalLaborCost: number;
    deliveryCost: number;
    equipmentRental: number;
    additionalExpenses: number;
    customWorksCost: number;
    discount: number;
    subTotalBeforeReserve: number;
    contingencyPercent: number;
    contingencyCost: number;
    grandTotal: number;
    costPerM2: number;
  };
  perCategory: Array<{ category: SmartEstimatorCategory; materialCost: number }>;
  perStage: Array<{ stageLabel: string; materialCost: number; laborCost: number; total: number }>;
  perRoom: Array<{ roomId: string; roomName: string; floorArea: number; estimatedCost: number }>;
}

function safePos(v: unknown, fallback = 0): number {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function daysSincePriceUpdate(updatedAt?: string): number | null {
  if (!updatedAt) return null;
  const parsed = Date.parse(updatedAt);
  if (Number.isNaN(parsed)) return null;
  return Math.max(0, Math.floor((Date.now() - parsed) / (1000 * 60 * 60 * 24)));
}

export function isPriceOutdated(updatedAt?: string, daysThreshold = 30): boolean {
  const days = daysSincePriceUpdate(updatedAt);
  return days === null || days > daysThreshold;
}

export function computeRoomMetrics(room: SmartRoom): ComputedRoomMetrics {
  const L = safePos(room.length);
  const W = safePos(room.width);
  const H = safePos(room.height);
  const doors = safePos(room.doorsCount) * safePos(room.doorWidth) * safePos(room.doorHeight);
  const windows = safePos(room.windowsCount) * safePos(room.windowWidth) * safePos(room.windowHeight);
  const openingsArea = doors + windows;
  const perimeter = 2 * (L + W);
  const calcFloor = L * W;
  const grossWallArea = perimeter * H;
  const calcWall = Math.max(0, grossWallArea - openingsArea);

  const floorArea = room.manualFloorArea !== undefined && room.manualFloorArea >= 0 ? room.manualFloorArea : calcFloor;
  const wallArea = room.manualWallArea !== undefined && room.manualWallArea >= 0 ? room.manualWallArea : calcWall;
  const ceilingArea = room.manualCeilingArea !== undefined && room.manualCeilingArea >= 0 ? room.manualCeilingArea : floorArea;

  return {
    room,
    floorArea,
    perimeter,
    openingsArea,
    grossWallArea,
    wallArea,
    ceilingArea,
    hasManualOverride:
      room.manualFloorArea !== undefined ||
      room.manualWallArea !== undefined ||
      room.manualCeilingArea !== undefined,
  };
}

function stageForWork(key: RenovationWorkKey): string {
  return RENOVATION_WORKS.find((w) => w.key === key)?.stageLabel ?? 'Umumiy';
}

function pickProduct(
  catalog: CatalogProduct[],
  overrideId: string | undefined,
  defaultId: string,
  fallbackCategory: SmartEstimatorCategory
): CatalogProduct | undefined {
  if (overrideId) {
    const found = catalog.find((p) => p.id === overrideId);
    if (found) return found;
  }
  const byDefault = catalog.find((p) => p.id === defaultId);
  if (byDefault) return byDefault;
  return catalog.find((p) => p.category === fallbackCategory);
}

export function getAutoLaborQuantity(
  workKey: RenovationWorkKey,
  totals: ComputedHouseReport['totals'],
  selectedWorks: RenovationWorkKey[] = []
): number {
  const bothPaintAndWallpaper =
    selectedWorks.includes('painting') && selectedWorks.includes('wallpaper');
  switch (workKey) {
    case 'demolition':
    case 'screed':
    case 'finishing':
      return Number(totals.floorArea.toFixed(1));
    case 'plastering':
    case 'leveling':
      return Number(totals.wallArea.toFixed(1));
    case 'painting':
      return Number((bothPaintAndWallpaper ? totals.dryWallArea * 0.5 : totals.dryWallArea).toFixed(1));
    case 'wallpaper':
      return Number((bothPaintAndWallpaper ? totals.dryWallArea * 0.5 : totals.dryWallArea).toFixed(1));
    case 'drywall':
      return Number((totals.wallArea * 0.25 + totals.ceilingArea * 0.5).toFixed(1));
    case 'ceiling':
      return Number(totals.ceilingArea.toFixed(1));
    case 'tiling':
      return Number((totals.wetFloorArea + totals.wetWallArea * 0.7).toFixed(1));
    case 'laminate':
      return Number(totals.dryFloorArea.toFixed(1));
    case 'electrical':
      return Math.max(4, Math.round(totals.floorArea * 0.35)); // points
    case 'plumbing':
      return Math.max(2, totals.wetRoomsCount * 3); // points
    case 'doors':
      return Math.max(0, totals.totalDoors);
    default:
      return Number(totals.floorArea.toFixed(1));
  }
}

export function getLaborBasisNote(
  workKey: RenovationWorkKey,
  selectedWorks: RenovationWorkKey[]
): string {
  const bothPaintAndWallpaper =
    selectedWorks.includes('painting') && selectedWorks.includes('wallpaper');
  switch (workKey) {
    case 'demolition':
    case 'screed':
    case 'finishing':
      return 'Jami pol maydoni (m²)';
    case 'plastering':
    case 'leveling':
      return 'Jami sof devor maydoni (m²)';
    case 'painting':
      return bothPaintAndWallpaper
        ? '50% quruq devor (oboy bilan taqsimlangan)'
        : 'Quruq xona devorlari (m²)';
    case 'wallpaper':
      return bothPaintAndWallpaper
        ? '50% quruq devor (bo‘yash bilan taqsimlangan)'
        : 'Quruq xona devorlari (m²)';
    case 'drywall':
      return '25% devor + 50% shift';
    case 'ceiling':
      return 'Jami shift maydoni (m²)';
    case 'tiling':
      return 'Nam pol + 70% nam devor';
    case 'laminate':
      return 'Quruq xona pollari (m²)';
    case 'electrical':
      return 'Taxminiy nuqtalar (0.35 / m²)';
    case 'plumbing':
      return 'Nam xonalar × 3 nuqta';
    case 'doors':
      return 'Xonalardagi eshiklar soni';
    default:
      return 'Qo‘lda kiritiladi';
  }
}

export function calculateSmartHouseReport(
  estimate: SmartHouseEstimate,
  catalog: CatalogProduct[]
): ComputedHouseReport {
  const roomMetrics = estimate.rooms.map(computeRoomMetrics);
  const warnings: string[] = [];
  const antiDoubleCountNotes: string[] = [];

  const totals = roomMetrics.reduce(
    (acc, rm) => {
      acc.floorArea += rm.floorArea;
      acc.wallArea += rm.wallArea;
      acc.ceilingArea += rm.ceilingArea;
      acc.totalPerimeter += rm.perimeter;
      acc.totalDoors += safePos(rm.room.doorsCount);
      acc.totalWindows += safePos(rm.room.windowsCount);
      if (rm.room.isWetRoom) {
        acc.wetFloorArea += rm.floorArea;
        acc.wetWallArea += rm.wallArea;
        acc.wetRoomsCount += 1;
      } else {
        acc.dryFloorArea += rm.floorArea;
        acc.dryWallArea += rm.wallArea;
      }
      return acc;
    },
    {
      floorArea: 0,
      wallArea: 0,
      ceilingArea: 0,
      wetFloorArea: 0,
      dryFloorArea: 0,
      wetWallArea: 0,
      dryWallArea: 0,
      totalDoors: 0,
      totalWindows: 0,
      totalPerimeter: 0,
      wetRoomsCount: 0,
    }
  );

  if (totals.floorArea <= 0) {
    warnings.push('Xonalar maydoni 0 ga teng. 2-qadamda xona o‘lchamlarini kiriting.');
  }
  if (estimate.selectedWorks.length === 0) {
    warnings.push('Hech qanday ta’mirlash ishi tanlanmagan. 3-qadamda ishlarni belgilang.');
  }
  for (const rm of roomMetrics) {
    if (rm.openingsArea > rm.grossWallArea && rm.room.manualWallArea === undefined) {
      warnings.push(`“${rm.room.name}” xonasida eshik va deraza maydoni devordan katta (${rm.openingsArea.toFixed(1)} > ${rm.grossWallArea.toFixed(1)} m²).`);
    }
  }

  const hasWork = (k: RenovationWorkKey) => estimate.selectedWorks.includes(k);
  const materials: ComputedMaterialLine[] = [];

  const pushRule = (opts: {
    ruleKey: string;
    workKey: RenovationWorkKey;
    defaultProductId: string;
    fallbackCategory: SmartEstimatorCategory;
    netQtyRaw: number;
    defaultWaste: number;
    formula: string;
    assumption: string;
    defaultRate: number;
    coverageRate?: number;
    discrete?: boolean;
    warning?: string;
  }) => {
    const ov = estimate.ruleOverrides[opts.ruleKey] ?? {};
    const defaultProd = catalog.find((p) => p.id === opts.defaultProductId);
    const product = pickProduct(catalog, ov.selectedProductId, opts.defaultProductId, opts.fallbackCategory);
    if (!product) return;
    if (opts.netQtyRaw <= 0) return;

    const unitMismatch =
      defaultProd &&
      product.id !== defaultProd.id &&
      product.unit.toLowerCase() !== defaultProd.unit.toLowerCase();
    const rowWarning = unitMismatch
      ? `Diqqat: tanlangan mahsulot birligi (${product.unit}) standart birlikdan (${defaultProd.unit}) farq qiladi — miqdorni tekshiring!`
      : opts.warning;
    if (unitMismatch) {
      warnings.push(`“${product.name} (${product.brand})”: ${rowWarning}`);
    }

    const wastePercent = ov.wastePercent !== undefined ? safePos(ov.wastePercent) : opts.defaultWaste;
    const netQty = Number(opts.netQtyRaw.toFixed(2));
    const wasteQtyRaw = opts.netQtyRaw * (wastePercent / 100);
    const totalRaw = opts.netQtyRaw + wasteQtyRaw;
    const totalQuantity = opts.discrete === false ? Number(totalRaw.toFixed(1)) : Math.ceil(totalRaw);
    const wasteQuantity = Number((totalQuantity - netQty).toFixed(2));

    const unitPrice = safePos(product.price);
    const netCost = Math.round(netQty * unitPrice);
    const totalCost = Math.round(totalQuantity * unitPrice);
    const wasteCost = Math.max(0, totalCost - netCost);
    const outdated = isPriceOutdated(product.updatedAt);

    if (outdated) {
      warnings.push(`“${product.name} (${product.brand})” narxi 30 kundan eski (${product.updatedAt}). Yangilang!`);
    }

    materials.push({
      id: `ml_${opts.ruleKey}`,
      ruleKey: opts.ruleKey,
      productId: product.id,
      name: product.name,
      brand: product.brand,
      category: product.category,
      workKey: opts.workKey,
      stageLabel: stageForWork(opts.workKey),
      unit: product.unit,
      netQuantity: netQty,
      wastePercent,
      wasteQuantity,
      totalQuantity,
      unitPrice,
      netCost,
      wasteCost,
      totalCost,
      formula: opts.formula,
      assumption: opts.assumption,
      consumptionRate: ov.consumptionRate ?? product.consumptionRate ?? opts.defaultRate,
      coverageRate: ov.coverageRate ?? product.coverageRate ?? opts.coverageRate,
      priceUpdatedAt: product.updatedAt,
      isOutdatedPrice: outdated,
      warning: rowWarning,
    });
  };

  // --- A. BASIC CONSTRUCTION (Optional: Concrete, Brick walls, Reinforcement) ---
  const concreteVol = safePos(estimate.extras.concreteVolumeM3);
  if (concreteVol > 0) {
    const useReadyMix = estimate.extras.useReadyMixConcrete !== false;
    if (useReadyMix) {
      pushRule({
        ruleKey: 'basic_concrete_ready',
        workKey: 'custom',
        defaultProductId: 'cat_concrete',
        fallbackCategory: 'basic',
        netQtyRaw: concreteVol,
        defaultWaste: 5,
        formula: `${concreteVol.toFixed(2)} m³ tayyor beton`,
        assumption: 'Zavoddan keltiriladigan tayyor beton (M250). Sement, qum va shag‘al alohida qo‘shilmaydi.',
        defaultRate: 1,
        discrete: false,
      });
      antiDoubleCountNotes.push('Beton ishlari uchun tayyor beton tanlandi — sement, qum va shag‘al ikki marta hisoblanmadi.');
    } else {
      pushRule({
        ruleKey: 'basic_concrete_cement',
        workKey: 'custom',
        defaultProductId: 'cat_cement_qizilqum',
        fallbackCategory: 'basic',
        netQtyRaw: (concreteVol * 350) / 50,
        defaultWaste: 8,
        formula: `(${concreteVol.toFixed(2)} m³ × 350 kg) / 50 kg`,
        assumption: 'M250 beton uchun taxminiy 350 kg sement / 1 m³.',
        defaultRate: 350,
      });
      pushRule({
        ruleKey: 'basic_concrete_sand',
        workKey: 'custom',
        defaultProductId: 'cat_sand',
        fallbackCategory: 'basic',
        netQtyRaw: concreteVol * 0.55,
        defaultWaste: 10,
        formula: `${concreteVol.toFixed(2)} m³ × 0.55 m³`,
        assumption: 'Yuvilgan daryo qumi (taxminiy ulush).',
        defaultRate: 0.55,
        discrete: false,
      });
      pushRule({
        ruleKey: 'basic_concrete_gravel',
        workKey: 'custom',
        defaultProductId: 'cat_gravel',
        fallbackCategory: 'basic',
        netQtyRaw: concreteVol * 0.85,
        defaultWaste: 10,
        formula: `${concreteVol.toFixed(2)} m³ × 0.85 m³`,
        assumption: 'Fraksiya 5–20 mm shag‘al (M250 tarkibi).',
        defaultRate: 0.85,
        discrete: false,
      });
      antiDoubleCountNotes.push('Beton joyida tayyorlanadi (sement + qum + shag‘al) — tayyor beton aralashmasi qo‘shilmadi.');
    }
  }

  const brickArea = safePos(estimate.extras.brickWallAreaM2);
  if (brickArea > 0) {
    // 1/2 brick partition ≈ 52 bricks per m²
    pushRule({
      ruleKey: 'basic_bricks',
      workKey: 'custom',
      defaultProductId: 'cat_brick',
      fallbackCategory: 'basic',
      netQtyRaw: brickArea * 52,
      defaultWaste: 7,
      formula: `${brickArea.toFixed(1)} m² × 52 dona/m²`,
      assumption: 'Yarim g‘isht qalinlikdagi pardevor (250×120×65 mm). Qalinroq devor uchun sarfni oshiring.',
      defaultRate: 52,
    });
    pushRule({
      ruleKey: 'basic_brick_cement',
      workKey: 'custom',
      defaultProductId: 'cat_cement_qizilqum',
      fallbackCategory: 'basic',
      netQtyRaw: (brickArea * 11) / 50,
      defaultWaste: 8,
      formula: `(${brickArea.toFixed(1)} m² × 11 kg) / 50 kg`,
      assumption: 'G‘isht terish qorishmasi uchun sement (1 m² ga ~0.03 m³ qorishma).',
      defaultRate: 11,
    });
    pushRule({
      ruleKey: 'basic_brick_sand',
      workKey: 'custom',
      defaultProductId: 'cat_sand',
      fallbackCategory: 'basic',
      netQtyRaw: brickArea * 0.03,
      defaultWaste: 10,
      formula: `${brickArea.toFixed(1)} m² × 0.03 m³`,
      assumption: 'G‘isht terish qorishmasi uchun qum.',
      defaultRate: 0.03,
      discrete: false,
    });
  }

  const rebarKg = safePos(estimate.extras.reinforcementKg);
  if (rebarKg > 0) {
    // Ø10 mm A500C ≈ 0.617 kg/m
    pushRule({
      ruleKey: 'basic_rebar',
      workKey: 'custom',
      defaultProductId: 'cat_rebar',
      fallbackCategory: 'basic',
      netQtyRaw: rebarKg / 0.617,
      defaultWaste: 10,
      formula: `${rebarKg.toFixed(1)} kg / 0.617 kg/m`,
      assumption: 'Ø10 mm A500C armatura (0.617 kg/m). Yuk ko‘taruvchi konstruksiya uchun muhandis-konstruktor loyihasini tasdiqlating.',
      defaultRate: 0.617,
    });
  }

  // --- FLOOR SCREED (Anti-Double-Counting: Ready Mix vs Cement+Sand+Gravel) ---
  if (hasWork('screed') && totals.floorArea > 0) {
    const screedThick = safePos(estimate.extras.screedThicknessMm, 45);
    if (estimate.extras.useReadyMixScreed) {
      const ov = estimate.ruleOverrides.screed_mix ?? {};
      const prod = pickProduct(catalog, ov.selectedProductId, 'cat_screed_mix', 'flooring');
      const rate = ov.consumptionRate ?? prod?.consumptionRate ?? 18;
      const bagKg = prod?.packageSize ?? 25;
      const netKg = totals.floorArea * (screedThick / 10) * rate;
      const netBags = netKg / bagKg;
      pushRule({
        ruleKey: 'screed_mix',
        workKey: 'screed',
        defaultProductId: 'cat_screed_mix',
        fallbackCategory: 'flooring',
        netQtyRaw: netBags,
        defaultWaste: 8,
        formula: `(${totals.floorArea.toFixed(1)} m² × (${screedThick}/10) × ${rate} kg) / ${bagKg} kg`,
        assumption: 'Tayyor styajka aralashmasi tanlangani uchun sement va qum alohida qo‘shilmaydi.',
        defaultRate: rate,
      });
      antiDoubleCountNotes.push('Styajka uchun tayyor aralashma ishlatilmoqda — sement, qum va shag‘al ikki marta hisoblanmadi.');
    } else {
      const volM3 = totals.floorArea * (screedThick / 1000);
      const cementBags = (volM3 * 310) / 50; // ~310 kg M400 per m3 M200 screed
      const sandM3 = volM3 * 0.72;
      pushRule({
        ruleKey: 'screed_cement',
        workKey: 'screed',
        defaultProductId: 'cat_cement_qizilqum',
        fallbackCategory: 'basic',
        netQtyRaw: cementBags,
        defaultWaste: 10,
        formula: `(${volM3.toFixed(2)} m³ × 310 kg) / 50 kg`,
        assumption: 'Qo‘lda tayyorlanadigan M200 styajka (taxminiy 1:3 nisbat).',
        defaultRate: 310,
      });
      pushRule({
        ruleKey: 'screed_sand',
        workKey: 'screed',
        defaultProductId: 'cat_sand',
        fallbackCategory: 'basic',
        netQtyRaw: sandM3,
        defaultWaste: 12,
        formula: `${volM3.toFixed(2)} m³ × 0.72`,
        assumption: 'Yuvilgan daryo qumi (m³), namlik va zichlanish hisobga olingan.',
        defaultRate: 0.72,
        discrete: false,
      });
      antiDoubleCountNotes.push('Styajka uchun sement+qum tanlandi — tayyor styajka aralashmasi o‘chirilgan.');
    }
  }

  // --- PLASTERING ---
  let primerAreaApplied = false;
  if (hasWork('plastering') && totals.wallArea > 0) {
    const ov = estimate.ruleOverrides.wall_plaster ?? {};
    const prod = pickProduct(catalog, ov.selectedProductId, 'cat_plaster_knauf', 'wall_ceiling');
    const thick = ov.thicknessMm ?? safePos(estimate.extras.plasterThicknessMm, 15);
    const rate = ov.consumptionRate ?? prod?.consumptionRate ?? 8.5;
    const bagKg = prod?.packageSize ?? 30;
    const netBags = (totals.wallArea * (thick / 10) * rate) / bagKg;

    pushRule({
      ruleKey: 'wall_plaster',
      workKey: 'plastering',
      defaultProductId: 'cat_plaster_knauf',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: netBags,
      defaultWaste: 10,
      formula: `(${totals.wallArea.toFixed(1)} m² × (${thick}/10) × ${rate} kg) / ${bagKg} kg`,
      assumption: `O‘rtacha suvoq qalinligi ${thick} mm. Notekis devorlarda sarf 15–25% oshishi mumkin.`,
      defaultRate: rate,
    });

    pushRule({
      ruleKey: 'plaster_gypsum_fix',
      workKey: 'plastering',
      defaultProductId: 'cat_gypsum',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: Math.max(1, totals.wallArea / 45),
      defaultWaste: 5,
      formula: `S_devor / 45 m²`,
      assumption: 'Mayak o‘rnatish va kichik teshiklarni yopish uchun qurilish gipsi.',
      defaultRate: 0.5,
    });

    // Base primer before plaster
    const prOv = estimate.ruleOverrides.primer_base ?? {};
    const prProd = pickProduct(catalog, prOv.selectedProductId, 'cat_primer_wall', 'wall_ceiling');
    const prRate = prOv.consumptionRate ?? prProd?.consumptionRate ?? 0.15;
    const canSize = prProd?.packageSize ?? 10;
    pushRule({
      ruleKey: 'primer_base',
      workKey: 'plastering',
      defaultProductId: 'cat_primer_wall',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: (totals.wallArea * prRate) / canSize,
      defaultWaste: 10,
      formula: `(${totals.wallArea.toFixed(1)} m² × ${prRate} l/m²) / ${canSize} l`,
      assumption: 'Suvoq oldi chuqur singuvchi gruntovka.',
      defaultRate: prRate,
    });
    primerAreaApplied = true;
  }

  // --- LEVELING (PUTTY) ---
  if (hasWork('leveling') && totals.wallArea > 0) {
    const ov = estimate.ruleOverrides.wall_putty ?? {};
    const prod = pickProduct(catalog, ov.selectedProductId, 'cat_putty', 'wall_ceiling');
    const thick = ov.thicknessMm ?? 2;
    const rate = ov.consumptionRate ?? prod?.consumptionRate ?? 1.2;
    const bagKg = prod?.packageSize ?? 20;
    const netBags = (totals.wallArea * thick * rate) / bagKg;
    pushRule({
      ruleKey: 'wall_putty',
      workKey: 'leveling',
      defaultProductId: 'cat_putty',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: netBags,
      defaultWaste: 10,
      formula: `(${totals.wallArea.toFixed(1)} m² × ${thick} mm × ${rate} kg) / ${bagKg} kg`,
      assumption: `${thick} mm o‘rtacha qatlamli finish shpaklyovka (B va D toifalari uchun bir marta hisoblanadi).`,
      defaultRate: rate,
    });
    if (hasWork('painting')) {
      antiDoubleCountNotes.push('Shpaklyovka tekislash bosqichida kiritilgani uchun bo‘yash bo‘limida ikki marta qo‘shilmadi.');
    }
  }

  // --- DRYWALL & CEILING ---
  const drywallArea =
    (hasWork('drywall') ? totals.wallArea * 0.25 : 0) +
    (hasWork('ceiling') ? totals.ceilingArea : 0);

  if (drywallArea > 0) {
    const gklOv = estimate.ruleOverrides.drywall_sheet ?? {};
    const gklProd = pickProduct(catalog, gklOv.selectedProductId, 'cat_drywall', 'wall_ceiling');
    const cov = gklOv.coverageRate ?? gklProd?.coverageRate ?? 3;
    pushRule({
      ruleKey: 'drywall_sheet',
      workKey: hasWork('ceiling') ? 'ceiling' : 'drywall',
      defaultProductId: 'cat_drywall',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: drywallArea / cov,
      defaultWaste: 12,
      formula: `${drywallArea.toFixed(1)} m² / ${cov} m² (1 list)`,
      assumption: hasWork('drywall')
        ? 'Shift to‘liq + devorlarning ~25% qismi gipsokarton deb olingan (o‘zgartirish mumkin).'
        : 'Bir qavatli tekis gipsokarton shift.',
      defaultRate: 1,
      coverageRate: cov,
    });

    pushRule({
      ruleKey: 'metal_profile',
      workKey: hasWork('ceiling') ? 'ceiling' : 'drywall',
      defaultProductId: 'cat_metal_profile',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: (drywallArea * 2.2) / 3,
      defaultWaste: 10,
      formula: `(${drywallArea.toFixed(1)} m² × 2.2 m) / 3 m`,
      assumption: 'UD/CD karkas profillar (60 sm qadam).',
      defaultRate: 2.2,
    });

    pushRule({
      ruleKey: 'drywall_screws',
      workKey: hasWork('ceiling') ? 'ceiling' : 'drywall',
      defaultProductId: 'cat_drywall_screws',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: (drywallArea * 22) / 1000,
      defaultWaste: 10,
      formula: `(${drywallArea.toFixed(1)} m² × 22 dona) / 1000`,
      assumption: '20–25 dona samorez har 1 m² GKL ga.',
      defaultRate: 22,
    });

    pushRule({
      ruleKey: 'joint_tape',
      workKey: hasWork('ceiling') ? 'ceiling' : 'drywall',
      defaultProductId: 'cat_joint_tape',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: (drywallArea * 1.2) / 90,
      defaultWaste: 10,
      formula: `(${drywallArea.toFixed(1)} m² × 1.2 m) / 90 m`,
      assumption: 'List choklarini yorilishdan himoyalash lentasi.',
      defaultRate: 1.2,
    });
  }

  // --- TILING ---
  const tileArea = totals.wetFloorArea + totals.wetWallArea * 0.7;
  if (hasWork('tiling') && tileArea > 0) {
    pushRule({
      ruleKey: 'tile_ceramic',
      workKey: 'tiling',
      defaultProductId: 'cat_ceramic_tile',
      fallbackCategory: 'flooring',
      netQtyRaw: totals.wetWallArea * 0.7,
      defaultWaste: 12,
      formula: `Nam xona devorlari (${totals.wetWallArea.toFixed(1)} m²) × 70%`,
      assumption: 'Hammom/oshxona devor kafeli. Qayta o‘lchab aniq kiriting.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'tile_porcelain',
      workKey: 'tiling',
      defaultProductId: 'cat_porcelain_tile',
      fallbackCategory: 'flooring',
      netQtyRaw: totals.wetFloorArea,
      defaultWaste: 12,
      formula: `Nam xona pollari = ${totals.wetFloorArea.toFixed(1)} m²`,
      assumption: 'Diagonal terishda zaxirani 15–20% ga oshiring.',
      defaultRate: 1,
    });

    const glueOv = estimate.ruleOverrides.tile_adhesive ?? {};
    const glueProd = pickProduct(catalog, glueOv.selectedProductId, 'cat_tile_adhesive', 'flooring');
    const glueRate = glueOv.consumptionRate ?? glueProd?.consumptionRate ?? 5;
    const glueBag = glueProd?.packageSize ?? 25;
    pushRule({
      ruleKey: 'tile_adhesive',
      workKey: 'tiling',
      defaultProductId: 'cat_tile_adhesive',
      fallbackCategory: 'flooring',
      netQtyRaw: (tileArea * glueRate) / glueBag,
      defaultWaste: 10,
      formula: `(${tileArea.toFixed(1)} m² × ${glueRate} kg/m²) / ${glueBag} kg`,
      assumption: '8–10 mm tishli shpatel bilan o‘rtacha kley sarfi.',
      defaultRate: glueRate,
    });

    const grOv = estimate.ruleOverrides.tile_grout ?? {};
    const grProd = pickProduct(catalog, grOv.selectedProductId, 'cat_grout', 'flooring');
    const grRate = grOv.consumptionRate ?? grProd?.consumptionRate ?? 0.4;
    const grPack = grProd?.packageSize ?? 2;
    pushRule({
      ruleKey: 'tile_grout',
      workKey: 'tiling',
      defaultProductId: 'cat_grout',
      fallbackCategory: 'flooring',
      netQtyRaw: (tileArea * grRate) / grPack,
      defaultWaste: 10,
      formula: `(${tileArea.toFixed(1)} m² × ${grRate} kg/m²) / ${grPack} kg`,
      assumption: 'Chok kengligi 2–3 mm deb hisoblangan.',
      defaultRate: grRate,
    });
  }

  // --- LAMINATE ---
  if (hasWork('laminate') && totals.dryFloorArea > 0) {
    pushRule({
      ruleKey: 'laminate_floor',
      workKey: 'laminate',
      defaultProductId: 'cat_laminate_tarkett',
      fallbackCategory: 'flooring',
      netQtyRaw: totals.dryFloorArea,
      defaultWaste: 10,
      formula: `Quruq xona pollari = ${totals.dryFloorArea.toFixed(1)} m²`,
      assumption: 'To‘g‘ri yo‘nalishda terish 7–10%, diagonal 12–15%.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'laminate_underlay',
      workKey: 'laminate',
      defaultProductId: 'cat_underlay',
      fallbackCategory: 'flooring',
      netQtyRaw: totals.dryFloorArea,
      defaultWaste: 5,
      formula: `${totals.dryFloorArea.toFixed(1)} m²`,
      assumption: '3 mm ostki qatlam (podlojka).',
      defaultRate: 1,
    });
    const effPerim = Math.max(0, totals.totalPerimeter - totals.totalDoors * 0.9);
    pushRule({
      ruleKey: 'floor_skirting',
      workKey: 'laminate',
      defaultProductId: 'cat_skirting',
      fallbackCategory: 'flooring',
      netQtyRaw: effPerim / 2.5,
      defaultWaste: 10,
      formula: `(${effPerim.toFixed(1)} m perimetr) / 2.5 m`,
      assumption: 'Eshik kengliklari (0.9 m) perimetrdan ayirilgan.',
      defaultRate: 1,
    });
  }

  // --- WALLPAPER ---
  if (hasWork('wallpaper') && totals.dryWallArea > 0) {
    const wpArea = hasWork('painting') ? totals.dryWallArea * 0.5 : totals.dryWallArea;
    const wpOv = estimate.ruleOverrides.wallpaper_rolls ?? {};
    const wpProd = pickProduct(catalog, wpOv.selectedProductId, 'cat_wallpaper', 'painting');
    const cov = wpOv.coverageRate ?? wpProd?.coverageRate ?? 9.5;
    pushRule({
      ruleKey: 'wallpaper_rolls',
      workKey: 'wallpaper',
      defaultProductId: 'cat_wallpaper',
      fallbackCategory: 'painting',
      netQtyRaw: wpArea / cov,
      defaultWaste: 12,
      formula: `${wpArea.toFixed(1)} m² / ${cov} m² (1 rulon)`,
      assumption: hasWork('painting')
        ? 'Bo‘yash ham tanlangani uchun quruq devorlarning 50% qismi oboy deb olindi (ikki marta hisoblamaslik uchun).'
        : 'Barcha quruq xona devorlari uchun.',
      defaultRate: 1,
      coverageRate: cov,
    });
    if (hasWork('painting')) {
      antiDoubleCountNotes.push('Oboy va bo‘yash birga tanlandi — quruq devorlar 50/50 taqsimlandi (ikki marta hisoblanmadi).');
    }
  }

  // --- PAINTING ---
  if (hasWork('painting') && totals.dryWallArea > 0) {
    const wallPaintArea = hasWork('wallpaper') ? totals.dryWallArea * 0.5 : totals.dryWallArea;
    const paintArea = wallPaintArea + (hasWork('ceiling') ? totals.ceilingArea : 0);
    const ptOv = estimate.ruleOverrides.interior_paint ?? {};
    const ptProd = pickProduct(catalog, ptOv.selectedProductId, 'cat_paint_tikkurila', 'painting');
    const coats = ptOv.coats ?? Math.max(1, safePos(estimate.extras.paintCoats, 2));
    const cov = ptOv.coverageRate ?? ptProd?.coverageRate ?? 10;
    const bucketL = ptProd?.packageSize ?? 9;
    const netLiters = (paintArea * coats) / cov;
    pushRule({
      ruleKey: 'interior_paint',
      workKey: 'painting',
      defaultProductId: 'cat_paint_tikkurila',
      fallbackCategory: 'painting',
      netQtyRaw: netLiters / bucketL,
      defaultWaste: 10,
      formula: `(${paintArea.toFixed(1)} m² × ${coats} qatlam / ${cov} m²/l) / ${bucketL} l`,
      assumption: `${coats} qatlam ichki bo‘yoq. Sirt rangiga qarab 3-qatlam kerak bo‘lishi mumkin.`,
      defaultRate: 1 / cov,
      coverageRate: cov,
    });
    if (!primerAreaApplied) {
      pushRule({
        ruleKey: 'paint_primer',
        workKey: 'painting',
        defaultProductId: 'cat_primer_wall',
        fallbackCategory: 'wall_ceiling',
        netQtyRaw: (paintArea * 0.14) / 10,
        defaultWaste: 10,
        formula: `(${paintArea.toFixed(1)} m² × 0.14 l/m²) / 10 l`,
        assumption: 'Bo‘yashdan oldingi gruntovka (suvoq tanlanmagani uchun qo‘shildi).',
        defaultRate: 0.14,
      });
    } else {
      antiDoubleCountNotes.push('Suvoq bosqichida gruntovka qo‘shilgani uchun bo‘yashda to‘liq qayta qo‘shilmadi.');
    }

    pushRule({
      ruleKey: 'paint_tools',
      workKey: 'painting',
      defaultProductId: 'cat_paint_tools',
      fallbackCategory: 'painting',
      netQtyRaw: Math.max(1, paintArea / 50),
      defaultWaste: 0,
      formula: `⌈${paintArea.toFixed(1)} m² / 50⌉`,
      assumption: 'Har 50 m² ga 1 ta valik/cho‘tka/skotch to‘plami.',
      defaultRate: 1,
    });
  }

  // --- EXTERIOR (FACADE) PAINT ---
  const extPaintArea = safePos(estimate.extras.exteriorPaintAreaM2);
  if (extPaintArea > 0) {
    const extOv = estimate.ruleOverrides.exterior_paint ?? {};
    const extProd = pickProduct(catalog, extOv.selectedProductId, 'cat_paint_exterior', 'painting');
    const coats = extOv.coats ?? 2;
    const cov = extOv.coverageRate ?? extProd?.coverageRate ?? 7.5;
    const bucketL = extProd?.packageSize ?? 9;
    pushRule({
      ruleKey: 'exterior_paint',
      workKey: 'painting',
      defaultProductId: 'cat_paint_exterior',
      fallbackCategory: 'painting',
      netQtyRaw: ((extPaintArea * coats) / cov) / bucketL,
      defaultWaste: 10,
      formula: `(${extPaintArea.toFixed(1)} m² × ${coats} qatlam / ${cov} m²/l) / ${bucketL} l`,
      assumption: 'Tashqi (fasad) bo‘yoq uchun 2 qatlam. G‘adir-budir suvoqda sarf oshishi mumkin.',
      defaultRate: 1 / cov,
      coverageRate: cov,
    });
  }

  // --- ELECTRICAL ---
  if (hasWork('electrical') && totals.floorArea > 0) {
    const roomsCount = Math.max(1, estimate.rooms.length);
    const socketsCount = Math.max(4, Math.round(totals.floorArea * 0.25));
    const switchesCount = Math.max(2, roomsCount);
    const cableMeters = totals.floorArea * 3.8;
    pushRule({
      ruleKey: 'elec_cable',
      workKey: 'electrical',
      defaultProductId: 'cat_cable',
      fallbackCategory: 'electrical',
      netQtyRaw: cableMeters,
      defaultWaste: 15,
      formula: `${totals.floorArea.toFixed(1)} m² × 3.8 m`,
      assumption: 'Loyihasiz taxminiy sarf (rozetka + yoritish liniyalari).',
      defaultRate: 3.8,
    });
    pushRule({
      ruleKey: 'elec_conduit',
      workKey: 'electrical',
      defaultProductId: 'cat_conduit',
      fallbackCategory: 'electrical',
      netQtyRaw: cableMeters * 0.85,
      defaultWaste: 10,
      formula: `Kabel uzunligi × 0.85`,
      assumption: 'Shift/shtroba ichidagi himoya gofrasi.',
      defaultRate: 0.85,
    });
    pushRule({
      ruleKey: 'elec_sockets',
      workKey: 'electrical',
      defaultProductId: 'cat_socket',
      fallbackCategory: 'electrical',
      netQtyRaw: socketsCount,
      defaultWaste: 5,
      formula: `⌊${totals.floorArea.toFixed(1)} × 0.25⌋`,
      assumption: 'O‘rtacha har 4 m² ga 1 rozetka nuqtasi.',
      defaultRate: 0.25,
    });
    pushRule({
      ruleKey: 'elec_switches',
      workKey: 'electrical',
      defaultProductId: 'cat_switch',
      fallbackCategory: 'electrical',
      netQtyRaw: switchesCount,
      defaultWaste: 0,
      formula: `Xonalar soni = ${roomsCount}`,
      assumption: 'Har xonaga kamida 1 ta vklyuchatel.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'elec_boxes',
      workKey: 'electrical',
      defaultProductId: 'cat_junction_box',
      fallbackCategory: 'electrical',
      netQtyRaw: socketsCount + switchesCount + roomsCount,
      defaultWaste: 5,
      formula: `Rozetka + vklyuchatel + taqsimlash qutilari`,
      assumption: 'Podrozetnik va raspredelitel qutilari.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'elec_breakers',
      workKey: 'electrical',
      defaultProductId: 'cat_breaker',
      fallbackCategory: 'electrical',
      netQtyRaw: Math.max(4, Math.ceil(roomsCount * 1.6)),
      defaultWaste: 0,
      formula: `⌈${roomsCount} xona × 1.6⌉`,
      assumption: 'Har liniya uchun alohida himoya avtomati.',
      defaultRate: 1.6,
    });
  }

  // --- PLUMBING ---
  if (hasWork('plumbing') && totals.wetRoomsCount > 0) {
    const wetCount = totals.wetRoomsCount;
    pushRule({
      ruleKey: 'plumb_water',
      workKey: 'plumbing',
      defaultProductId: 'cat_water_pipe',
      fallbackCategory: 'plumbing',
      netQtyRaw: wetCount * 14,
      defaultWaste: 15,
      formula: `${wetCount} nam xona × 14 m`,
      assumption: 'Issiq + sovuq suv tarmog‘i (taxminiy uzunlik).',
      defaultRate: 14,
    });
    pushRule({
      ruleKey: 'plumb_drain',
      workKey: 'plumbing',
      defaultProductId: 'cat_drain_pipe',
      fallbackCategory: 'plumbing',
      netQtyRaw: wetCount * 7,
      defaultWaste: 12,
      formula: `${wetCount} nam xona × 7 m`,
      assumption: 'Stroyakdan jihozlargacha oqava quvur.',
      defaultRate: 7,
    });
    pushRule({
      ruleKey: 'plumb_fittings',
      workKey: 'plumbing',
      defaultProductId: 'cat_fittings',
      fallbackCategory: 'plumbing',
      netQtyRaw: wetCount,
      defaultWaste: 0,
      formula: `Nam xonalar = ${wetCount} to‘plam`,
      assumption: 'Tirsak, mufta, kran va kollektor ulanishlari.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'plumb_faucets',
      workKey: 'plumbing',
      defaultProductId: 'cat_faucet',
      fallbackCategory: 'plumbing',
      netQtyRaw: wetCount,
      defaultWaste: 0,
      formula: `Nam xonalar = ${wetCount} dona`,
      assumption: 'Har nam xonaga 1 ta asosiy smesitel.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'plumb_siphons',
      workKey: 'plumbing',
      defaultProductId: 'cat_siphon',
      fallbackCategory: 'plumbing',
      netQtyRaw: wetCount,
      defaultWaste: 0,
      formula: `Nam xonalar = ${wetCount} dona`,
      assumption: 'Rakovina/moyka uchun sifonlar.',
      defaultRate: 1,
    });
    pushRule({
      ruleKey: 'plumb_fixtures',
      workKey: 'plumbing',
      defaultProductId: 'cat_bathroom_fixture',
      fallbackCategory: 'plumbing',
      netQtyRaw: 1,
      defaultWaste: 0,
      formula: `1 bazaviy to‘plam`,
      assumption: 'Unitaz/rakovina bazaviy to‘plam (oshirilishi mumkin).',
      defaultRate: 1,
    });
  }

  // --- DOORS ---
  if (hasWork('doors') && totals.totalDoors > 0) {
    pushRule({
      ruleKey: 'interior_doors',
      workKey: 'doors',
      defaultProductId: 'cat_door_set',
      fallbackCategory: 'wall_ceiling',
      netQtyRaw: totals.totalDoors,
      defaultWaste: 0,
      formula: `Jami eshiklar soni = ${totals.totalDoors} dona`,
      assumption: 'Xonalardagi eshiklar soni bo‘yicha (kirish eshigi alohida tekshirilsin).',
      defaultRate: 1,
    });
  }

  // --- CUSTOM USER MATERIALS ---
  for (const cm of estimate.customMaterials) {
    const netQty = safePos(cm.quantity);
    const wastePercent = safePos(cm.wastePercent);
    const totalQuantity = Number((netQty * (1 + wastePercent / 100)).toFixed(2));
    const unitPrice = safePos(cm.unitPrice);
    const netCost = Math.round(netQty * unitPrice);
    const totalCost = Math.round(totalQuantity * unitPrice);
    materials.push({
      id: `custom_${cm.id}`,
      ruleKey: `custom_${cm.id}`,
      name: cm.name,
      brand: 'Maxsus',
      category: cm.category,
      workKey: 'custom',
      stageLabel: 'Maxsus materiallar',
      unit: cm.unit,
      netQuantity: netQty,
      wastePercent,
      wasteQuantity: Number((totalQuantity - netQty).toFixed(2)),
      totalQuantity,
      unitPrice,
      netCost,
      wasteCost: Math.max(0, totalCost - netCost),
      totalCost,
      formula: `${netQty} × (1 + ${wastePercent}%)`,
      assumption: cm.note || 'Foydalanuvchi kiritgan maxsus material.',
      consumptionRate: 1,
      isOutdatedPrice: false,
      isCustom: true,
    });
  }

  // --- LABOR LINES ---
  const laborLines = estimate.laborItems
    .filter((item) => item.enabled && hasWork(item.workKey))
    .map((item) => {
      const qty = item.autoQuantity
        ? getAutoLaborQuantity(item.workKey, totals, estimate.selectedWorks)
        : safePos(item.quantity);
      const rate = safePos(item.unitRate);
      const total = item.pricingMode === 'fixed' ? Math.round(rate) : Math.round(qty * rate);
      return {
        id: item.id,
        workKey: item.workKey,
        title: item.title,
        stageLabel: stageForWork(item.workKey),
        pricingMode: item.pricingMode,
        quantity: item.pricingMode === 'fixed' ? 1 : qty,
        unitRate: rate,
        total,
      };
    });

  // --- SUMMARIES ---
  const totalMaterialNetCost = materials.reduce((s, m) => s + m.netCost, 0);
  const totalWasteCost = materials.reduce((s, m) => s + m.wasteCost, 0);
  const totalMaterialCost = materials.reduce((s, m) => s + m.totalCost, 0);
  const totalLaborCost = laborLines.reduce((s, l) => s + l.total, 0);
  const customWorksCost = estimate.customWorks.reduce((s, cw) => s + safePos(cw.cost), 0);

  const deliveryCost = safePos(estimate.extras.deliveryCost);
  const equipmentRental = safePos(estimate.extras.equipmentRental);
  const additionalExpenses = safePos(estimate.extras.additionalExpenses);
  const discount = safePos(estimate.extras.discount);
  const contingencyPercent = Math.min(35, safePos(estimate.extras.contingencyPercent));

  const subTotalBeforeReserve = Math.max(
    0,
    totalMaterialCost + totalLaborCost + customWorksCost + deliveryCost + equipmentRental + additionalExpenses - discount
  );
  const contingencyCost = Math.round(subTotalBeforeReserve * (contingencyPercent / 100));
  const grandTotal = subTotalBeforeReserve + contingencyCost;
  const effectiveArea = estimate.property.totalAreaManual > 0 ? estimate.property.totalAreaManual : totals.floorArea;
  const costPerM2 = effectiveArea > 0 ? Math.round(grandTotal / effectiveArea) : 0;

  // Per category (ordered A–F)
  const catOrder: SmartEstimatorCategory[] = ['basic', 'wall_ceiling', 'flooring', 'painting', 'electrical', 'plumbing'];
  const catMap = new Map<SmartEstimatorCategory, number>();
  for (const m of materials) {
    catMap.set(m.category, (catMap.get(m.category) ?? 0) + m.totalCost);
  }
  const perCategory = catOrder
    .filter((category) => (catMap.get(category) ?? 0) > 0)
    .map((category) => ({
      category,
      materialCost: catMap.get(category) ?? 0,
    }));

  // Per stage
  const stageMap = new Map<string, { materialCost: number; laborCost: number }>();
  for (const m of materials) {
    const cur = stageMap.get(m.stageLabel) ?? { materialCost: 0, laborCost: 0 };
    cur.materialCost += m.totalCost;
    stageMap.set(m.stageLabel, cur);
  }
  for (const l of laborLines) {
    const cur = stageMap.get(l.stageLabel) ?? { materialCost: 0, laborCost: 0 };
    cur.laborCost += l.total;
    stageMap.set(l.stageLabel, cur);
  }
  const perStage = Array.from(stageMap.entries()).map(([stageLabel, vals]) => ({
    stageLabel,
    materialCost: vals.materialCost,
    laborCost: vals.laborCost,
    total: vals.materialCost + vals.laborCost,
  }));

  // Per room (proportional weighted by floor area & wet room boost)
  const totalWeight = roomMetrics.reduce(
    (s, rm) => s + rm.floorArea * (rm.room.isWetRoom ? 1.45 : 1),
    0
  );
  const perRoom = roomMetrics.map((rm) => {
    const weight = rm.floorArea * (rm.room.isWetRoom ? 1.45 : 1);
    const share = totalWeight > 0 ? weight / totalWeight : 0;
    return {
      roomId: rm.room.id,
      roomName: rm.room.name,
      floorArea: Number(rm.floorArea.toFixed(1)),
      estimatedCost: Math.round(grandTotal * share),
    };
  });

  return {
    roomMetrics,
    totals,
    materials,
    laborLines,
    warnings,
    antiDoubleCountNotes,
    summary: {
      totalMaterialPositions: materials.length,
      totalMaterialNetCost,
      totalWasteCost,
      totalMaterialCost,
      totalLaborCost,
      deliveryCost,
      equipmentRental,
      additionalExpenses,
      customWorksCost,
      discount,
      subTotalBeforeReserve,
      contingencyPercent,
      contingencyCost,
      grandTotal,
      costPerM2,
    },
    perCategory,
    perStage,
    perRoom,
  };
}

// Safe CSV helper (guards against CSV formula injection on export)
function csvEscape(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function exportCatalogToCSV(products: CatalogProduct[]): string {
  const header = ['name', 'category', 'brand', 'model', 'unit', 'price', 'supplier', 'updatedAt', 'notes'];
  const rows = products.map((p) =>
    [p.name, p.category, p.brand, p.model, p.unit, p.price, p.supplier, p.updatedAt, p.notes]
      .map(csvEscape)
      .join(',')
  );
  return [header.join(','), ...rows].join('\n');
}

export function parseCatalogCSV(csvText: string): Array<Omit<CatalogProduct, 'id' | 'priceHistory'>> {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const splitLine = (line: string): string[] => {
    const out: string[] = [];
    let cur = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        out.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    out.push(cur.trim());
    return out;
  };

  const validCats: SmartEstimatorCategory[] = ['basic', 'wall_ceiling', 'flooring', 'painting', 'electrical', 'plumbing'];
  const results: Array<Omit<CatalogProduct, 'id' | 'priceHistory'>> = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = splitLine(lines[i]);
    if (cols.length < 6) continue;
    const [name, categoryRaw, brand, model, unit, priceRaw, supplier, updatedAt, notes] = cols;
    const price = Number(String(priceRaw).replace(/[^\d.]/g, ''));
    if (!name || !Number.isFinite(price) || price < 0) continue;
    const category = validCats.includes(categoryRaw as SmartEstimatorCategory)
      ? (categoryRaw as SmartEstimatorCategory)
      : 'basic';
    results.push({
      name: name.slice(0, 120),
      category,
      brand: (brand || 'Standart').slice(0, 80),
      model: (model || '').slice(0, 80),
      unit: (unit || 'dona').slice(0, 24),
      price: Math.round(price),
      supplier: (supplier || '').slice(0, 120),
      updatedAt: /^\d{4}-\d{2}-\d{2}$/.test(updatedAt || '') ? updatedAt : new Date().toISOString().slice(0, 10),
      notes: (notes || '').slice(0, 300),
    });
  }
  return results;
}
