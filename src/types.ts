export type NavSection =
  | 'dashboard'
  | 'projects'
  | 'workforce'
  | 'customers'
  | 'inventory'
  | 'finance'
  | 'calendar'
  | 'calculators'
  | 'smart-estimator'
  | 'marketplace'
  | 'planner-3d'
  | 'photo-ai'
  | 'estimates'
  | 'documents'
  | 'ai'
  | 'client-portal'
  | 'settings';

export type ProjectStatus = 'Yangi' | 'Jarayonda' | 'Kutilmoqda' | 'Tugallandi';

export type UserRole = 'admin' | 'worker' | 'client';

export interface ProjectStage {
  id: string;
  title: string;
  startDate: string;
  endDate: string;
  progress: number; // 0..100
  status: 'Rejada' | 'Jarayonda' | 'Tugallandi';
  assignedWorkerIds: string[];
}

export interface ProjectNote {
  id: string;
  text: string;
  createdAt: string;
}

export interface ProjectTask {
  id: string;
  title: string;
  dueDate: string;
  completed: boolean;
  priority: 'Yuqori' | 'O‘rta' | 'Past';
  assignedWorkerId?: string;
}

export type ProjectPhotoPhase = 'oldin' | 'jarayonda' | 'keyin';

export interface ProjectPhoto {
  id: string;
  url: string;
  caption: string;
  phase?: ProjectPhotoPhase;
  uploadedAt: string;
}

export interface DailyWorkReport {
  id: string;
  projectId: string;
  date: string; // YYYY-MM-DD
  workerId?: string;
  workerName: string;
  summary: string;
  hours: number;
  blockers?: string;
  status: 'Yangi' | 'Ko‘rib chiqildi';
  isDemo?: boolean;
  createdAt: string;
}

export interface Project {
  id: string;
  title: string;
  customerId: string;
  location: string;
  description: string;
  startDate: string;
  expectedEndDate: string;
  status: ProjectStatus;
  contractAmount: number;
  photos: ProjectPhoto[];
  notes: ProjectNote[];
  tasks: ProjectTask[];
  stages?: ProjectStage[];
  isDemo?: boolean;
  createdAt: string;
}

export interface Worker {
  id: string;
  fullName: string;
  specialty: string;
  phone: string;
  dailyRate: number;
  status: 'Faol' | 'Dam olishda' | 'Nofaol';
  notes: string;
  isDemo?: boolean;
  createdAt: string;
}

export interface AttendanceRecord {
  id: string;
  workerId: string;
  projectId?: string;
  date: string;
  status: 'Keldi' | 'Yarim kun' | 'Kelmadi';
  hours: number;
  note: string;
  isDemo?: boolean;
}

export interface WorkerPayment {
  id: string;
  workerId: string;
  projectId?: string;
  amount: number;
  date: string;
  note: string;
  isDemo?: boolean;
}

export interface Customer {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  notes: string;
  isDemo?: boolean;
  createdAt: string;
}

export type MaterialCategory =
  | 'Sement'
  | 'Qum'
  | 'Shag‘al'
  | 'Suvoq'
  | 'Kafel'
  | 'Bo‘yoq'
  | 'Quvurlar'
  | 'Elektr materiallari'
  | 'Boshqa';

export interface MaterialItem {
  id: string;
  name: string;
  category: MaterialCategory;
  unit: string;
  stock: number;
  minStock: number;
  purchasePrice: number;
  supplier: string;
  isDemo?: boolean;
  updatedAt: string;
}

export interface InventoryMovement {
  id: string;
  materialId: string;
  type: 'kirim' | 'chiqim';
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  projectId?: string;
  note: string;
  date: string;
  isDemo?: boolean;
}

export type TransactionType = 'tushum' | 'xarajat';

export type ExpenseCategory =
  | 'Mehnat haqi'
  | 'Materiallar'
  | 'Transport'
  | 'Asbob-uskuna'
  | 'Boshqa';

