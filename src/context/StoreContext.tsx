import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from 'react';
import type {
  AppDatabase,
  AttendanceRecord,
  CalendarEvent,
  CatalogProduct,
  ChatMessage,
  Customer,
  DailyWorkReport,
  Estimate,
  InventoryMovement,
  MarketplaceProduct,
  MaterialItem,
  NavSection,
  PendingEstimateMaterial,
  PhotoAnalysisRecord,
  Project,
  RegionalPriceRecord,
  SecuritySettings,
  ShoppingListItem,
  SmartHouseEstimate,
  SupplierRecord,
  Transaction,
  UserRole,
  UserSettings,
  Worker,
  WorkerPayment,
} from '../types';
import { createDemoDatabase } from '../data/demoData';
import { createDefaultCatalogProducts } from '../data/smartEstimatorCatalog';
import {
  createDefaultMarketplaceProducts,
  createDefaultRegionalPrices,
  createDefaultSuppliers,
} from '../data/marketplaceData';
import { localStorageRepository } from '../services/firebaseAdapter';
import { useOnlineStatus } from '../hooks/useOnlineStatus';
import { generateId, todayISO } from '../utils/format';

export interface ToastItem {
  id: string;
  message: string;
  tone: 'success' | 'info' | 'warning' | 'error';
}

interface StoreContextValue {
  db: AppDatabase;
  activeSection: NavSection;
  setActiveSection: (section: NavSection) => void;
  selectedProjectId: string | null;
  setSelectedProjectId: (id: string | null) => void;
  pendingEstimateMaterials: PendingEstimateMaterial[];
  queueMaterialsForEstimate: (items: PendingEstimateMaterial[]) => void;
  consumePendingEstimateMaterials: () => PendingEstimateMaterial[];
  toasts: ToastItem[];
  notify: (message: string, tone?: ToastItem['tone']) => void;
  dismissToast: (id: string) => void;

  // Connectivity & Offline Sync
  isOnline: boolean;
  flushSyncQueue: () => void;

  // Role & Local RBAC Auth
  currentRole: UserRole;
  isLocked: boolean;
  switchRole: (role: UserRole) => void;
  unlockWithRole: (role: UserRole) => void;
  lockWorkspace: () => void;
  updateSecurity: (patch: Partial<SecuritySettings>) => void;

  // Projects
  addProject: (project: Omit<Project, 'id' | 'createdAt'>) => Project;
  updateProject: (id: string, patch: Partial<Project>) => void;
  deleteProject: (id: string) => void;

  // Daily Work Reports
  addDailyReport: (report: Omit<DailyWorkReport, 'id' | 'createdAt'>) => DailyWorkReport;
  updateDailyReport: (id: string, patch: Partial<DailyWorkReport>) => void;
  deleteDailyReport: (id: string) => void;

  // Workers, Attendance & Payments
  addWorker: (worker: Omit<Worker, 'id' | 'createdAt'>) => Worker;
  updateWorker: (id: string, patch: Partial<Worker>) => void;
  deleteWorker: (id: string) => void;
  upsertAttendance: (record: Omit<AttendanceRecord, 'id'>) => void;
  deleteAttendance: (id: string) => void;
  addWorkerPayment: (payment: Omit<WorkerPayment, 'id'>, syncFinance?: boolean) => void;
  deleteWorkerPayment: (id: string) => void;

  // Photo Analyses
  addPhotoAnalysis: (record: Omit<PhotoAnalysisRecord, 'id' | 'createdAt'>) => PhotoAnalysisRecord;
  deletePhotoAnalysis: (id: string) => void;

  // Customers
  addCustomer: (customer: Omit<Customer, 'id' | 'createdAt'>) => Customer;
  updateCustomer: (id: string, patch: Partial<Customer>) => void;
  deleteCustomer: (id: string) => void;

  // Materials & Inventory
  addMaterial: (material: Omit<MaterialItem, 'id' | 'updatedAt'>) => MaterialItem;
  updateMaterial: (id: string, patch: Partial<MaterialItem>) => void;
  deleteMaterial: (id: string) => void;
  recordMovement: (
    movement: Omit<InventoryMovement, 'id' | 'totalPrice'>,
    createFinanceExpense?: boolean
  ) => void;

  // Transactions
  addTransaction: (tx: Omit<Transaction, 'id'>) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;

  // Estimates
  addEstimate: (est: Omit<Estimate, 'id' | 'updatedAt'>) => Estimate;
  updateEstimate: (id: string, patch: Partial<Estimate>) => void;
  deleteEstimate: (id: string) => void;

  // Calendar Events
  addEvent: (ev: Omit<CalendarEvent, 'id'>) => CalendarEvent;
  updateEvent: (id: string, patch: Partial<CalendarEvent>) => void;
  deleteEvent: (id: string) => void;

  // AI Chat
  addChatMessage: (msg: Omit<ChatMessage, 'id' | 'timestamp'>) => ChatMessage;
  clearChatHistory: () => void;

  // Smart House Estimator PRO
  addCatalogProduct: (product: Omit<CatalogProduct, 'id' | 'priceHistory'>) => CatalogProduct;
  updateCatalogProduct: (id: string, patch: Partial<CatalogProduct>) => void;
  deleteCatalogProduct: (id: string) => void;
  bulkImportCatalogProducts: (items: Array<Omit<CatalogProduct, 'id' | 'priceHistory'>>) => number;
  saveSmartEstimate: (est: SmartHouseEstimate) => SmartHouseEstimate;
  deleteSmartEstimate: (id: string) => void;

