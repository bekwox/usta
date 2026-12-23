import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Bot,
  Box,
  Calculator,
  CalendarDays,
  Camera,
  CheckCircle2,
  Eye,
  FileSpreadsheet,
  FileText,
  FolderKanban,
  HardHat,
  Home,
  Info,
  LayoutDashboard,
  Lock,
  Menu,
  Moon,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Store,
  Sun,
  Users,
  Wallet,
  WifiOff,
  X,
} from 'lucide-react';
import type { NavSection, UserRole } from '../types';
import { useStore } from '../context/StoreContext';
import { todayISO } from '../utils/format';
import { isPriceOutdated } from '../utils/smartEstimatorEngine';
import { GROUP_LABELS, NAV_LABELS, ROLE_LABELS, UI_COPY, getLang } from '../utils/i18n';
import { SafeImage } from './ui/SafeImage';
import { BrandLogo } from './ui/BrandLogo';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { Modal } from './ui/Modal';

interface NavItem {
  id: NavSection;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'Asosiy' | 'Aqlli vositalar' | 'Biznes';
  adminOnly?: boolean;
  clientAllowed?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', label: 'Boshqaruv paneli', shortLabel: 'Asosiy', icon: LayoutDashboard, group: 'Asosiy' },
  { id: 'projects', label: 'Loyihalar', shortLabel: 'Loyiha', icon: FolderKanban, group: 'Asosiy' },
  { id: 'workforce', label: 'Ishchilar va davomat', shortLabel: 'Jamoa', icon: HardHat, group: 'Asosiy' },
  { id: 'calendar', label: 'Ish kalendari', shortLabel: 'Kalendar', icon: CalendarDays, group: 'Asosiy' },
  { id: 'client-portal', label: 'Mijoz portali', shortLabel: 'Portal', icon: Eye, group: 'Asosiy', clientAllowed: true },

  { id: 'smart-estimator', label: 'Uy Smetasi PRO', shortLabel: 'Uy Smeta', icon: Home, group: 'Aqlli vositalar' },
  { id: 'calculators', label: 'Kalkulyatorlar', shortLabel: 'Hisob', icon: Calculator, group: 'Aqlli vositalar' },
  { id: 'planner-3d', label: '3D Xona', shortLabel: '3D Xona', icon: Box, group: 'Aqlli vositalar' },
  { id: 'photo-ai', label: 'Foto tahlil AI', shortLabel: 'Foto AI', icon: Camera, group: 'Aqlli vositalar' },
  { id: 'ai', label: 'USTA AI', shortLabel: 'USTA AI', icon: Bot, group: 'Aqlli vositalar', clientAllowed: true },

  { id: 'estimates', label: 'Smeta generatori', shortLabel: 'Smeta', icon: FileSpreadsheet, group: 'Biznes', adminOnly: true },
  { id: 'documents', label: 'Hujjatlar markazi', shortLabel: 'Hujjat', icon: FileText, group: 'Biznes', adminOnly: true },
  { id: 'inventory', label: 'Ombor va materiallar', shortLabel: 'Ombor', icon: Package, group: 'Biznes' },
  { id: 'marketplace', label: 'Materiallar bozori', shortLabel: 'Bozor', icon: Store, group: 'Biznes', clientAllowed: true },
  { id: 'customers', label: 'Mijozlar', shortLabel: 'Mijozlar', icon: Users, group: 'Biznes', adminOnly: true },
  { id: 'finance', label: 'Moliya', shortLabel: 'Moliya', icon: Wallet, group: 'Biznes', adminOnly: true },
  { id: 'settings', label: 'Sozlamalar', shortLabel: 'Sozlama', icon: Settings, group: 'Biznes', adminOnly: true },
];

const NAV_GROUPS: NavItem['group'][] = ['Asosiy', 'Aqlli vositalar', 'Biznes'];

const MOBILE_BOTTOM_ADMIN: NavSection[] = ['dashboard', 'projects', 'smart-estimator', 'marketplace', 'ai'];
const MOBILE_BOTTOM_WORKER: NavSection[] = ['dashboard', 'projects', 'workforce', 'marketplace', 'calendar'];
const MOBILE_BOTTOM_CLIENT: NavSection[] = ['client-portal', 'marketplace', 'ai'];