export type IncomeCategory = 'Avans' | 'Bosqich to‘lovi' | 'Yakuniy to‘lov' | 'Qo‘shimcha ish';

export interface Transaction {
  id: string;
  type: TransactionType;
  category: ExpenseCategory | IncomeCategory;
  amount: number;
  date: string;
  projectId?: string;
  customerId?: string;
  description: string;
  isDemo?: boolean;
}

export interface EstimateMaterialRow {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  unitPrice: number;
}

export interface Estimate {
  id: string;
  number: string;
  date: string;
  customerId: string;
  customerName: string;
  projectId?: string;
  projectName: string;
  workDescription: string;
  laborCost: number;
  materials: EstimateMaterialRow[];
  additionalExpenses: number;
  discount: number;
  paidAmount: number;
  notes: string;
  approvedForClient?: boolean;
  isDemo?: boolean;
  updatedAt: string;
}

export type CalendarEventType = 'vazifa' | 'uchrashuv' | 'muddat' | 'eslatma';

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  type: CalendarEventType;
  projectId?: string;
  customerId?: string;
  notes: string;
  completed: boolean;
  isDemo?: boolean;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  isDemoMode?: boolean;
}

export interface PhotoAnalysisResult {
  summary: string;
  roomType: string;
  visibleFeatures: string[];
  suggestedTasks: string[];
  verificationNeeded: string[];
  safetyNote: string;
}

export interface PhotoAnalysisRecord {
  id: string;
  projectId?: string;
  imageUrl: string;
  userNote: string;
  result: PhotoAnalysisResult;
  isDemoMode: boolean;
  createdAt: string;
}

export interface SecuritySettings {
  adminPinHash: string;
  workerPinHash: string;
  requireLock: boolean;
}

export interface UserSettings {
  masterName: string;
  masterPhone: string;
  specialization: string;
  avatarUrl: string;
  companyName: string;
  companyAddress: string;
  companyPhone: string;
  companyTin: string;
  tagline: string;
  currency: import('./models/ecosystem').CurrencyCode;
  lengthUnit: 'm' | 'sm';
  theme: 'dark' | 'light';
  dateFormat: 'DD.MM.YYYY' | 'DD MMM YYYY' | 'YYYY-MM-DD';
  defaultWastePercent: number;
  telegramAlertsEnabled?: boolean;
  language?: import('./models/ecosystem').SupportedLanguage;
  countryCode?: string;
  timezone?: string;
  measurementSystem?: import('./models/ecosystem').MeasurementSystem;
}

export interface SyncQueueItem {
  id: string;
  action: string;
  summary: string;
  createdAt: string;
}

export interface AppDatabase {
  projects: Project[];
  customers: Customer[];
  materials: MaterialItem[];
  movements: InventoryMovement[];
  transactions: Transaction[];
  estimates: Estimate[];
  events: CalendarEvent[];
  workers: Worker[];
  attendance: AttendanceRecord[];
  workerPayments: WorkerPayment[];
  photoAnalyses: PhotoAnalysisRecord[];
  chatHistory: ChatMessage[];
  settings: UserSettings;
  security: SecuritySettings;
  syncQueue: SyncQueueItem[];
  catalogProducts: CatalogProduct[];
  smartEstimates: SmartHouseEstimate[];
  marketplaceProducts: MarketplaceProduct[];
  suppliers: SupplierRecord[];
  regionalPrices: RegionalPriceRecord[];
  shoppingList: ShoppingListItem[];
  dailyReports: DailyWorkReport[];
}

export interface PendingEstimateMaterial {
  name: string;
  unit: string;
  quantity: number;
  unitPrice?: number;
}

// =========================================================
// SMART HOUSE ESTIMATOR PRO
// =========================================================

export type SmartEstimatorCategory =
  | 'basic'
  | 'wall_ceiling'
  | 'flooring'
  | 'painting'
  | 'electrical'
  | 'plumbing';

export interface PriceHistoryEntry {
  date: string;
  price: number;
  supplier: string;
}