  // Smart Material Finder & Marketplace
  addMarketplaceProduct: (product: Omit<MarketplaceProduct, 'id'>) => MarketplaceProduct;
  updateMarketplaceProduct: (id: string, patch: Partial<MarketplaceProduct>) => void;
  deleteMarketplaceProduct: (id: string) => void;
  addSupplier: (supplier: Omit<SupplierRecord, 'id' | 'createdAt'>) => SupplierRecord;
  updateSupplier: (id: string, patch: Partial<SupplierRecord>) => void;
  deleteSupplier: (id: string) => void;
  addRegionalPrice: (record: Omit<RegionalPriceRecord, 'id'>) => RegionalPriceRecord;
  updateRegionalPrice: (id: string, patch: Partial<RegionalPriceRecord>) => void;
  deleteRegionalPrice: (id: string) => void;
  addShoppingListItem: (item: Omit<ShoppingListItem, 'id'>) => ShoppingListItem;
  updateShoppingListItem: (id: string, patch: Partial<ShoppingListItem>) => void;
  deleteShoppingListItem: (id: string) => void;

  // Settings & Data Management
  updateSettings: (patch: Partial<UserSettings>) => void;
  importDatabase: (data: AppDatabase) => boolean;
  resetDemoData: () => void;
  clearAllRecords: () => void;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function normalizeProject(raw: unknown): Project | null {
  if (!isPlainObject(raw)) return null;
  const p = raw as unknown as Partial<Project>;
  return {
    ...p,
    id: typeof p.id === 'string' && p.id ? p.id : generateId('proj'),
    title: typeof p.title === 'string' ? p.title : 'Nomsiz loyiha',
    customerId: typeof p.customerId === 'string' ? p.customerId : '',
    location: typeof p.location === 'string' ? p.location : '',
    description: typeof p.description === 'string' ? p.description : '',
    startDate: typeof p.startDate === 'string' ? p.startDate : todayISO(),
    expectedEndDate: typeof p.expectedEndDate === 'string' ? p.expectedEndDate : todayISO(),
    status: p.status ?? 'Yangi',
    contractAmount: typeof p.contractAmount === 'number' && Number.isFinite(p.contractAmount) ? p.contractAmount : 0,
    createdAt: typeof p.createdAt === 'string' && p.createdAt ? p.createdAt : todayISO(),
    photos: Array.isArray(p.photos) ? p.photos : [],
    notes: Array.isArray(p.notes) ? p.notes : [],
    tasks: Array.isArray(p.tasks) ? p.tasks : [],
    stages: Array.isArray(p.stages) ? p.stages : [],
  };
}

function normalizeDatabase(
  loaded: Partial<AppDatabase> | null | undefined,
  fallback: AppDatabase,
  options?: { isImport?: boolean }
): AppDatabase {
  const safeLoaded = isPlainObject(loaded) ? (loaded as Partial<AppDatabase>) : {};
  const loadedSettings: Partial<UserSettings> = isPlainObject(safeLoaded.settings)
    ? (safeLoaded.settings as Partial<UserSettings>)
    : {};
  const loadedSecurity: Partial<SecuritySettings> = isPlainObject(safeLoaded.security)
    ? (safeLoaded.security as Partial<SecuritySettings>)
    : {};
  const isImport = Boolean(options?.isImport);

  const normalizedProjects = Array.isArray(safeLoaded.projects)
    ? safeLoaded.projects.map(normalizeProject).filter((p): p is Project => p !== null)
    : isImport
      ? []
      : fallback.projects;

  return {
    ...fallback,
    ...safeLoaded,
    projects: normalizedProjects,
    customers: Array.isArray(safeLoaded.customers) ? safeLoaded.customers : isImport ? [] : fallback.customers,
    materials: Array.isArray(safeLoaded.materials) ? safeLoaded.materials : isImport ? [] : fallback.materials,
    movements: Array.isArray(safeLoaded.movements) ? safeLoaded.movements : isImport ? [] : fallback.movements,
    transactions: Array.isArray(safeLoaded.transactions)
      ? safeLoaded.transactions
      : isImport
        ? []
        : fallback.transactions,
    estimates: Array.isArray(safeLoaded.estimates) ? safeLoaded.estimates : isImport ? [] : fallback.estimates,
    events: Array.isArray(safeLoaded.events) ? safeLoaded.events : isImport ? [] : fallback.events,
    workers: Array.isArray(safeLoaded.workers) ? safeLoaded.workers : isImport ? [] : fallback.workers,
    attendance: Array.isArray(safeLoaded.attendance) ? safeLoaded.attendance : isImport ? [] : fallback.attendance,
    workerPayments: Array.isArray(safeLoaded.workerPayments)
      ? safeLoaded.workerPayments
      : isImport
        ? []
        : fallback.workerPayments,
    photoAnalyses: Array.isArray(safeLoaded.photoAnalyses) ? safeLoaded.photoAnalyses : [],
    syncQueue: isImport ? [] : Array.isArray(safeLoaded.syncQueue) ? safeLoaded.syncQueue : [],
    catalogProducts:
      Array.isArray(safeLoaded.catalogProducts) && safeLoaded.catalogProducts.length > 0
        ? safeLoaded.catalogProducts
        : createDefaultCatalogProducts(),
    smartEstimates: Array.isArray(safeLoaded.smartEstimates) ? safeLoaded.smartEstimates : [],
    marketplaceProducts:
      Array.isArray(safeLoaded.marketplaceProducts) && safeLoaded.marketplaceProducts.length > 0
        ? safeLoaded.marketplaceProducts
        : createDefaultMarketplaceProducts(),
    suppliers:
      Array.isArray(safeLoaded.suppliers) && safeLoaded.suppliers.length > 0
        ? safeLoaded.suppliers
        : createDefaultSuppliers(),
    regionalPrices: Array.isArray(safeLoaded.regionalPrices)
      ? safeLoaded.regionalPrices
      : createDefaultRegionalPrices(),
    shoppingList: Array.isArray(safeLoaded.shoppingList) ? safeLoaded.shoppingList : [],
    dailyReports: Array.isArray(safeLoaded.dailyReports)
      ? safeLoaded.dailyReports
      : isImport
        ? []
        : fallback.dailyReports,
    chatHistory:
      Array.isArray(safeLoaded.chatHistory) && safeLoaded.chatHistory.length > 0
        ? safeLoaded.chatHistory
        : fallback.chatHistory,
    settings: {
      ...fallback.settings,
      ...loadedSettings,
      theme: loadedSettings.theme === 'light' || loadedSettings.theme === 'dark' ? loadedSettings.theme : fallback.settings.theme,
      language:
        loadedSettings.language === 'ru' || loadedSettings.language === 'en' || loadedSettings.language === 'uz'
          ? loadedSettings.language
          : 'uz',
      currency:
        typeof loadedSettings.currency === 'string' &&
        ['UZS', 'USD', 'EUR', 'GBP', 'RUB', 'KZT', 'TRY', 'AED'].includes(loadedSettings.currency)
          ? loadedSettings.currency
          : fallback.settings.currency,
      countryCode:
        typeof loadedSettings.countryCode === 'string' && loadedSettings.countryCode.length === 2
          ? loadedSettings.countryCode
          : fallback.settings.countryCode ?? 'UZ',
      timezone:
        typeof loadedSettings.timezone === 'string' && loadedSettings.timezone
          ? loadedSettings.timezone
          : fallback.settings.timezone ?? 'Asia/Tashkent',
      measurementSystem:
        loadedSettings.measurementSystem === 'imperial' || loadedSettings.measurementSystem === 'metric'
          ? loadedSettings.measurementSystem
          : fallback.settings.measurementSystem ?? 'metric',
      tagline:
        typeof loadedSettings.tagline === 'string' &&
        loadedSettings.tagline &&
        loadedSettings.tagline !== 'Qurilish va remont ishlaringiz — bitta aqlli tizimda.'
          ? loadedSettings.tagline
          : fallback.settings.tagline,
    },
    security: {
      ...fallback.security,
      ...loadedSecurity,
      requireLock: Boolean(loadedSecurity.requireLock),
    },
  };
}

function loadInitialDb(): AppDatabase {
  const fallback = createDemoDatabase();
  const loaded = localStorageRepository.loadDatabase();
  return normalizeDatabase(loaded, fallback, { isImport: false });
}

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const initialDbRef = useRef<AppDatabase | null>(null);
  if (initialDbRef.current === null) {
    initialDbRef.current = loadInitialDb();
  }
  const [db, setDb] = useState<AppDatabase>(initialDbRef.current);
  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(null);
  const [pendingEstimateMaterials, setPendingEstimateMaterials] = useState<PendingEstimateMaterial[]>([]);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [currentRole, setCurrentRole] = useState<UserRole>('admin');
  const [isLocked, setIsLocked] = useState<boolean>(() => Boolean(initialDbRef.current?.security?.requireLock));

