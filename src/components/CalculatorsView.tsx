import React, { useMemo, useState } from 'react';
import { ArrowRight, Info, RotateCcw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PendingEstimateMaterial } from '../types';
import { formatNumber, formatUZS } from '../utils/format';

type CalcId =
  | 'floor'
  | 'wall'
  | 'ceiling'
  | 'tile'
  | 'paint'
  | 'plaster'
  | 'wallpaper'
  | 'flooring'
  | 'concrete'
  | 'general';

const CALC_TABS: { id: CalcId; label: string }[] = [
  { id: 'floor', label: 'Pol yuzasi' },
  { id: 'wall', label: 'Devor yuzasi' },
  { id: 'ceiling', label: 'Shift yuzasi' },
  { id: 'tile', label: 'Kafel' },
  { id: 'paint', label: 'Bo‘yoq' },
  { id: 'plaster', label: 'Suvoq' },
  { id: 'wallpaper', label: 'Oboy' },
  { id: 'flooring', label: 'Pol qoplama' },
  { id: 'concrete', label: 'Beton hajmi' },
  { id: 'general', label: 'Umumiy smeta' },
];

interface CalcResult {
  formula: string;
  netLabel: string;
  netValue: string;
  wasteLabel: string;
  wasteValue: string;
  totalLabel: string;
  totalValue: string;
  breakdown: { label: string; value: string }[];
  assumptions: string;
  estimateItems: PendingEstimateMaterial[];
}