export interface CatalogProduct {
  id: string;
  name: string;
  category: SmartEstimatorCategory;
  brand: string;
  model: string;
  imageUrl?: string;
  unit: string;
  price: number; // UZS
  supplier: string;
  updatedAt: string; // YYYY-MM-DD
  notes: string;
  priceHistory: PriceHistoryEntry[];
  // Optional manufacturer technical specs for accurate calculations
  consumptionRate?: number; // e.g. kg/m2 per 10mm, or l/m2
  coverageRate?: number; // e.g. m2 per liter or m2 per pack
  packageSize?: number; // e.g. 30 kg/bag, 9 l/bucket
}

export type RenovationWorkKey =
  | 'demolition'
  | 'electrical'
  | 'plumbing'
  | 'plastering'
  | 'leveling'
  | 'drywall'
  | 'ceiling'
  | 'screed'
  | 'tiling'
  | 'laminate'
  | 'wallpaper'
  | 'painting'
  | 'doors'
  | 'finishing'
  | 'custom';

export interface SmartRoom {
  id: string;
  name: string;
  length: number;
  width: number;
  height: number;
  doorsCount: number;
  doorWidth: number;
  doorHeight: number;
  windowsCount: number;
  windowWidth: number;
  windowHeight: number;
  // Manual overrides (when irregular shape)
  manualFloorArea?: number;
  manualWallArea?: number;
  manualCeilingArea?: number;
  // Optional work-scope tags
  isWetRoom?: boolean; // bathroom/kitchen/toilet for plumbing & ceramic tiling defaults
}

export interface MaterialRuleOverride {
  consumptionRate?: number;
  coverageRate?: number;
  wastePercent?: number;
  thicknessMm?: number;
  coats?: number;
  selectedProductId?: string;
}

export interface CustomMaterialItem {
  id: string;
  name: string;
  category: SmartEstimatorCategory;
  unit: string;
  quantity: number;
  wastePercent: number;
  unitPrice: number;
  note: string;
}

export type LaborPricingMode = 'per_m2' | 'per_rm' | 'per_item' | 'per_day' | 'fixed';

export interface LaborLineItem {
  id: string;
  workKey: RenovationWorkKey;
  title: string;
  enabled: boolean;
  pricingMode: LaborPricingMode;
  quantity: number;
  unitRate: number; // UZS
  autoQuantity: boolean;
}

export interface SmartHousePropertyInfo {
  projectName: string;
  customerName: string;
  propertyType: 'Uy' | 'Kvartira';
  totalAreaManual: number;
  floors: number;
  roomsCount: number;
  ceilingHeight: number;
  address: string;
}

export interface SmartHouseExtras {
  deliveryCost: number;
  equipmentRental: number;
  additionalExpenses: number;
  discount: number;
  contingencyPercent: number;
  useReadyMixScreed: boolean; // anti-double-counting toggle
  paintCoats: number;
  plasterThicknessMm: number;
  screedThicknessMm: number;
  // Optional Category A (Basic construction) & D (Exterior paint) inputs
  concreteVolumeM3?: number;
  useReadyMixConcrete?: boolean; // anti-double-counting toggle: ready-mix concrete vs cement+sand+gravel
  brickWallAreaM2?: number;
  reinforcementKg?: number;
  exteriorPaintAreaM2?: number;
}

export interface InteractiveEstimateRow {
  id: string;
  sourceRuleKey?: string;
  name: string;
  category: SmartEstimatorCategory;
  quantity: number;
  unit: string;
  unitPrice: number;
  discountPercent: number; // 0..100
  excluded?: boolean;
  isCustom?: boolean;
}

export interface ActualPurchaseRecord {
  id: string;
  rowId: string; // matches ComputedMaterialLine.ruleKey or InteractiveEstimateRow.id
  materialName: string;
  unit: string;
  plannedQuantity: number;
  plannedUnitPrice: number;
  purchasedQuantity: number;
  actualUnitPrice: number;
  usedQuantity: number;
  supplier: string;
  purchaseDate: string; // YYYY-MM-DD
  syncedToFinance?: boolean;
  syncedToInventory?: boolean;
}