  const isOnline = useOnlineStatus();
  const prevOnlineRef = useRef(isOnline);

  useEffect(() => {
    localStorageRepository.saveDatabase(db);
  }, [db]);

  useEffect(() => {
    const root = document.documentElement;
    if (db.settings.theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    root.lang = db.settings.language === 'ru' ? 'ru' : db.settings.language === 'en' ? 'en' : 'uz';
  }, [db.settings.theme, db.settings.language]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message: string, tone: ToastItem['tone'] = 'success') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const enqueueIfOffline = useCallback(
    (action: string, summary: string) => {
      if (!isOnline) {
        setDb((prev) => ({
          ...prev,
          syncQueue: [
            ...prev.syncQueue,
            { id: generateId('sync'), action, summary, createdAt: new Date().toISOString() },
          ],
        }));
      }
    },
    [isOnline]
  );

  const flushSyncQueue = useCallback(() => {
    setDb((prev) => {
      if (prev.syncQueue.length === 0) return prev;
      return { ...prev, syncQueue: [] };
    });
    notify('Oflayn o‘zgarishlar lokal xotira bilan sinxronlandi', 'info');
  }, [notify]);

  // Automatically clear offline queue when connectivity returns
  useEffect(() => {
    if (!prevOnlineRef.current && isOnline && db.syncQueue.length > 0) {
      flushSyncQueue();
    }
    prevOnlineRef.current = isOnline;
  }, [isOnline, db.syncQueue.length, flushSyncQueue]);

  // Role switching (Workers & Clients cannot stay on restricted Admin-only financial/customer screens)
  const restrictedForWorker: NavSection[] = ['customers', 'finance', 'estimates', 'documents', 'settings', 'client-portal'];
  const switchRole = useCallback(
    (role: UserRole) => {
      setCurrentRole(role);
      if (role === 'client') {
        setActiveSection('client-portal');
      } else if (role === 'worker' && restrictedForWorker.includes(activeSection)) {
        setActiveSection('projects');
      } else if (role === 'admin' && activeSection === 'client-portal') {
        setActiveSection('dashboard');
      }
      notify(
        role === 'admin'
          ? 'Administrator rejimi faol'
          : role === 'worker'
            ? 'Ishchi (Worker) rejimi faol'
            : 'Mijoz portali faol',
        'info'
      );
    },
    [activeSection, notify]
  );

  const unlockWithRole = useCallback(
    (role: UserRole) => {
      setCurrentRole(role);
      setIsLocked(false);
      if (role === 'client') {
        setActiveSection('client-portal');
      } else if (role === 'worker' && restrictedForWorker.includes(activeSection)) {
        setActiveSection('projects');
      }
    },
    [activeSection]
  );

  const lockWorkspace = useCallback(() => {
    setIsLocked(true);
  }, []);

  const updateSecurity = useCallback((patch: Partial<SecuritySettings>) => {
    setDb((prev) => ({
      ...prev,
      security: { ...prev.security, ...patch },
    }));
  }, []);

  const queueMaterialsForEstimate = useCallback(
    (items: PendingEstimateMaterial[]) => {
      setPendingEstimateMaterials((prev) => [...prev, ...items]);
      if (currentRole !== 'admin') {
        notify('Smeta faqat Administrator rejimida mavjud', 'warning');
        return;
      }
      setActiveSection('estimates');
      notify('Hisoblangan materiallar smetaga yuborildi', 'info');
    },
    [notify, currentRole]
  );

  const consumePendingEstimateMaterials = useCallback(() => {
    const copy = pendingEstimateMaterials;
    if (copy.length > 0) setPendingEstimateMaterials([]);
    return copy;
  }, [pendingEstimateMaterials]);

  // Projects
  const addProject = useCallback(
    (project: Omit<Project, 'id' | 'createdAt'>): Project => {
      const created: Project = { ...project, id: generateId('proj'), createdAt: todayISO() };
      setDb((prev) => ({ ...prev, projects: [created, ...prev.projects] }));
      enqueueIfOffline('project:add', created.title);
      notify('Yangi loyiha muvaffaqiyatli qo‘shildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateProject = useCallback(
    (id: string, patch: Partial<Project>) => {
      setDb((prev) => ({
        ...prev,
        projects: prev.projects.map((p) => (p.id === id ? { ...p, ...patch } : p)),
      }));
      enqueueIfOffline('project:update', id);
    },
    [enqueueIfOffline]
  );

  const deleteProject = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        projects: prev.projects.filter((p) => p.id !== id),
        dailyReports: prev.dailyReports.filter((r) => r.projectId !== id),
      }));
      setSelectedProjectId((cur) => (cur === id ? null : cur));
      enqueueIfOffline('project:delete', id);
      notify('Loyiha o‘chirildi', 'info');
    },
    [notify, enqueueIfOffline]
  );

  // Daily Work Reports
  const addDailyReport = useCallback(
    (report: Omit<DailyWorkReport, 'id' | 'createdAt'>): DailyWorkReport => {
      const created: DailyWorkReport = {
        ...report,
        id: generateId('dr'),
        createdAt: todayISO(),
      };
      setDb((prev) => ({ ...prev, dailyReports: [created, ...prev.dailyReports] }));
      enqueueIfOffline('dailyReport:add', created.workerName);
      notify('Kunlik ish hisoboti saqlandi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateDailyReport = useCallback(
    (id: string, patch: Partial<DailyWorkReport>) => {
      setDb((prev) => ({
        ...prev,
        dailyReports: prev.dailyReports.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      }));
      notify('Hisobot holati yangilandi');
    },
    [notify]
  );

  const deleteDailyReport = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        dailyReports: prev.dailyReports.filter((r) => r.id !== id),
      }));
      notify('Hisobot o‘chirildi', 'info');
    },
    [notify]
  );

  // Workers
  const addWorker = useCallback(
    (worker: Omit<Worker, 'id' | 'createdAt'>): Worker => {
      const created: Worker = { ...worker, id: generateId('wrk'), createdAt: todayISO() };
      setDb((prev) => ({ ...prev, workers: [created, ...prev.workers] }));
      enqueueIfOffline('worker:add', created.fullName);
      notify('Ishchi qo‘shildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateWorker = useCallback(
    (id: string, patch: Partial<Worker>) => {
      setDb((prev) => ({
        ...prev,
        workers: prev.workers.map((w) => (w.id === id ? { ...w, ...patch } : w)),
      }));
      notify('Ishchi ma’lumotlari yangilandi');
    },
    [notify]
  );

  const deleteWorker = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        workers: prev.workers.filter((w) => w.id !== id),
        attendance: prev.attendance.filter((a) => a.workerId !== id),
        workerPayments: prev.workerPayments.filter((wp) => wp.workerId !== id),
      }));
      notify('Ishchi o‘chirildi', 'info');
    },
    [notify]
  );

  const upsertAttendance = useCallback(
    (record: Omit<AttendanceRecord, 'id'>) => {
      setDb((prev) => {
        const idx = prev.attendance.findIndex(
          (a) => a.workerId === record.workerId && a.date === record.date
        );
        if (idx >= 0) {
          const next = [...prev.attendance];
          next[idx] = { ...next[idx], ...record };
          return { ...prev, attendance: next };
        }
        return {
          ...prev,
          attendance: [{ ...record, id: generateId('att') }, ...prev.attendance],
        };
      });
      enqueueIfOffline('attendance:upsert', `${record.workerId} ${record.date}`);
      notify('Davomat saqlandi');
    },
    [notify, enqueueIfOffline]
  );

  const deleteAttendance = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, attendance: prev.attendance.filter((a) => a.id !== id) }));
      notify('Davomat yozuvi o‘chirildi', 'info');
    },
    [notify]
  );

  const addWorkerPayment = useCallback(
    (payment: Omit<WorkerPayment, 'id'>, syncFinance = true) => {
      const created: WorkerPayment = { ...payment, id: generateId('wp') };
      setDb((prev) => {
        const worker = prev.workers.find((w) => w.id === payment.workerId);
        const nextTransactions =
          syncFinance && payment.amount > 0
            ? [
                {
                  id: generateId('tr'),
                  type: 'xarajat' as const,
                  category: 'Mehnat haqi' as const,
                  amount: payment.amount,
                  date: payment.date,
                  projectId: payment.projectId || undefined,
                  description: `${worker?.fullName ?? 'Ishchi'} — ${payment.note || 'Ish haqi to‘lovi'}`,
                },
                ...prev.transactions,
              ]
            : prev.transactions;
        return {
          ...prev,
          workerPayments: [created, ...prev.workerPayments],
          transactions: nextTransactions,
        };
      });
      enqueueIfOffline('workerPayment:add', payment.workerId);
      notify('Ish haqi to‘lovi qayd etildi');
    },
    [notify, enqueueIfOffline]
  );

  const deleteWorkerPayment = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        workerPayments: prev.workerPayments.filter((wp) => wp.id !== id),
      }));
      notify('To‘lov yozuvi o‘chirildi', 'info');
    },
    [notify]
  );

  // Photo Analyses
  const addPhotoAnalysis = useCallback(
    (record: Omit<PhotoAnalysisRecord, 'id' | 'createdAt'>): PhotoAnalysisRecord => {
      const created: PhotoAnalysisRecord = {
        ...record,
        id: generateId('pa'),
        createdAt: todayISO(),
      };
      setDb((prev) => ({ ...prev, photoAnalyses: [created, ...prev.photoAnalyses] }));
      notify('Rasm tahlili saqlandi');
      return created;
    },
    [notify]
  );

  const deletePhotoAnalysis = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        photoAnalyses: prev.photoAnalyses.filter((r) => r.id !== id),
      }));
      notify('Tahlil o‘chirildi', 'info');
    },
    [notify]
  );

  // Customers
  const addCustomer = useCallback(
    (customer: Omit<Customer, 'id' | 'createdAt'>): Customer => {
      const created: Customer = { ...customer, id: generateId('cust'), createdAt: todayISO() };
      setDb((prev) => ({ ...prev, customers: [created, ...prev.customers] }));
      enqueueIfOffline('customer:add', created.fullName);
      notify('Yangi mijoz qo‘shildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateCustomer = useCallback(
    (id: string, patch: Partial<Customer>) => {
      setDb((prev) => ({
        ...prev,
        customers: prev.customers.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      }));
      notify('Mijoz ma’lumotlari yangilandi');
    },
    [notify]
  );

  const deleteCustomer = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, customers: prev.customers.filter((c) => c.id !== id) }));
      notify('Mijoz o‘chirildi', 'info');
    },
    [notify]
  );

  // Materials
  const addMaterial = useCallback(
    (material: Omit<MaterialItem, 'id' | 'updatedAt'>): MaterialItem => {
      const created: MaterialItem = { ...material, id: generateId('mat'), updatedAt: todayISO() };
      setDb((prev) => ({ ...prev, materials: [created, ...prev.materials] }));
      enqueueIfOffline('material:add', created.name);
      notify('Material omborga qo‘shildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateMaterial = useCallback(
    (id: string, patch: Partial<MaterialItem>) => {
      setDb((prev) => ({
        ...prev,
        materials: prev.materials.map((m) =>
          m.id === id ? { ...m, ...patch, updatedAt: todayISO() } : m
        ),
      }));
      notify('Material ma’lumoti yangilandi');
    },
    [notify]
  );

  const deleteMaterial = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        materials: prev.materials.filter((m) => m.id !== id),
        movements: prev.movements.filter((mv) => mv.materialId !== id),
      }));
      notify('Material o‘chirildi', 'info');
    },
    [notify]
  );

  const recordMovement = useCallback(
    (movement: Omit<InventoryMovement, 'id' | 'totalPrice'>, createFinanceExpense = false) => {
      const totalPrice = Math.max(0, movement.quantity * movement.unitPrice);
      const created: InventoryMovement = { ...movement, id: generateId('mov'), totalPrice };
      setDb((prev) => {
        const target = prev.materials.find((m) => m.id === movement.materialId);
        if (!target) return prev;
        const delta = movement.type === 'kirim' ? movement.quantity : -movement.quantity;
        const nextStock = Math.max(0, Number((target.stock + delta).toFixed(3)));
        const nextMaterials = prev.materials.map((m) =>
          m.id === movement.materialId
            ? {
                ...m,
                stock: nextStock,
                purchasePrice:
                  movement.type === 'kirim' && movement.unitPrice > 0
                    ? movement.unitPrice
                    : m.purchasePrice,
                updatedAt: movement.date,
              }
            : m
        );
        const nextTransactions =
          createFinanceExpense && movement.type === 'kirim' && totalPrice > 0
            ? [
                {
                  id: generateId('tr'),
                  type: 'xarajat' as const,
                  category: 'Materiallar' as const,
                  amount: totalPrice,
                  date: movement.date,
                  projectId: movement.projectId || undefined,
                  description: `${target.name} (${movement.quantity} ${target.unit}) xaridi`,
                },
                ...prev.transactions,
              ]
            : prev.transactions;
        return {
          ...prev,
          materials: nextMaterials,
          movements: [created, ...prev.movements],
          transactions: nextTransactions,
        };
      });
      enqueueIfOffline('movement:add', movement.materialId);
      notify(movement.type === 'kirim' ? 'Ombor kirimi qayd etildi' : 'Material chiqimi qayd etildi');
    },
    [notify, enqueueIfOffline]
  );

  // Transactions
  const addTransaction = useCallback(
    (tx: Omit<Transaction, 'id'>): Transaction => {
      const created: Transaction = { ...tx, id: generateId('tr') };
      setDb((prev) => ({ ...prev, transactions: [created, ...prev.transactions] }));
      enqueueIfOffline('tx:add', tx.description);
      notify(tx.type === 'tushum' ? 'Tushum qayd etildi' : 'Xarajat qayd etildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateTransaction = useCallback(
    (id: string, patch: Partial<Transaction>) => {
      setDb((prev) => ({
        ...prev,
        transactions: prev.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
      }));
      notify('Moliyaviy yozuv yangilandi');
    },
    [notify]
  );

  const deleteTransaction = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, transactions: prev.transactions.filter((t) => t.id !== id) }));
      notify('Moliyaviy yozuv o‘chirildi', 'info');
    },
    [notify]
  );

  // Estimates
  const addEstimate = useCallback(
    (est: Omit<Estimate, 'id' | 'updatedAt'>): Estimate => {
      const created: Estimate = { ...est, id: generateId('est'), updatedAt: todayISO() };
      setDb((prev) => ({ ...prev, estimates: [created, ...prev.estimates] }));
      enqueueIfOffline('estimate:add', created.number);
      notify('Smeta saqlandi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateEstimate = useCallback(
    (id: string, patch: Partial<Estimate>) => {
      setDb((prev) => ({
        ...prev,
        estimates: prev.estimates.map((e) =>
          e.id === id ? { ...e, ...patch, updatedAt: todayISO() } : e
        ),
      }));
      notify('Smeta yangilandi');
    },
    [notify]
  );

  const deleteEstimate = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, estimates: prev.estimates.filter((e) => e.id !== id) }));
      notify('Smeta o‘chirildi', 'info');
    },
    [notify]
  );

  // Calendar Events
  const addEvent = useCallback(
    (ev: Omit<CalendarEvent, 'id'>): CalendarEvent => {
      const created: CalendarEvent = { ...ev, id: generateId('ev') };
      setDb((prev) => ({ ...prev, events: [created, ...prev.events] }));
      enqueueIfOffline('event:add', created.title);
      notify('Kalendarga qo‘shildi');
      return created;
    },
    [notify, enqueueIfOffline]
  );

  const updateEvent = useCallback((id: string, patch: Partial<CalendarEvent>) => {
    setDb((prev) => ({
      ...prev,
      events: prev.events.map((e) => (e.id === id ? { ...e, ...patch } : e)),
    }));
  }, []);

  const deleteEvent = useCallback(
    (id: string) => {
      setDb((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
      notify('Vazifa o‘chirildi', 'info');
    },
    [notify]
  );

  // AI Chat
  const addChatMessage = useCallback((msg: Omit<ChatMessage, 'id' | 'timestamp'>): ChatMessage => {
    const created: ChatMessage = {
      ...msg,
      id: generateId('msg'),
      timestamp: new Date().toISOString(),
    };
    setDb((prev) => ({ ...prev, chatHistory: [...prev.chatHistory, created] }));
    return created;
  }, []);

  const clearChatHistory = useCallback(() => {
    const fresh = createDemoDatabase().chatHistory;
    setDb((prev) => ({ ...prev, chatHistory: fresh }));
    notify('Suhbat tarixi tozalandi', 'info');
  }, [notify]);

  // Smart House Estimator PRO
  const addCatalogProduct = useCallback(
    (product: Omit<CatalogProduct, 'id' | 'priceHistory'>): CatalogProduct => {
      const created: CatalogProduct = {
        ...product,
        id: generateId('cat'),
        updatedAt: product.updatedAt || todayISO(),
        priceHistory: [
          {
            date: product.updatedAt || todayISO(),
            price: product.price,
            supplier: product.supplier,
          },
        ],
      };
      setDb((prev) => ({ ...prev, catalogProducts: [created, ...prev.catalogProducts] }));
      notify('Mahsulot katalogga qo‘shildi');
      return created;
    },
    [notify]
  );

  const updateCatalogProduct = useCallback(
    (id: string, patch: Partial<CatalogProduct>) => {
      const today = todayISO();
      setDb((prev) => ({
        ...prev,
        catalogProducts: prev.catalogProducts.map((p) => {
          if (p.id !== id) return p;
          const priceChanged = patch.price !== undefined && patch.price !== p.price;
          const nextHistory = priceChanged
            ? [
                ...p.priceHistory,
                { date: today, price: patch.price!, supplier: patch.supplier ?? p.supplier },
              ]
            : p.priceHistory;
          return {
            ...p,
            ...patch,
            updatedAt: priceChanged ? today : (patch.updatedAt ?? p.updatedAt),
            priceHistory: nextHistory,
          };
        }),
      }));
      notify('Mahsulot narxi va ma’lumotlari yangilandi');
    },
    [notify]
  );

  const deleteCatalogProduct = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        catalogProducts: prev.catalogProducts.filter((p) => p.id !== id),
      }));
      notify('Mahsulot katalogdan o‘chirildi', 'info');
    },
    [notify]
  );

  const bulkImportCatalogProducts = useCallback(
    (items: Array<Omit<CatalogProduct, 'id' | 'priceHistory'>>): number => {
      if (items.length === 0) return 0;
      const created: CatalogProduct[] = items.map((item) => ({
        ...item,
        id: generateId('cat'),
        priceHistory: [{ date: item.updatedAt, price: item.price, supplier: item.supplier }],
      }));
      setDb((prev) => ({ ...prev, catalogProducts: [...created, ...prev.catalogProducts] }));
      notify(`${created.length} ta mahsulot CSV dan import qilindi`);
      return created.length;
    },
    [notify]
  );

  const saveSmartEstimate = useCallback(
    (est: SmartHouseEstimate): SmartHouseEstimate => {
      const today = todayISO();
      const isNew = !est.id || est.id === 'draft_current';
      const saved: SmartHouseEstimate = {
        ...est,
        id: isNew ? generateId('she') : est.id,
        createdAt: isNew ? today : est.createdAt,
        updatedAt: today,
      };
      setDb((prev) => {
        const exists = prev.smartEstimates.some((s) => s.id === saved.id);
        return {
          ...prev,
          smartEstimates: exists
            ? prev.smartEstimates.map((s) => (s.id === saved.id ? saved : s))
            : [saved, ...prev.smartEstimates],
        };
      });
      notify(isNew ? 'Yangi uy smetasi saqlandi' : 'Uy smetasi yangilandi');
      return saved;
    },
    [notify]
  );

  const deleteSmartEstimate = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        smartEstimates: prev.smartEstimates.filter((s) => s.id !== id),
      }));
      notify('Saqlangan smeta o‘chirildi', 'info');
    },
    [notify]
  );

  // Smart Material Finder & Marketplace
  const addMarketplaceProduct = useCallback(
    (product: Omit<MarketplaceProduct, 'id'>): MarketplaceProduct => {
      const updatedAt = product.updatedAt || todayISO();
      const created: MarketplaceProduct = {
        ...product,
        id: generateId('mp'),
        updatedAt,
        priceHistory:
          Array.isArray(product.priceHistory) && product.priceHistory.length > 0
            ? product.priceHistory
            : [{ date: updatedAt, price: product.price, supplier: product.supplierName }],
      };
      setDb((prev) => ({
        ...prev,
        marketplaceProducts: [created, ...prev.marketplaceProducts],
      }));
      notify('Mahsulot bozor katalogiga qo‘shildi');
      return created;
    },
    [notify]
  );

  const updateMarketplaceProduct = useCallback(
    (id: string, patch: Partial<MarketplaceProduct>) => {
      const today = todayISO();
      setDb((prev) => ({
        ...prev,
        marketplaceProducts: prev.marketplaceProducts.map((p) => {
          if (p.id !== id) return p;
          const priceChanged = patch.price !== undefined && patch.price !== p.price;
          const baseHistory =
            Array.isArray(p.priceHistory) && p.priceHistory.length > 0
              ? p.priceHistory
              : [{ date: p.updatedAt, price: p.price, supplier: p.supplierName }];
          const nextHistory = priceChanged
            ? [
                ...baseHistory,
                { date: today, price: patch.price!, supplier: patch.supplierName ?? p.supplierName },
              ]
            : baseHistory;
          return {
            ...p,
            ...patch,
            updatedAt: priceChanged ? today : (patch.updatedAt ?? p.updatedAt),
            priceHistory: nextHistory,
          };
        }),
      }));
      notify('Mahsulot ma’lumotlari yangilandi');
    },
    [notify]
  );

  const deleteMarketplaceProduct = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        marketplaceProducts: prev.marketplaceProducts.filter((p) => p.id !== id),
        regionalPrices: prev.regionalPrices.filter((r) => r.productId !== id),
      }));
      notify('Mahsulot bozor katalogidan o‘chirildi', 'info');
    },
    [notify]
  );

  const addSupplier = useCallback(
    (supplier: Omit<SupplierRecord, 'id' | 'createdAt'>): SupplierRecord => {
      const created: SupplierRecord = {
        ...supplier,
        id: generateId('sup'),
        createdAt: todayISO(),
      };
      setDb((prev) => ({ ...prev, suppliers: [created, ...prev.suppliers] }));
      notify('Yetkazib beruvchi qo‘shildi');
      return created;
    },
    [notify]
  );

  const updateSupplier = useCallback(
    (id: string, patch: Partial<SupplierRecord>) => {
      setDb((prev) => ({
        ...prev,
        suppliers: prev.suppliers.map((s) => (s.id === id ? { ...s, ...patch } : s)),
      }));
      notify('Yetkazib beruvchi ma’lumotlari yangilandi');
    },
    [notify]
  );

  const deleteSupplier = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        suppliers: prev.suppliers.filter((s) => s.id !== id),
      }));
      notify('Yetkazib beruvchi o‘chirildi', 'info');
    },
    [notify]
  );

  const addRegionalPrice = useCallback(
    (record: Omit<RegionalPriceRecord, 'id'>): RegionalPriceRecord => {
      const created: RegionalPriceRecord = {
        ...record,
        id: generateId('regp'),
        updatedAt: record.updatedAt || todayISO(),
      };
      setDb((prev) => ({ ...prev, regionalPrices: [created, ...prev.regionalPrices] }));
      notify('Hududiy narx saqlandi');
      return created;
    },
    [notify]
  );

  const updateRegionalPrice = useCallback(
    (id: string, patch: Partial<RegionalPriceRecord>) => {
      const today = todayISO();
      setDb((prev) => ({
        ...prev,
        regionalPrices: prev.regionalPrices.map((r) => {
          if (r.id !== id) return r;
          const priceChanged = patch.price !== undefined && patch.price !== r.price;
          return {
            ...r,
            ...patch,
            updatedAt: priceChanged ? today : (patch.updatedAt ?? r.updatedAt),
          };
        }),
      }));
      notify('Hududiy narx yangilandi');
    },
    [notify]
  );

  const deleteRegionalPrice = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        regionalPrices: prev.regionalPrices.filter((r) => r.id !== id),
      }));
      notify('Hududiy narx o‘chirildi', 'info');
    },
    [notify]
  );

  const addShoppingListItem = useCallback(
    (item: Omit<ShoppingListItem, 'id'>): ShoppingListItem => {
      const created: ShoppingListItem = { ...item, id: generateId('shop') };
      setDb((prev) => ({ ...prev, shoppingList: [created, ...prev.shoppingList] }));
      notify(
        item.requestedByRole === 'worker'
          ? 'Xarid so‘rovi ro‘yxatga qo‘shildi'
          : 'Material xarid ro‘yxatiga qo‘shildi'
      );
      return created;
    },
    [notify]
  );

  const updateShoppingListItem = useCallback(
    (id: string, patch: Partial<ShoppingListItem>) => {
      setDb((prev) => ({
        ...prev,
        shoppingList: prev.shoppingList.map((item) =>
          item.id === id ? { ...item, ...patch } : item
        ),
      }));
      notify('Xarid yozuvi yangilandi');
    },
    [notify]
  );

  const deleteShoppingListItem = useCallback(
    (id: string) => {
      setDb((prev) => ({
        ...prev,
        shoppingList: prev.shoppingList.filter((item) => item.id !== id),
      }));
      notify('Xarid yozuvi o‘chirildi', 'info');
    },
    [notify]
  );

  const updateSettings = useCallback((patch: Partial<UserSettings>) => {
    setDb((prev) => ({ ...prev, settings: { ...prev.settings, ...patch } }));
  }, []);

  const importDatabase = useCallback(
    (data: AppDatabase): boolean => {
      if (!isPlainObject(data) || !Array.isArray(data.projects) || !Array.isArray(data.customers)) {
        notify('Fayl formati noto‘g‘ri', 'error');
        return false;
      }
      const fallback = createDemoDatabase();
      setDb(normalizeDatabase(data, fallback, { isImport: true }));
      notify('Zaxira ma’lumotlari muvaffaqiyatli tiklandi');
      return true;
    },
    [notify]
  );

  const resetDemoData = useCallback(() => {
    const demo = createDemoDatabase();
    setDb((prev) => ({
      ...demo,
      settings: {
        ...demo.settings,
        theme: prev.settings.theme,
        language: prev.settings.language ?? demo.settings.language,
      },
    }));
    setSelectedProjectId(null);
    notify('Demo ma’lumotlari qayta tiklandi', 'info');
  }, [notify]);

  const clearAllRecords = useCallback(() => {
    setDb((prev) => ({
      projects: [],
      customers: [],
      materials: [],
      movements: [],
      transactions: [],
      estimates: [],
      events: [],
      workers: [],
      attendance: [],
      workerPayments: [],
      photoAnalyses: [],
      syncQueue: [],
      catalogProducts: prev.catalogProducts,
      smartEstimates: [],
      marketplaceProducts: prev.marketplaceProducts,
      suppliers: prev.suppliers,
      regionalPrices: prev.regionalPrices,
      shoppingList: [],
      dailyReports: [],
      chatHistory: createDemoDatabase().chatHistory,
      settings: prev.settings,
      security: prev.security,
    }));
    setSelectedProjectId(null);
    notify('Barcha yozuvlar tozalandi', 'warning');
  }, [notify]);

  return (
    <StoreContext.Provider
      value={{
        db,
        activeSection,
        setActiveSection,
        selectedProjectId,
        setSelectedProjectId,
        pendingEstimateMaterials,
        queueMaterialsForEstimate,
        consumePendingEstimateMaterials,
        toasts,
        notify,
        dismissToast,
        isOnline,
        flushSyncQueue,
        currentRole,
        isLocked,
        switchRole,
        unlockWithRole,
        lockWorkspace,
        updateSecurity,
        addProject,
        updateProject,
        deleteProject,
        addDailyReport,
        updateDailyReport,
        deleteDailyReport,
        addWorker,
        updateWorker,
        deleteWorker,
        upsertAttendance,
        deleteAttendance,
        addWorkerPayment,
        deleteWorkerPayment,
        addPhotoAnalysis,
        deletePhotoAnalysis,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addMaterial,
        updateMaterial,
        deleteMaterial,
        recordMovement,
        addTransaction,
        updateTransaction,
        deleteTransaction,
        addEstimate,
        updateEstimate,
        deleteEstimate,
        addEvent,
        updateEvent,
        deleteEvent,
        addChatMessage,
        clearChatHistory,
        addCatalogProduct,
        updateCatalogProduct,
        deleteCatalogProduct,
        bulkImportCatalogProducts,
        saveSmartEstimate,
        deleteSmartEstimate,
        addMarketplaceProduct,
        updateMarketplaceProduct,
        deleteMarketplaceProduct,
        addSupplier,
        updateSupplier,
        deleteSupplier,
        addRegionalPrice,
        updateRegionalPrice,
        deleteRegionalPrice,
        addShoppingListItem,
        updateShoppingListItem,
        deleteShoppingListItem,
        updateSettings,
        importDatabase,
        resetDemoData,
        clearAllRecords,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