function num(v: string, fallback = 0): number {
  const parsed = Number(v);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function CalculatorsView() {
  const { db, queueMaterialsForEstimate } = useStore();
  const [active, setActive] = useState<CalcId>('tile');

  // Shared room & openings state
  const [length, setLength] = useState('5');
  const [width, setWidth] = useState('4');
  const [height, setHeight] = useState('2.8');
  const [doorsCount, setDoorsCount] = useState('1');
  const [doorArea, setDoorArea] = useState('1.8');
  const [windowsCount, setWindowsCount] = useState('1');
  const [windowArea, setWindowArea] = useState('2.1');
  const [wastePct, setWastePct] = useState(String(db.settings.defaultWastePercent || 10));

  // Tile
  const [tileW, setTileW] = useState('60'); // cm
  const [tileH, setTileH] = useState('60'); // cm
  const [tileTargetArea, setTileTargetArea] = useState('20');

  // Paint
  const [paintArea, setPaintArea] = useState('45');
  const [paintCoats, setPaintCoats] = useState('2');
  const [paintCoverage, setPaintCoverage] = useState('9'); // m2 per liter

  // Plaster
  const [plasterArea, setPlasterArea] = useState('45');
  const [plasterThickness, setPlasterThickness] = useState('15'); // mm
  const [plasterRate, setPlasterRate] = useState('8.5'); // kg per m2 per 10mm (gypsum approx)
  const [plasterBagKg, setPlasterBagKg] = useState('30');

  // Wallpaper
  const [wpRollW, setWpRollW] = useState('1.06'); // m
  const [wpRollL, setWpRollL] = useState('10.05'); // m
  const [wpRepeat, setWpRepeat] = useState('0.32'); // m

  // Flooring
  const [flPackCoverage, setFlPackCoverage] = useState('2.13'); // m2 per pack

  // Concrete
  const [concL, setConcL] = useState('6');
  const [concW, setConcW] = useState('4');
  const [concT, setConcT] = useState('0.15');
  const [concGrade, setConcGrade] = useState<'M200' | 'M250' | 'M300'>('M250');

  // General
  const [genPlasterThick, setGenPlasterThick] = useState('12');
  const [genTileFloor, setGenTileFloor] = useState(false);

  // Smart Estimator Pricing (UZS)
  const [laborRatePerUnit, setLaborRatePerUnit] = useState('85000');
  const [priceIndexPct, setPriceIndexPct] = useState('100');

  const resetInputs = () => {
    setLength('5');
    setWidth('4');
    setHeight('2.8');
    setDoorsCount('1');
    setDoorArea('1.8');
    setWindowsCount('1');
    setWindowArea('2.1');
    setWastePct(String(db.settings.defaultWastePercent || 10));
  };

  const result: CalcResult = useMemo(() => {
    const L = num(length);
    const W = num(width);
    const H = num(height);
    const dCount = num(doorsCount);
    const dArea = num(doorArea);
    const wCount = num(windowsCount);
    const wArea = num(windowArea);
    const waste = num(wastePct) / 100;

    const floorArea = L * W;
    const perimeter = 2 * (L + W);
    const openings = dCount * dArea + wCount * wArea;
    const netWalls = Math.max(0, perimeter * H - openings);

    switch (active) {
      case 'floor': {
        const wVal = floorArea * waste;
        const total = floorArea + wVal;
        return {
          formula: 'S_pol = Uzunlik × Eni',
          netLabel: 'Sof pol yuzasi',
          netValue: `${formatNumber(floorArea)} m²`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `${formatNumber(wVal)} m²`,
          totalLabel: 'Taxminiy talab',
          totalValue: `${formatNumber(total)} m²`,
          breakdown: [
            { label: 'Xona perimetri (plintus uchun)', value: `${formatNumber(perimeter)} m` },
            { label: 'Xona hajmi', value: `${formatNumber(floorArea * H)} m³` },
          ],
          assumptions: 'To‘g‘ri to‘rtburchak xona deb hisoblangan. Burchak va chuqurchalar (nisha) mavjud bo‘lsa alohida qo‘shing.',
          estimateItems: [
            { name: 'Pol qoplama (hisob bo‘yicha)', unit: 'm²', quantity: Number(total.toFixed(1)), unitPrice: 120000 },
          ],
        };
      }
      case 'wall': {
        const gross = perimeter * H;
        const wVal = netWalls * waste;
        const total = netWalls + wVal;
        return {
          formula: 'S_devor = 2 × (L + W) × H − (Eshik + Deraza)',
          netLabel: 'Sof devor yuzasi',
          netValue: `${formatNumber(netWalls)} m²`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `${formatNumber(wVal)} m²`,
          totalLabel: 'Taxminiy talab',
          totalValue: `${formatNumber(total)} m²`,
          breakdown: [
            { label: 'Umumiy devor yuzasi', value: `${formatNumber(gross)} m²` },
            { label: 'Ayirilgan teshiklar (eshik/deraza)', value: `${formatNumber(openings)} m²` },
            { label: 'Perimetr', value: `${formatNumber(perimeter)} m` },
          ],
          assumptions: 'Eshik va deraza yuzalari ayirilgan. Deraza tokchalari (otkos) alohida o‘lchanishi tavsiya etiladi.',
          estimateItems: [],
        };
      }
      case 'ceiling': {
        const wVal = floorArea * waste;
        const total = floorArea + wVal;
        const gklSheets = Math.ceil(total / (1.2 * 2.5));
        return {
          formula: 'S_shift = Uzunlik × Eni',
          netLabel: 'Sof shift yuzasi',
          netValue: `${formatNumber(floorArea)} m²`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `${formatNumber(wVal)} m²`,
          totalLabel: 'Taxminiy talab',
          totalValue: `${formatNumber(total)} m²`,
          breakdown: [
            { label: 'Gipsokarton list (1.2×2.5 m = 3 m²)', value: `≈ ${gklSheets} list` },
            { label: 'Baguette / karniz uzunligi', value: `${formatNumber(perimeter)} m` },
          ],
          assumptions: 'Bir qavatli tekis shift uchun. Ko‘p pog‘onali konstruksiyalar uchun qo‘shimcha kesish zaxirasi oling.',
          estimateItems: [
            { name: 'Gipsokarton (shift 9.5 mm)', unit: 'list', quantity: gklSheets, unitPrice: 48000 },
          ],
        };
      }
      case 'tile': {
        const area = num(tileTargetArea);
        const tw = Math.max(1, num(tileW)) / 100;
        const th = Math.max(1, num(tileH)) / 100;
        const singleTileArea = tw * th;
        const netCount = area / singleTileArea;
        const wasteCount = netCount * waste;
        const totalCount = Math.ceil(netCount + wasteCount);
        const totalArea = area * (1 + waste);
        const glueBags = Math.ceil(area * 5 / 25); // ~5kg/m2, 25kg bag
        return {
          formula: 'N = (S / (a × b)) × (1 + Zaxira%)',
          netLabel: 'Sof kafel soni',
          netValue: `${Math.ceil(netCount)} dona`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${Math.ceil(wasteCount)} dona`,
          totalLabel: 'Jami kafel (taxminan)',
          totalValue: `${totalCount} dona`,
          breakdown: [
            { label: 'Jami kafel maydoni', value: `${formatNumber(totalArea)} m²` },
            { label: 'Bitta kafel yuzasi', value: `${formatNumber(singleTileArea, 4)} m²` },
            { label: 'Taxminiy kley (25 kg qop, ~5 kg/m²)', value: `${glueBags} qop` },
          ],
          assumptions: 'Diagonal terishda zaxira foizini 15–20% ga oshirish tavsiya etiladi. Kley sarfi tishli shpatel o‘lchamiga bog‘liq.',
          estimateItems: [
            { name: `Kafel (${tileW}×${tileH} sm)`, unit: 'm²', quantity: Number(totalArea.toFixed(1)), unitPrice: 165000 },
            { name: 'Kafel kleyi (25 kg)', unit: 'qop', quantity: glueBags, unitPrice: 48000 },
          ],
        };
      }
      case 'paint': {
        const area = num(paintArea);
        const coats = Math.max(1, num(paintCoats, 1));
        const cov = Math.max(0.5, num(paintCoverage, 9));
        const netLiters = (area * coats) / cov;
        const wasteLiters = netLiters * waste;
        const totalLiters = netLiters + wasteLiters;
        const buckets9 = Math.ceil(totalLiters / 9);
        return {
          formula: 'L = (S × Qatlam / Sarf) × (1 + Zaxira%)',
          netLabel: 'Sof bo‘yoq hajmi',
          netValue: `${formatNumber(netLiters)} l`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${formatNumber(wasteLiters)} l`,
          totalLabel: 'Jami bo‘yoq (taxminan)',
          totalValue: `${formatNumber(totalLiters)} l`,
          breakdown: [
            { label: 'Qoplash yuzasi (qatlamlar bilan)', value: `${formatNumber(area * coats)} m²` },
            { label: '9 litrli chelaklarda', value: `≈ ${buckets9} chelak` },
            { label: 'Taxminiy gruntovka (0.15 l/m²)', value: `${formatNumber(area * 0.15)} l` },
          ],
          assumptions: 'Sarf ko‘rsatkichi bo‘yoq pasporti va sirtning shimish darajasiga qarab farq qiladi.',
          estimateItems: [
            { name: `Ichki bo‘yoq (${coats} qatlam)`, unit: 'l', quantity: Number(Math.ceil(totalLiters)), unitPrice: 60000 },
            { name: 'Gruntovka', unit: 'l', quantity: Math.ceil(area * 0.15), unitPrice: 18000 },
          ],
        };
      }
      case 'plaster': {
        const area = num(plasterArea);
        const thick = num(plasterThickness);
        const ratePer10mm = num(plasterRate, 8.5);
        const bagKg = Math.max(1, num(plasterBagKg, 30));
        const netKg = area * (thick / 10) * ratePer10mm;
        const wasteKg = netKg * waste;
        const totalKg = netKg + wasteKg;
        const bags = Math.ceil(totalKg / bagKg);
        return {
          formula: 'Massa = S × (Qalinlik / 10) × Norm × (1 + Zaxira%)',
          netLabel: 'Sof quruq aralashma',
          netValue: `${formatNumber(netKg, 1)} kg`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${formatNumber(wasteKg, 1)} kg`,
          totalLabel: 'Kerakli qoplar soni',
          totalValue: `${bags} qop`,
          breakdown: [
            { label: 'Jami massa (zaxira bilan)', value: `${formatNumber(totalKg, 1)} kg` },
            { label: 'O‘rtacha sarf (1 m² ga)', value: `${formatNumber((thick / 10) * ratePer10mm, 1)} kg` },
            { label: 'Qop vazni', value: `${bagKg} kg` },
          ],
          assumptions: 'Gips suvoq uchun ~8.5 kg/m² (10 mm), sement suvoq uchun ~16–18 kg/m² (10 mm) olinadi. Devor notekisligi sarfni oshiradi.',
          estimateItems: [
            { name: `Suvoq aralashmasi (${bagKg} kg)`, unit: 'qop', quantity: bags, unitPrice: 68000 },
          ],
        };
      }
      case 'wallpaper': {
        const rW = Math.max(0.1, num(wpRollW, 1.06));
        const rL = Math.max(1, num(wpRollL, 10.05));
        const repeat = num(wpRepeat);
        const stripHeight = H + 0.1 + repeat; // 10cm trim + pattern repeat
        const stripsPerRoll = Math.max(1, Math.floor(rL / stripHeight));
        const effectivePer = Math.max(0, perimeter - dCount * 0.9 - wCount * 1.4);
        const neededStrips = Math.ceil(effectivePer / rW);
        const netRolls = neededStrips / stripsPerRoll;
        const wasteRolls = netRolls * waste;
        const totalRolls = Math.ceil(netRolls + wasteRolls);
        return {
          formula: 'Rulon = ⌈(Perimetr / Eni) / ⌊Rulon_uz / (H + 0.1 + Rapport)⌋⌉',
          netLabel: 'Sof rulonlar',
          netValue: `${formatNumber(netRolls, 1)} rulon`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${formatNumber(wasteRolls, 1)} rulon`,
          totalLabel: 'Tavsiya etiladigan soni',
          totalValue: `${totalRolls} rulon`,
          breakdown: [
            { label: 'Bir polosa uzunligi', value: `${formatNumber(stripHeight)} m` },
            { label: 'Bir rulondan chiqadigan polosa', value: `${stripsPerRoll} dona` },
            { label: 'Jami kerakli polosa', value: `${neededStrips} dona` },
          ],
          assumptions: 'Naqsh moslash (rapport) va 10 sm kesish zaxirasi qo‘shilgan. Barcha rulonlar bitta partiyadan bo‘lishi kerak.',
          estimateItems: [
            { name: `Oboy (${rW}×${rL} m)`, unit: 'rulon', quantity: totalRolls, unitPrice: 185000 },
            { name: 'Oboy kleyi', unit: 'quti', quantity: Math.max(1, Math.ceil(totalRolls / 4)), unitPrice: 45000 },
          ],
        };
      }
      case 'flooring': {
        const packArea = Math.max(0.2, num(flPackCoverage, 2.13));
        const wVal = floorArea * waste;
        const totalArea = floorArea + wVal;
        const packs = Math.ceil(totalArea / packArea);
        return {
          formula: 'Quti = ⌈(S_pol × (1 + Zaxira%)) / Quti_maydoni⌉',
          netLabel: 'Sof pol maydoni',
          netValue: `${formatNumber(floorArea)} m²`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${formatNumber(wVal)} m²`,
          totalLabel: 'Kerakli qadoqlar (pachka)',
          totalValue: `${packs} pachka`,
          breakdown: [
            { label: 'Jami xarid maydoni', value: `${formatNumber(packs * packArea)} m²` },
            { label: 'Podlojka (ostki qatlam)', value: `${formatNumber(floorArea * 1.05)} m²` },
            { label: 'Plintus (eshik ayirilganda)', value: `${formatNumber(Math.max(0, perimeter - dCount * 0.9))} m` },
          ],
          assumptions: 'To‘g‘ri yo‘nalishda yotqizish uchun 7–10%, archa (herringbone) yoki diagonal terish uchun 12–15% zaxira tavsiya etiladi.',
          estimateItems: [
            { name: 'Laminat / pol qoplama', unit: 'm²', quantity: Number((packs * packArea).toFixed(1)), unitPrice: 145000 },
            { name: 'Podlojka', unit: 'm²', quantity: Math.ceil(floorArea * 1.05), unitPrice: 14000 },
          ],
        };
      }
      case 'concrete': {
        const cL = num(concL);
        const cW = num(concW);
        const cT = num(concT);
        const netVol = cL * cW * cT;
        const wVol = netVol * waste;
        const totalVol = netVol + wVol;
        // Standard approximate proportions per 1 m3 using M400 cement
        const ratios = {
          M200: { cementKg: 280, sandM3: 0.52, gravelM3: 0.85, waterL: 185 },
          M250: { cementKg: 330, sandM3: 0.49, gravelM3: 0.84, waterL: 190 },
          M300: { cementKg: 380, sandM3: 0.45, gravelM3: 0.82, waterL: 195 },
        }[concGrade];
        const cementBags = Math.ceil((totalVol * ratios.cementKg) / 50);
        const sand = totalVol * ratios.sandM3;
        const gravel = totalVol * ratios.gravelM3;
        const water = totalVol * ratios.waterL;
        return {
          formula: 'V = Uzunlik × Eni × Qalinlik × (1 + Zaxira%)',
          netLabel: 'Sof beton hajmi',
          netValue: `${formatNumber(netVol)} m³`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `+${formatNumber(wVol)} m³`,
          totalLabel: `Jami beton (${concGrade})`,
          totalValue: `${formatNumber(totalVol)} m³`,
          breakdown: [
            { label: 'Sement M400 (50 kg qop)', value: `≈ ${cementBags} qop` },
            { label: 'Yuvilgan qum', value: `≈ ${formatNumber(sand)} m³` },
            { label: 'Shag‘al (5–20 mm)', value: `≈ ${formatNumber(gravel)} m³` },
            { label: 'Suv (taxminan)', value: `≈ ${Math.round(water)} l` },
          ],
          assumptions:
            'Ushbu nisbatlar M400 sement asosidagi taxminiy qiymatlar. Poydevor va yuk ko‘taruvchi konstruksiyalar uchun beton markasi va armatura loyihasi malakali muhandis-konstruktor tomonidan tasdiqlanishi shart.',
          estimateItems: [
            { name: 'Sement M400 (50 kg)', unit: 'qop', quantity: cementBags, unitPrice: 46000 },
            { name: 'Daryo qumi', unit: 'm³', quantity: Number(sand.toFixed(1)), unitPrice: 145000 },
            { name: 'Shag‘al 5-20 mm', unit: 'm³', quantity: Number(gravel.toFixed(1)), unitPrice: 190000 },
          ],
        };
      }
      case 'general':
      default: {
        const pThick = num(genPlasterThick, 12);
        const plasterBags = Math.ceil((netWalls * (pThick / 10) * 8.5 * (1 + waste)) / 30);
        const paintL = Math.ceil(((netWalls + floorArea) * 2 / 9) * (1 + waste));
        const floorMatArea = Number((floorArea * (1 + waste)).toFixed(1));
        const primerL = Math.ceil((netWalls + floorArea) * 0.15);
        return {
          formula: 'S_pol = L×W · S_devor = 2(L+W)H − teshiklar · S_shift = L×W',
          netLabel: 'Umumiy ta’mir yuzasi',
          netValue: `${formatNumber(floorArea + netWalls + floorArea)} m²`,
          wasteLabel: `Zaxira (${wastePct}%)`,
          wasteValue: `qo‘shilgan`,
          totalLabel: 'Xona maydoni (pol)',
          totalValue: `${formatNumber(floorArea)} m²`,
          breakdown: [
            { label: 'Gips suvoq (30 kg qop)', value: `≈ ${plasterBags} qop` },
            { label: 'Gruntovka', value: `≈ ${primerL} l` },
            { label: 'Bo‘yoq (devor + shift, 2 qatlam)', value: `≈ ${paintL} l` },
            { label: genTileFloor ? 'Kafel (pol)' : 'Laminat (pol)', value: `≈ ${floorMatArea} m²` },
          ],
          assumptions: 'Bitta xonaning taxminiy kompleks smetasi. Elektr, santexnika va eshik/derazalar alohida hisoblanadi.',
          estimateItems: [
            { name: 'Gips suvoq (30 kg)', unit: 'qop', quantity: plasterBags, unitPrice: 68000 },
            { name: 'Gruntovka', unit: 'l', quantity: primerL, unitPrice: 18000 },
            { name: 'Devor va shift bo‘yog‘i', unit: 'l', quantity: paintL, unitPrice: 60000 },
            {
              name: genTileFloor ? 'Pol kafeli' : 'Laminat',
              unit: 'm²',
              quantity: floorMatArea,
              unitPrice: genTileFloor ? 165000 : 145000,
            },
          ],
        };
      }
    }
  }, [
    active,
    length,
    width,
    height,
    doorsCount,
    doorArea,
    windowsCount,
    windowArea,
    wastePct,
    tileW,
    tileH,
    tileTargetArea,
    paintArea,
    paintCoats,
    paintCoverage,
    plasterArea,
    plasterThickness,
    plasterRate,
    plasterBagKg,
    wpRollW,
    wpRollL,
    wpRepeat,
    flPackCoverage,
    concL,
    concW,
    concT,
    concGrade,
    genPlasterThick,
    genTileFloor,
  ]);

  const showRoomDims = ['floor', 'wall', 'ceiling', 'wallpaper', 'flooring', 'general'].includes(active);
  const showOpenings = ['wall', 'wallpaper', 'general'].includes(active);

  const costEstimate = useMemo(() => {
    const idx = Math.max(10, num(priceIndexPct, 100)) / 100;
    const adjustedItems = result.estimateItems.map((it) => ({
      ...it,
      unitPrice: Math.round((it.unitPrice ?? 0) * idx),
    }));
    const materialsCost = adjustedItems.reduce((sum, it) => sum + it.quantity * it.unitPrice, 0);
    const L = num(length);
    const W = num(width);
    const H = num(height);
    const openings = num(doorsCount) * num(doorArea) + num(windowsCount) * num(windowArea);
    const baseMeasure =
      active === 'tile'
        ? num(tileTargetArea)
        : active === 'paint'
          ? num(paintArea)
          : active === 'plaster'
            ? num(plasterArea)
            : active === 'concrete'
              ? num(concL) * num(concW) * num(concT)
              : active === 'wall' || active === 'wallpaper'
                ? Math.max(0, 2 * (L + W) * H - openings)
                : L * W;
    const laborCost = Math.round(baseMeasure * num(laborRatePerUnit, 0));
    return {
      adjustedItems,
      materialsCost,
      laborCost,
      baseMeasure,
      grandTotal: materialsCost + laborCost,
      unitLabel: active === 'concrete' ? 'm³' : 'm²',
    };
  }, [
    result.estimateItems,
    priceIndexPct,
    laborRatePerUnit,
    active,
    length,
    width,
    height,
    doorsCount,
    doorArea,
    windowsCount,
    windowArea,
    tileTargetArea,
    paintArea,
    plasterArea,
    concL,
    concW,
    concT,
  ]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Aqlli qurilish kalkulyatorlari
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Formula, zaxira foizi va smetaga bir klikda yuborish bilan.
          </p>
        </div>
        <button
          type="button"
          onClick={resetInputs}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33] self-start sm:self-auto"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Qiymatlarni tiklash
        </button>
      </div>

      {/* Calculator Segmented Selector */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {CALC_TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActive(tab.id)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
              active === tab.id
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1E2C47] hover:border-blue-500/50'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Inputs Panel */}
        <section className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            {CALC_TABS.find((t) => t.id === active)?.label} parametrlari
          </h3>

          {showRoomDims && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Uzunlik (m)" value={length} onChange={setLength} />
              <Field label="Eni (m)" value={width} onChange={setWidth} />
              <Field label="Balandlik (m)" value={height} onChange={setHeight} />
            </div>
          )}

          {showOpenings && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Eshiklar soni" value={doorsCount} onChange={setDoorsCount} step="1" />
              <Field label="1 eshik (m²)" value={doorArea} onChange={setDoorArea} />
              <Field label="Derazalar soni" value={windowsCount} onChange={setWindowsCount} step="1" />
              <Field label="1 deraza (m²)" value={windowArea} onChange={setWindowArea} />
            </div>
          )}

          {active === 'tile' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Maydon (m²)" value={tileTargetArea} onChange={setTileTargetArea} />
              <Field label="Kafel eni (sm)" value={tileW} onChange={setTileW} step="1" />
              <Field label="Kafel bo‘yi (sm)" value={tileH} onChange={setTileH} step="1" />
            </div>
          )}

          {active === 'paint' && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Bo‘yaladigan yuza (m²)" value={paintArea} onChange={setPaintArea} />
              <Field label="Qatlam soni" value={paintCoats} onChange={setPaintCoats} step="1" />
              <Field label="Sarf (m² / litr)" value={paintCoverage} onChange={setPaintCoverage} />
            </div>
          )}

          {active === 'plaster' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Yuza (m²)" value={plasterArea} onChange={setPlasterArea} />
              <Field label="Qalinlik (mm)" value={plasterThickness} onChange={setPlasterThickness} step="1" />
              <Field label="Sarf (kg/m²/10mm)" value={plasterRate} onChange={setPlasterRate} />
              <Field label="Qop vazni (kg)" value={plasterBagKg} onChange={setPlasterBagKg} step="5" />
            </div>
          )}

          {active === 'wallpaper' && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
              <Field label="Rulon eni (m)" value={wpRollW} onChange={setWpRollW} />
              <Field label="Rulon uzunligi (m)" value={wpRollL} onChange={setWpRollL} />
              <Field label="Rapport / naqsh (m)" value={wpRepeat} onChange={setWpRepeat} />
            </div>
          )}

          {active === 'flooring' && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 max-w-xs">
              <Field label="1 qadoq (pachka) maydoni (m²)" value={flPackCoverage} onChange={setFlPackCoverage} />
            </div>
          )}

          {active === 'concrete' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Field label="Uzunlik (m)" value={concL} onChange={setConcL} />
              <Field label="Eni (m)" value={concW} onChange={setConcW} />
              <Field label="Qalinlik (m)" value={concT} onChange={setConcT} step="0.01" />
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Beton markasi
                </label>
                <select
                  value={concGrade}
                  onChange={(e) => setConcGrade(e.target.value as 'M200' | 'M250' | 'M300')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono text-slate-900 dark:text-slate-100"
                >
                  <option value="M200">M200 (B15)</option>
                  <option value="M250">M250 (B20)</option>
                  <option value="M300">M300 (B22.5)</option>
                </select>
              </div>
            </div>
          )}

          {active === 'general' && (
            <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
              <Field label="O‘rtacha suvoq qalinligi (mm)" value={genPlasterThick} onChange={setGenPlasterThick} step="1" />
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                  Pol qoplamasi turi
                </label>
                <select
                  value={genTileFloor ? 'tile' : 'laminate'}
                  onChange={(e) => setGenTileFloor(e.target.value === 'tile')}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
                >
                  <option value="laminate">Laminat / parket</option>
                  <option value="tile">Kafel / keramogranit</option>
                </select>
              </div>
            </div>
          )}

          {/* Waste Allowance & Smart Cost Pricing */}
          <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Qo‘shimcha zaxira (otxod %)" value={wastePct} onChange={setWastePct} step="1" />
            <Field
              label={`Usta haqi (UZS / ${costEstimate.unitLabel})`}
              value={laborRatePerUnit}
              onChange={setLaborRatePerUnit}
              step="5000"
            />
            <Field
              label="Material narx koeff. (%)"
              value={priceIndexPct}
              onChange={setPriceIndexPct}
              step="5"
            />
          </div>
        </section>

        {/* Results Panel */}
        <section className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-5">
          <div>
            <p className="text-xs text-slate-500 dark:text-slate-400">Ishlatilgan formula</p>
            <p className="mt-1 px-3 py-2 rounded-lg bg-slate-100 dark:bg-[#0B1221] font-mono text-xs text-slate-800 dark:text-blue-300 overflow-x-auto">
              {result.formula}
            </p>
          </div>

          <div className="space-y-3 py-4 border-y border-slate-200 dark:border-[#1E2C47]">
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">{result.netLabel}</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {result.netValue}
              </span>
            </div>
            <div className="flex items-center justify-between text-sm">
              <span className="text-slate-600 dark:text-slate-400">{result.wasteLabel}</span>
              <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                {result.wasteValue}
              </span>
            </div>
            <div className="pt-3 border-t border-slate-100 dark:border-[#1E2C47]/80 flex items-baseline justify-between gap-2">
              <span className="text-sm font-medium text-slate-900 dark:text-white">
                {result.totalLabel}
              </span>
              <span className="text-2xl font-mono font-semibold tabular-nums text-[#B58927] dark:text-[#D4A843]">
                {result.totalValue}
              </span>
            </div>
          </div>

          {result.breakdown.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Qo‘shimcha ma’lumotlar
              </p>
              {result.breakdown.map((b) => (
                <div key={b.label} className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-slate-600 dark:text-slate-400">{b.label}</span>
                  <span className="font-mono tabular-nums text-slate-900 dark:text-slate-200">
                    {b.value}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Smart Financial Preview */}
          <div className="p-4 rounded-lg border border-cyan-500/25 bg-cyan-500/5 space-y-2">
            <p className="text-xs font-medium text-cyan-700 dark:text-cyan-300">
              Taxminiy moliyaviy byudjet (UZS)
            </p>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">Materiallar qiymati</span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatUZS(costEstimate.materialsCost)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-slate-600 dark:text-slate-400">
                Usta haqi ({formatNumber(costEstimate.baseMeasure, 1)} {costEstimate.unitLabel})
              </span>
              <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                {formatUZS(costEstimate.laborCost)}
              </span>
            </div>
            <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between text-sm font-semibold">
              <span className="text-slate-900 dark:text-white">Jami taxminiy narx</span>
              <span className="font-mono tabular-nums text-[#B58927] dark:text-[#D4A843]">
                {formatUZS(costEstimate.grandTotal)}
              </span>
            </div>
          </div>

          <div className="flex items-start gap-2.5 p-3.5 rounded-lg bg-slate-50 dark:bg-[#131E33] text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            <Info className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <span>
              <strong>Taxminiy hisob:</strong> {result.assumptions} Natijalar kafolatlangan aniq miqdor emas — xarid oldidan obyektda qayta o‘lchang.
            </span>
          </div>

          {costEstimate.adjustedItems.length > 0 && (
            <button
              type="button"
              onClick={() => queueMaterialsForEstimate(costEstimate.adjustedItems)}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors"
            >
              Smetaga qo‘shish
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
        </section>
      </div>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  step = '0.1',
}: {
  label: string;
  value: string;
  onChange: (val: string) => void;
  step?: string;
}) {
  return (
    <div>
      <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
        {label}
      </label>
      <input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-blue-500"
      />
    </div>
  );
}