const ROLE_OPTIONS: { id: UserRole; label: string }[] = [
  { id: 'admin', label: 'Admin' },
  { id: 'worker', label: 'Ishchi' },
  { id: 'client', label: 'Mijoz' },
];

export function Layout({ children }: { children: React.ReactNode }) {
  const {
    db,
    activeSection,
    setActiveSection,
    setSelectedProjectId,
    updateSettings,
    toasts,
    dismissToast,
    isOnline,
    flushSyncQueue,
    currentRole,
    switchRole,
    lockWorkspace,
  } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [notifOpen, setNotifOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const lang = getLang(db.settings.language);
  const t = UI_COPY[lang];
  const navCopy = NAV_LABELS[lang];
  const groupCopy = GROUP_LABELS[lang];
  const roleCopy = ROLE_LABELS[lang];
  const isAdmin = currentRole === 'admin';
  const today = todayISO();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setSearchOpen((prev) => !prev);
      } else if (e.key === 'Escape') {
        setNotifOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!notifOpen) return;
    const onClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
    };
    document.addEventListener('mousedown', onClickOutside);
    return () => document.removeEventListener('mousedown', onClickOutside);
  }, [notifOpen]);

  const visibleNavItems = NAV_ITEMS.filter((item) => {
    if (currentRole === 'admin') return true;
    if (currentRole === 'client') return Boolean(item.clientAllowed);
    return !item.adminOnly && item.id !== 'client-portal';
  });

  const currentNav = visibleNavItems.find((item) => item.id === activeSection) ?? visibleNavItems[0];
  const lowStockCount = db.materials.filter((m) => m.stock <= m.minStock).length;
  const mobileIds =
    currentRole === 'admin'
      ? MOBILE_BOTTOM_ADMIN
      : currentRole === 'client'
        ? MOBILE_BOTTOM_CLIENT
        : MOBILE_BOTTOM_WORKER;

  const liveNotifications = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      tone: 'danger' | 'warning' | 'info';
      section: NavSection;
    }> = [];
    if (currentRole === 'client') return list;

    const overdue = db.events.filter((e) => !e.completed && e.date < today).length;
    if (overdue > 0) {
      list.push({
        id: 'hdr_overdue',
        title:
          lang === 'ru'
            ? `${overdue} просроченных задач`
            : lang === 'en'
              ? `${overdue} overdue tasks`
              : `${overdue} ta muddati o‘tgan vazifa`,
        detail:
          lang === 'ru'
            ? 'Проверьте календарь работ.'
            : lang === 'en'
              ? 'Check your schedule calendar.'
              : 'Ish kalendarida kechikkan eslatmalar bor.',
        tone: 'danger',
        section: 'calendar',
      });
    }
    if (lowStockCount > 0) {
      list.push({
        id: 'hdr_lowstock',
        title:
          lang === 'ru'
            ? `${lowStockCount} материалов заканчивается`
            : lang === 'en'
              ? `${lowStockCount} low-stock items`
              : `${lowStockCount} ta material kam qoldi`,
        detail:
          lang === 'ru'
            ? 'Ниже минимального остатка на складе.'
            : lang === 'en'
              ? 'Below minimum warehouse threshold.'
              : 'Omborda minimum miqdordan past.',
        tone: 'warning',
        section: 'inventory',
      });
    }
    if (isAdmin) {
      const pendingShop = db.shoppingList.filter(
        (i) => i.requestedByRole === 'worker' && i.deliveryStatus === 'Kutilmoqda'
      ).length;
      if (pendingShop > 0) {
        list.push({
          id: 'hdr_shop',
          title:
            lang === 'ru'
              ? `${pendingShop} заявок на закупку`
              : lang === 'en'
                ? `${pendingShop} purchase requests`
                : `${pendingShop} ta xarid so‘rovi`,
          detail:
            lang === 'ru'
              ? 'Ожидает подтверждения администратора.'
              : lang === 'en'
                ? 'Awaiting administrator approval.'
                : 'Ishchilardan tasdiqlash kutilmoqda.',
          tone: 'info',
          section: 'marketplace',
        });
      }
      const outdated = db.marketplaceProducts.filter((p) => isPriceOutdated(p.updatedAt, 30)).length;
      if (outdated > 0) {
        list.push({
          id: 'hdr_outdated',
          title:
            lang === 'ru'
              ? `${outdated} устаревших цен`
              : lang === 'en'
                ? `${outdated} outdated prices`
                : `${outdated} ta bozor narxi eskirgan`,
          detail:
            lang === 'ru'
              ? 'Обновите цены старше 30 дней.'
              : lang === 'en'
                ? 'Update prices older than 30 days.'
                : '30 kundan oshgan narxlarni yangilang.',
          tone: 'warning',
          section: 'marketplace',
        });
      }
    }
    const newReports = db.dailyReports.filter((r) => r.status === 'Yangi').length;
    if (newReports > 0) {
      list.push({
        id: 'hdr_reports',
        title:
          lang === 'ru'
            ? `${newReports} новых ежедневных отчётов`
            : lang === 'en'
              ? `${newReports} new daily reports`
              : `${newReports} ta yangi kunlik hisobot`,
        detail:
          lang === 'ru'
            ? 'Откройте раздел проектов для проверки.'
            : lang === 'en'
              ? 'Open Projects to review site reports.'
              : 'Loyihalar bo‘limida tekshiring.',
        tone: 'info',
        section: 'projects',
      });
    }
    return list;
  }, [currentRole, isAdmin, db.events, db.shoppingList, db.marketplaceProducts, db.dailyReports, lowStockCount, today, lang]);

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: Array<{
      id: string;
      title: string;
      subtitle: string;
      kind: string;
      section: NavSection;
      projectId?: string;
    }> = [];

    const allowed = new Set(visibleNavItems.map((n) => n.id));

    if (allowed.has('projects')) {
      db.projects.forEach((p) => {
        if (
          p.title.toLowerCase().includes(q) ||
          p.location.toLowerCase().includes(q) ||
          p.status.toLowerCase().includes(q)
        ) {
          results.push({
            id: `p_${p.id}`,
            title: p.title,
            subtitle: `${p.location || '—'} · ${p.status}`,
            kind: navCopy.projects.shortLabel,
            section: 'projects',
            projectId: p.id,
          });
        }
      });
    }
    if (allowed.has('customers')) {
      db.customers.forEach((c) => {
        if (c.fullName.toLowerCase().includes(q) || c.phone.toLowerCase().includes(q)) {
          results.push({
            id: `c_${c.id}`,
            title: c.fullName,
            subtitle: c.phone,
            kind: navCopy.customers.shortLabel,
            section: 'customers',
          });
        }
      });
    }
    if (allowed.has('workforce')) {
      db.workers.forEach((w) => {
        if (w.fullName.toLowerCase().includes(q) || w.specialty.toLowerCase().includes(q)) {
          results.push({
            id: `w_${w.id}`,
            title: w.fullName,
            subtitle: w.specialty,
            kind: navCopy.workforce.shortLabel,
            section: 'workforce',
          });
        }
      });
    }
    if (allowed.has('inventory')) {
      db.materials.forEach((m) => {
        if (m.name.toLowerCase().includes(q) || m.category.toLowerCase().includes(q)) {
          results.push({
            id: `m_${m.id}`,
            title: m.name,
            subtitle: `${m.stock} ${m.unit} · ${m.category}`,
            kind: navCopy.inventory.shortLabel,
            section: 'inventory',
          });
        }
      });
    }
    if (allowed.has('marketplace')) {
      db.marketplaceProducts.forEach((mp) => {
        const kw = (mp.keywords ?? []).join(' ').toLowerCase();
        if (
          mp.name.toLowerCase().includes(q) ||
          mp.brand.toLowerCase().includes(q) ||
          mp.supplierName.toLowerCase().includes(q) ||
          kw.includes(q)
        ) {
          results.push({
            id: `mp_${mp.id}`,
            title: mp.name,
            subtitle: `${mp.brand} · ${mp.supplierName}`,
            kind: navCopy.marketplace.shortLabel,
            section: 'marketplace',
          });
        }
      });
    }
    if (allowed.has('estimates')) {
      db.estimates.forEach((e) => {
        if (e.number.toLowerCase().includes(q) || e.projectName.toLowerCase().includes(q)) {
          results.push({
            id: `est_${e.id}`,
            title: `${e.number} — ${e.projectName}`,
            subtitle: e.customerName,
            kind: navCopy.estimates.shortLabel,
            section: 'estimates',
          });
        }
      });
    }
    if (allowed.has('smart-estimator')) {
      db.smartEstimates.forEach((se) => {
        if (
          (se.estimateNumber ?? '').toLowerCase().includes(q) ||
          se.property.projectName.toLowerCase().includes(q) ||
          se.property.customerName.toLowerCase().includes(q)
        ) {
          results.push({
            id: `se_${se.id}`,
            title: se.property.projectName || se.estimateNumber || 'Uy Smetasi PRO',
            subtitle: se.property.customerName || se.property.address,
            kind: navCopy['smart-estimator'].shortLabel,
            section: 'smart-estimator',
          });
        }
      });
    }

    return results.slice(0, 14);
  }, [searchQuery, visibleNavItems, db.projects, db.customers, db.workers, db.materials, db.marketplaceProducts, db.estimates, db.smartEstimates, navCopy]);

  const handleSelectSection = (id: NavSection) => {
    setActiveSection(id);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  };

  const toggleTheme = () => {
    updateSettings({ theme: db.settings.theme === 'dark' ? 'light' : 'dark' });
  };

  const toggleLanguage = () => {
    const next = lang === 'uz' ? 'en' : lang === 'en' ? 'ru' : 'uz';
    updateSettings({ language: next });
  };

  const renderRoleSwitcher = (compact = false) => {
    if (compact) {
      const nextRole: UserRole =
        currentRole === 'admin' ? 'worker' : currentRole === 'worker' ? 'client' : 'admin';
      return (
        <button
          type="button"
          onClick={() => switchRole(nextRole)}
          title={`${roleCopy[currentRole].full}`}
          aria-label={roleCopy[currentRole].full}
          className="w-full h-10 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-slate-100/80 dark:bg-[#0B1221] flex items-center justify-center text-xs font-semibold text-cyan-600 dark:text-cyan-400 hover:border-cyan-500/50 transition-colors"
        >
          {roleCopy[currentRole].short.charAt(0).toUpperCase()}
        </button>
      );
    }

    return (
      <div className="p-1 rounded-xl bg-slate-100 dark:bg-[#09101E] border border-slate-200/80 dark:border-[#1E2C47] grid grid-cols-3 gap-1">
        {ROLE_OPTIONS.map((role) => {
          const active = currentRole === role.id;
          return (
            <button
              key={role.id}
              type="button"
              onClick={() => switchRole(role.id)}
              className={`py-1.5 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#172540] text-blue-600 dark:text-cyan-300 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              {roleCopy[role.id].short}
            </button>
          );
        })}
      </div>
    );
  };

  const renderNavList = (onPick: (id: NavSection) => void, collapsed = false) => (
    <div className="space-y-5">
      {NAV_GROUPS.map((group) => {
        const items = visibleNavItems.filter((i) => i.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="space-y-1">
            {!collapsed && (
              <div className="px-3 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                {groupCopy[group]}
              </div>
            )}
            {items.map((item) => {
              const Icon = item.icon;
              const active = activeSection === item.id;
              const label = navCopy[item.id].label;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onPick(item.id)}
                  title={collapsed ? label : undefined}
                  aria-label={label}
                  className={`group relative w-full flex items-center ${
                    collapsed ? 'justify-center px-2 py-2.5' : 'justify-between gap-3 px-3 py-2.5'
                  } rounded-xl text-sm font-medium transition-all duration-150 whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-cyan-500 ${
                    active
                      ? 'bg-gradient-to-r from-blue-600/15 to-cyan-500/10 text-blue-700 dark:text-white border border-blue-500/25 dark:border-cyan-500/25 shadow-xs'
                      : 'border border-transparent text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-[#131F35] hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-[18px] h-[18px] shrink-0 transition-colors ${
                        active
                          ? 'text-blue-600 dark:text-[#D4A843]'
                          : 'text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200'
                      }`}
                    />
                    {!collapsed && <span className="truncate">{label}</span>}
                  </span>
                  {!collapsed && item.id === 'inventory' && lowStockCount > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-amber-600 dark:text-amber-400 shrink-0">
                      {lowStockCount} {t.lowSuffix}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen flex usta-ambient-bg text-slate-900 dark:text-slate-100">
      {/* Desktop Collapsible Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-slate-200/80 dark:border-[#1E2C47] glass-surface sticky top-0 h-screen transition-[width] duration-200 ease-out no-print ${
          sidebarCollapsed ? 'w-[78px]' : 'w-[268px]'
        }`}
      >
        <div
          className={`h-16 flex items-center border-b border-slate-200/80 dark:border-[#1E2C47] shrink-0 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          <button
            type="button"
            onClick={() => handleSelectSection(currentRole === 'client' ? 'client-portal' : 'dashboard')}
            className="text-left focus-visible:outline-2 focus-visible:outline-cyan-500 rounded-lg min-w-0"
          >
            <BrandLogo size="md" showText={!sidebarCollapsed} />
          </button>
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setSidebarCollapsed(true)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors shrink-0"
              aria-label="Menyuni yig‘ish"
              title="Menyuni yig‘ish"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>

        {sidebarCollapsed && (
          <div className="pt-3 px-2 flex justify-center">
            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              className="w-full h-9 rounded-lg flex items-center justify-center text-slate-400 hover:text-cyan-400 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors"
              aria-label="Menyuni kengaytirish"
              title="Menyuni kengaytirish"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
          </div>
        )}

        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Asosiy navigatsiya">
          {renderNavList(handleSelectSection, sidebarCollapsed)}
        </nav>

        <div className="p-3 border-t border-slate-200/80 dark:border-[#1E2C47] space-y-2.5 shrink-0">
          {renderRoleSwitcher(sidebarCollapsed)}

          <div className={`flex items-center ${sidebarCollapsed ? 'flex-col gap-2' : 'justify-between gap-2'}`}>
            <button
              type="button"
              onClick={() =>
                handleSelectSection(
                  currentRole === 'admin'
                    ? 'settings'
                    : currentRole === 'client'
                      ? 'client-portal'
                      : 'dashboard'
                )
              }
              className={`flex items-center gap-2.5 text-left rounded-xl p-1.5 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors min-w-0 ${
                sidebarCollapsed ? 'justify-center' : 'flex-1'
              }`}
              title={db.settings.masterName}
            >
              <SafeImage
                src={db.settings.avatarUrl}
                alt={db.settings.masterName}
                className="w-8 h-8 rounded-lg object-cover shrink-0 ring-1 ring-slate-200 dark:ring-[#1E2C47]"
              />
              {!sidebarCollapsed && (
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {db.settings.masterName}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {roleCopy[currentRole].full}
                  </div>
                </div>
              )}
            </button>
            <button
              type="button"
              onClick={lockWorkspace}
              className="p-2 rounded-lg text-slate-400 hover:text-[#D4A843] hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors shrink-0"
              title={t.lockScreen}
              aria-label={t.lockScreen}
            >
              <Lock className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Drawer Overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/70 backdrop-blur-xs no-print"
          onClick={() => setMobileMenuOpen(false)}
        >
          <aside
            className="w-72 max-w-[86vw] h-full bg-white dark:bg-[#0A1120] border-r border-slate-200 dark:border-[#1E2C47] flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 flex items-center justify-between border-b border-slate-200 dark:border-[#1E2C47]">
              <BrandLogo size="md" />
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Menyuni yopish"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 overflow-y-auto px-3 py-4">
              {renderNavList(handleSelectSection, false)}
            </nav>
            <div className="p-3 border-t border-slate-200 dark:border-[#1E2C47] space-y-2.5">
              {renderRoleSwitcher(false)}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  lockWorkspace();
                }}
                className="w-full py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300 flex items-center justify-center gap-2"
              >
                <Lock className="w-3.5 h-3.5" />
                Ekranni qulflash
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Refined Glass Top Header */}
        <header className="h-14 lg:h-16 sticky top-0 z-30 border-b border-slate-200/80 dark:border-[#1E2C47] glass-surface px-4 lg:px-8 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131F35] shrink-0"
              aria-label="Menyuni ochish"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-slate-500 dark:text-slate-400 whitespace-nowrap shrink-0">
                USTA PRO AI
              </span>
              <span className="hidden sm:inline text-slate-300 dark:text-slate-600 shrink-0">/</span>
              <h1 className="font-semibold text-slate-900 dark:text-white truncate">
                {currentNav ? navCopy[currentNav.id].label : 'USTA PRO AI'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {(!isOnline || db.syncQueue.length > 0) && (
              <button
                type="button"
                onClick={() => {
                  if (isOnline && db.syncQueue.length > 0) flushSyncQueue();
                }}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap shrink-0 ${
                  !isOnline
                    ? 'border-amber-500/40 bg-amber-500/10 text-amber-600 dark:text-amber-300'
                    : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-600 dark:text-cyan-300'
                }`}
              >
                {!isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>{!isOnline ? t.offline : `${db.syncQueue.length} ${t.queued}`}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setSearchOpen(true);
                setNotifOpen(false);
              }}
              className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors shrink-0"
              aria-label={t.searchButton}
              title={`${t.searchButton} (Ctrl+K)`}
            >
              <Search className="w-4 h-4" />
              <span className="hidden md:inline text-xs font-medium whitespace-nowrap">{t.searchButton}</span>
            </button>

            {currentRole !== 'client' && (
              <div ref={notifRef} className="relative shrink-0">
                <button
                  type="button"
                  onClick={() => setNotifOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors whitespace-nowrap"
                  aria-label={t.notificationsTitle}
                  title={t.notificationsTitle}
                >
                  <Bell className={`w-4 h-4 ${liveNotifications.length > 0 ? 'text-[#D4A843]' : ''}`} />
                  {liveNotifications.length > 0 && (
                    <span className="text-[11px] font-mono font-semibold tabular-nums text-[#B88B28] dark:text-[#D4A843]">
                      {liveNotifications.length}
                    </span>
                  )}
                </button>
                {notifOpen && (
                  <div className="fixed sm:absolute right-4 sm:right-0 top-16 sm:top-12 w-[calc(100vw-2rem)] sm:w-80 rounded-2xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0D1526] shadow-2xl p-4 space-y-3 z-50">
                    <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-[#1E2C47]">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                        {t.notificationsTitle}
                      </h3>
                      <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {liveNotifications.length}
                      </span>
                    </div>
                    {liveNotifications.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                        {t.notificationsEmpty} {t.notificationsAllClear}
                      </p>
                    ) : (
                      <ul className="space-y-2 max-h-72 overflow-y-auto">
                        {liveNotifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => handleSelectSection(n.section)}
                              className="w-full text-left p-2.5 rounded-xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-cyan-500/40 bg-slate-50/70 dark:bg-[#091121] transition-colors"
                            >
                              <p
                                className={`text-xs font-semibold ${
                                  n.tone === 'danger'
                                    ? 'text-red-500'
                                    : n.tone === 'warning'
                                      ? 'text-amber-600 dark:text-amber-400'
                                      : 'text-cyan-600 dark:text-cyan-400'
                                }`}
                              >
                                {n.title}
                              </p>
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                                {n.detail}
                              </p>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleLanguage}
              className="px-2.5 py-2 rounded-xl border border-slate-200 dark:border-[#1E2C47] text-xs font-mono font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors whitespace-nowrap shrink-0"
              aria-label={t.languageLabel}
              title={`${t.languageLabel}: UZ / EN / RU`}
            >
              {lang.toUpperCase()}
            </button>

            <PWAInstallButton compact />

            <button
              type="button"
              onClick={toggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131F35] transition-colors shrink-0"
              aria-label={db.settings.theme === 'dark' ? 'Yorug‘ rejim' : 'Tungi rejim'}
              title={db.settings.theme === 'dark' ? 'Yorug‘ rejim' : 'Tungi rejim'}
            >
              {db.settings.theme === 'dark' ? (
                <Sun className="w-4 h-4 text-[#D4A843]" />
              ) : (
                <Moon className="w-4 h-4 text-slate-700" />
              )}
            </button>

            {currentRole === 'admin' && activeSection !== 'smart-estimator' && (
              <button
                type="button"
                onClick={() => handleSelectSection('smart-estimator')}
                className="hidden sm:inline-flex px-3.5 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-xs sm:text-sm font-medium transition-all shadow-sm shadow-blue-600/20 whitespace-nowrap shrink-0"
              >
                {t.newEstimate}
              </button>
            )}
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-24 lg:pb-10">
          <div key={activeSection} className="view-transition">
            {children}
          </div>
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav
        className={`fixed bottom-0 inset-x-0 z-40 lg:hidden h-16 border-t border-slate-200/80 dark:border-[#1E2C47] glass-surface grid no-print ${
          mobileIds.length === 3 ? 'grid-cols-3' : 'grid-cols-5'
        }`}
        aria-label="Tezkor navigatsiya"
      >
        {mobileIds.map((id) => {
          const item = NAV_ITEMS.find((n) => n.id === id);
          if (!item) return null;
          const Icon = item.icon;
          const active = activeSection === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => handleSelectSection(id)}
              className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                active
                  ? 'text-blue-600 dark:text-[#D4A843]'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="truncate max-w-full px-1">{navCopy[item.id].shortLabel}</span>
            </button>
          );
        })}
      </nav>

      {/* Global Instant Search Modal (Ctrl+K) */}
      <Modal
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearchQuery('');
        }}
        title={t.searchButton}
        maxWidthClass="max-w-xl"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#091121] text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
            />
          </div>

          {!searchQuery.trim() ? (
            <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
              {t.searchHint}
            </p>
          ) : searchResults.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6 text-center">
              {t.searchEmpty}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47] max-h-80 overflow-y-auto">
              {searchResults.map((res) => (
                <li key={res.id}>
                  <button
                    type="button"
                    onClick={() => {
                      if (res.projectId) setSelectedProjectId(res.projectId);
                      handleSelectSection(res.section);
                      setSearchOpen(false);
                      setSearchQuery('');
                    }}
                    className="w-full text-left py-2.5 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#131F35] flex items-center justify-between gap-3 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-slate-900 dark:text-white truncate">
                        {res.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {res.subtitle}
                      </p>
                    </div>
                    <span className="text-[11px] font-medium text-cyan-600 dark:text-cyan-400 shrink-0">
                      {res.kind}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </Modal>

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none no-print"
          aria-live="polite"
        >
          {toasts.map((t) => {
            const Icon =
              t.tone === 'error' || t.tone === 'warning'
                ? AlertTriangle
                : t.tone === 'info'
                  ? Info
                  : CheckCircle2;
            const accent =
              t.tone === 'error'
                ? 'text-red-500'
                : t.tone === 'warning'
                  ? 'text-amber-500'
                  : t.tone === 'info'
                    ? 'text-cyan-400'
                    : 'text-emerald-500';
            return (
              <div
                key={t.id}
                className="pointer-events-auto glass-panel flex items-center justify-between gap-3 px-4 py-3 rounded-xl border border-slate-200 dark:border-[#1E2C47] shadow-xl text-sm text-slate-900 dark:text-slate-100"
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${accent}`} />
                  <span className="truncate">{t.message}</span>
                </span>
                <button
                  type="button"
                  onClick={() => dismissToast(t.id)}
                  className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 shrink-0"
                  aria-label="Yopish"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