export interface SmartHouseEstimate {
  id: string;
  estimateNumber?: string;
  createdAt: string;
  updatedAt: string;
  linkedProjectId?: string;
  linkedCustomerId?: string;
  property: SmartHousePropertyInfo;
  rooms: SmartRoom[];
  selectedWorks: RenovationWorkKey[];
  roomWorkMap: Record<string, RenovationWorkKey[]>; // per-room selected works (optional granular)
  customWorks: { id: string; title: string; cost: number }[];
  ruleOverrides: Record<string, MaterialRuleOverride>;
  customMaterials: CustomMaterialItem[];
  laborItems: LaborLineItem[];
  extras: SmartHouseExtras;
  interactiveRows?: InteractiveEstimateRow[];
  actualPurchases?: ActualPurchaseRecord[];
  approvedForClient?: boolean;
  notes: string;
}

// =========================================================
// SMART MATERIAL FINDER & MARKETPLACE
// =========================================================

export type MarketCategoryId =
  | 'cement_concrete'
  | 'sand_gravel'
  | 'bricks_blocks'
  | 'gypsum_plaster'
  | 'drywall_profiles'
  | 'tiles_porcelain'
  | 'adhesive_grout'
  | 'paint_primer'
  | 'wallpaper'
  | 'laminate_flooring'
  | 'electrical'
  | 'plumbing'
  | 'doors_windows'
  | 'insulation'
  | 'tools_equipment'
  | 'other';

export type PriceVerificationStatus = 'verified' | 'manual';

export type ProductAvailability = 'Mavjud' | 'Buyurtma asosida' | 'Tugagan';

export type DeliveryStatus = 'Kutilmoqda' | 'Buyurtma berildi' | 'Yo‘lda' | 'Yetkazildi';

export interface SupplierRecord {
  id: string;
  name: string;
  phone: string;
  address: string;
  region: string;
  categories: MarketCategoryId[];
  deliveryOptions: string;
  notes: string;
  verified: boolean;
  createdAt: string;
}

export interface MarketplaceProduct {
  id: string;
  name: string;
  category: MarketCategoryId;
  brand: string;
  manufacturer: string;
  specification: string; // exact spec e.g. "M400 CEM II 50 kg"
  specGroup: string; // items sharing the same specGroup + unit are safe to compare head-to-head
  unit: string;
  packageSize: number; // e.g. 50 kg, 30 kg, 9 l, 2.13 m2
  packageUnitLabel: string; // e.g. "qop (50 kg)", "chelak (9 l)", "list (3 m²)"
  price: number; // UZS per package/unit
  supplierId: string;
  supplierName: string;
  availability: ProductAvailability;
  deliveryCost: number; // UZS base estimate
  deliveryNote: string;
  imageUrl?: string;
  updatedAt: string; // YYYY-MM-DD
  verificationStatus: PriceVerificationStatus;
  keywords: string[]; // Uzbek & Russian search aliases
  sourceNote?: string;
  priceHistory?: PriceHistoryEntry[];
}

export interface RegionalPriceRecord {
  id: string;
  productId: string;
  supplierId: string;
  region: string;
  district: string;
  price: number;
  currency: 'UZS';
  updatedAt: string; // YYYY-MM-DD
  source: string;
  verificationStatus: PriceVerificationStatus;
}

export interface ShoppingListItem {
  id: string;
  projectId: string; // empty string = general / unlinked
  productId?: string;
  materialName: string;
  unit: string;
  plannedQuantity: number;
  purchasedQuantity: number;
  supplierName: string;
  plannedUnitPrice: number;
  purchasePrice: number; // actual unit price UZS
  deliveryStatus: DeliveryStatus;
  purchaseDate: string; // YYYY-MM-DD
  receiptName?: string;
  receiptDataUrl?: string; // validated image/pdf data URL (<= 1.5 MB)
  requestedByRole: UserRole;
  approvedForClient: boolean;
  note?: string;
}
