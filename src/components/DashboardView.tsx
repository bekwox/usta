import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  Box,
  Briefcase,
  Camera,
  Check,
  CheckCircle2,
  Eye,
  FolderKanban,
  Home,
  Plus,
  Store,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import type { ProjectStatus } from '../types';
import {
  formatUZS,
  formatUzDate,
  monthKeyFromISO,
  monthLabelUz,
  todayISO,
} from '../utils/format';
import { isPriceOutdated } from '../utils/smartEstimatorEngine';
import { UI_COPY, getLang } from '../utils/i18n';
import { formatCurrencyAmount } from '../utils/localization';
import { BrandLogo } from './ui/BrandLogo';

function statusTextClass(status: ProjectStatus): string {
  switch (status) {
    case 'Jarayonda':
      return 'text-cyan-600 dark:text-cyan-400';
    case 'Tugallandi':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Kutilmoqda':
      return 'text-amber-600 dark:text-amber-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function DashboardView() {
  const {
    db,
    currentRole,
    setActiveSection,
    setSelectedProjectId,
    updateEvent,
    updateProject,
    switchRole,
  } = useStore();
  const isAdmin = currentRole === 'admin';
  const lang = getLang(db.settings.language);
  const t = UI_COPY[lang];
  const currency = db.settings.currency || 'UZS';
  const fmtMoney = (val: number, compact = false) =>
    formatCurrencyAmount(val, currency, lang, compact);
  const [chartType, setChartType] = useState<'bar' | 'area'>('area');
  const today = todayISO();

  const stats = useMemo(() => {
    const totalProjects = db.projects.length;
    const activeOrders = db.projects.filter(
      (p) => p.status === 'Jarayonda' || p.status === 'Yangi'
    ).length;
    const completedProjects = db.projects.filter((p) => p.status === 'Tugallandi').length;

    const eventTasksToday = db.events.filter((e) => e.date === today && !e.completed).length;
    const projectTasksToday = db.projects.reduce(
      (acc, p) => acc + p.tasks.filter((t) => t.dueDate === today && !t.completed).length,
      0
    );

    const totalIncome = db.transactions
      .filter((t) => t.type === 'tushum')
      .reduce((acc, t) => acc + t.amount, 0);
    const totalExpense = db.transactions
      .filter((t) => t.type === 'xarajat')
      .reduce((acc, t) => acc + t.amount, 0);
    const estimatedProfit = totalIncome - totalExpense;

    const totalContract = db.projects.reduce((acc, p) => acc + p.contractAmount, 0);
    const remainingDebt = Math.max(0, totalContract - totalIncome);

    const todayPresentWorkers = db.attendance.filter(
      (a) => a.date === today && (a.status === 'Keldi' || a.status === 'Yarim kun')
    ).length;

    const allStages = db.projects.flatMap((p) => p.stages ?? []);
    const avgStageProgress =
      allStages.length > 0
        ? Math.round(allStages.reduce((s, st) => s + st.progress, 0) / allStages.length)
        : 0;

    const statusBreakdown = {
      Yangi: db.projects.filter((p) => p.status === 'Yangi').length,
      Jarayonda: db.projects.filter((p) => p.status === 'Jarayonda').length,
      Kutilmoqda: db.projects.filter((p) => p.status === 'Kutilmoqda').length,
      Tugallandi: completedProjects,
    };

    return {
      totalProjects,
      activeOrders,
      completedProjects,
      todayTasks: eventTasksToday + projectTasksToday,
      totalIncome,
      totalExpense,
      estimatedProfit,
      remainingDebt,
      todayPresentWorkers,
      avgStageProgress,
      hasStages: allStages.length > 0,
      statusBreakdown,
    };
  }, [db.projects, db.events, db.transactions, db.attendance, today]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<string, { month: string; key: string; tushum: number; xarajat: number }>();
    for (const tx of db.transactions) {
      const key = monthKeyFromISO(tx.date);
      if (!map.has(key)) {
        map.set(key, { key, month: monthLabelUz(key), tushum: 0, xarajat: 0 });
      }
      const entry = map.get(key)!;
      if (tx.type === 'tushum') entry.tushum += tx.amount;
      else entry.xarajat += tx.amount;
    }
    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-6)
      .map((item) => ({
        ...item,
        tushumMln: Number((item.tushum / 1_000_000).toFixed(2)),
        xarajatMln: Number((item.xarajat / 1_000_000).toFixed(2)),
      }));
  }, [db.transactions]);

  const upcomingItems = useMemo(() => {
    const evs = db.events
      .filter((e) => !e.completed)
      .map((e) => ({
        id: e.id,
        source: 'event' as const,
        projectId: e.projectId,
        title: e.title,
        date: e.date,
        time: e.time,
        typeLabel:
          e.type === 'uchrashuv'
            ? 'Uchrashuv'
            : e.type === 'eslatma'
              ? 'Eslatma'
              : e.type === 'muddat'
                ? 'Muddat'
                : 'Vazifa',
      }));

    const pTasks = db.projects.flatMap((p) =>
      p.tasks
        .filter((t) => !t.completed)
        .map((t) => ({
          id: t.id,
          source: 'project' as const,
          projectId: p.id,
          title: t.title,
          date: t.dueDate,
          time: '',
          typeLabel: p.title,
        }))
    );

    return [...evs, ...pTasks]
      .sort((a, b) => a.date.localeCompare(b.date))
      .slice(0, 6);
  }, [db.events, db.projects]);

  const activeProjectsProgress = useMemo(() => {
    return db.projects
      .filter((p) => p.status !== 'Tugallandi')
      .slice(0, 4)
      .map((p) => {
        const stages = p.stages ?? [];
        const progress =
          stages.length > 0
            ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
            : 0;
        const workerSet = new Set(stages.flatMap((s) => s.assignedWorkerIds ?? []));
        return {
          project: p,
          progress,
          workerCount: workerSet.size,
        };
      });
  }, [db.projects]);

  const recentProjects = useMemo(() => {
    return [...db.projects]
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5);
  }, [db.projects]);

  const lowStockMaterials = useMemo(
    () => db.materials.filter((m) => m.stock <= m.minStock).slice(0, 4),
    [db.materials]
  );

  // Real system notifications derived directly from live data (no fake telemetry)
  const notifications = useMemo(() => {
    const list: Array<{
      id: string;
      title: string;
      detail: string;
      tone: 'warning' | 'info' | 'danger';
      action: () => void;
    }> = [];

    const overdueTasks = db.events.filter((e) => !e.completed && e.date < today).length;
    if (overdueTasks > 0) {
      list.push({
        id: 'n_overdue',
        title: `${overdueTasks} ta muddati o‘tgan vazifa`,
        detail: 'Ish kalendarida kechikkan eslatmalar mavjud.',
        tone: 'danger',
        action: () => setActiveSection('calendar'),
      });
    }
    if (lowStockMaterials.length > 0) {
      list.push({
        id: 'n_lowstock',
        title: `${lowStockMaterials.length} ta material kam qoldi`,
        detail: `${lowStockMaterials[0].name} va boshqalar omborda minimumdan past.`,
        tone: 'warning',
        action: () => setActiveSection('inventory'),
      });
    }
    const pendingRequests = db.shoppingList.filter(
      (i) => i.requestedByRole === 'worker' && i.deliveryStatus === 'Kutilmoqda'
    ).length;
    if (pendingRequests > 0) {
      list.push({
        id: 'n_shop',
        title: `${pendingRequests} ta yangi xarid so‘rovi`,
        detail: 'Ishchilardan materiallar bo‘yicha tasdiqlash kutilmoqda.',
        tone: 'info',
        action: () => setActiveSection('marketplace'),
      });
    }
    const outdatedCount = db.marketplaceProducts.filter((p) => isPriceOutdated(p.updatedAt, 30)).length;
    if (outdatedCount > 0) {
      list.push({
        id: 'n_outdated',
        title: `${outdatedCount} ta bozor narxi eskirgan`,
        detail: '30 kundan oshgan narxlarni Materiallar bozorida yangilang.',
        tone: 'warning',
        action: () => setActiveSection('marketplace'),
      });
    }
    const newReports = db.dailyReports.filter((r) => r.status === 'Yangi').length;
    if (newReports > 0) {
      list.push({
        id: 'n_daily_reports',
        title: `${newReports} ta yangi kunlik ish hisoboti`,
        detail: 'Loyihalar bo‘limida ustalarning kunlik hisobotlarini tekshiring.',
        tone: 'info',
        action: () => setActiveSection('projects'),
      });
    }
    return list;
  }, [db.events, db.shoppingList, db.marketplaceProducts, db.dailyReports, lowStockMaterials, today, setActiveSection]);

  const recentActivity = useMemo(() => {
    const items: { id: string; date: string; text: string; meta: string; tone: string }[] = [];
    if (isAdmin) {
      db.transactions.slice(0, 4).forEach((t) => {
        items.push({
          id: `tx_${t.id}`,
          date: t.date,
          text: t.description,
          meta: `${t.type === 'tushum' ? '+' : '-'}${formatUZS(t.amount, true)}`,
          tone: t.type === 'tushum' ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-600 dark:text-slate-300',
        });
      });
    }
    db.movements.slice(0, 3).forEach((m) => {
      const mat = db.materials.find((x) => x.id === m.materialId);
      items.push({
        id: `mv_${m.id}`,
        date: m.date,
        text: `${mat?.name ?? 'Material'} (${m.type === 'kirim' ? '+' : '-'}${m.quantity} ${mat?.unit ?? ''})`,
        meta: m.type === 'kirim' ? 'Ombor kirimi' : 'Ombor chiqimi',
        tone: m.type === 'kirim' ? 'text-cyan-600 dark:text-cyan-400' : 'text-amber-600 dark:text-amber-400',
      });
    });
    db.photoAnalyses.slice(0, 2).forEach((pa) => {
      items.push({
        id: `pa_${pa.id}`,
        date: pa.createdAt,
        text: `Foto tahlil: ${pa.result.roomType}`,
        meta: pa.isDemoMode ? 'Demo AI' : 'Vision AI',
        tone: 'text-cyan-600 dark:text-cyan-400',
      });
    });
    return items.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6);
  }, [db.transactions, db.movements, db.materials, db.photoAnalyses, isAdmin]);

  const hasDemo = db.projects.some((p) => p.isDemo) || db.transactions.some((t) => t.isDemo);

  const handleToggleUpcoming = (item: (typeof upcomingItems)[number]) => {
    if (item.source === 'event') {
      updateEvent(item.id, { completed: true });
    } else if (item.projectId) {
      const proj = db.projects.find((p) => p.id === item.projectId);
      if (!proj) return;
      updateProject(proj.id, {
        tasks: proj.tasks.map((t) =>
          t.id === item.id ? { ...t, completed: true } : t
        ),
      });
    }
  };

  const isDark = db.settings.theme === 'dark';

  return (
    <div className="space-y-6">
      {/* Premium Hero Welcome Banner */}
      <section className="hero-surface rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] p-5 sm:p-7">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            <BrandLogo size="lg" showText={false} />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-[#B88B28] dark:text-[#D4A843]">
                  {formatUzDate(today, 'DD MMM YYYY')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{isAdmin ? t.adminCenter : t.workerCenter}</span>
                {hasDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-600 dark:text-amber-400">{t.demoActive}</span>
                  </>
                )}
              </div>
              <h2 className="text-2xl sm:text-3xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
                {t.welcome}, {db.settings.masterName.split(' ')[0]}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300/85 max-w-2xl">
                {db.settings.tagline}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setActiveSection('smart-estimator')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#D4A843]/45 bg-[#D4A843]/12 hover:bg-[#D4A843]/22 text-xs sm:text-sm font-medium text-[#9A7119] dark:text-[#E5C267] transition-colors whitespace-nowrap shrink-0"
            >
              <Home className="w-4 h-4" />
              Uy Smetasi PRO
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('marketplace')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-cyan-500/35 bg-cyan-500/10 hover:bg-cyan-500/20 text-xs sm:text-sm font-medium text-cyan-700 dark:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
            >
              <Store className="w-4 h-4" />
              Materiallar bozori
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('planner-3d')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300/80 dark:border-[#1E2C47] bg-white/80 dark:bg-[#0D1526]/80 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/40 transition-colors whitespace-nowrap shrink-0"
            >
              <Box className="w-4 h-4 text-cyan-500" />
              3D Xona
            </button>
            <button
              type="button"
              onClick={() => setActiveSection('photo-ai')}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300/80 dark:border-[#1E2C47] bg-white/80 dark:bg-[#0D1526]/80 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-blue-500/40 transition-colors whitespace-nowrap shrink-0"
            >
              <Camera className="w-4 h-4 text-blue-500" />
              Foto AI
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={() => switchRole('client')}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300/80 dark:border-[#1E2C47] bg-white/80 dark:bg-[#0D1526]/80 text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-[#D4A843]/50 transition-colors whitespace-nowrap shrink-0"
              >
                <Eye className="w-4 h-4 text-[#D4A843]" />
                Mijoz portali
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveSection('projects')}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 text-white text-xs sm:text-sm font-medium transition-all shadow-sm shadow-blue-600/20 whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              Loyiha
            </button>
          </div>
        </div>
      </section>

      {/* Operational KPI Strip */}
      <div className={`grid grid-cols-2 ${isAdmin ? 'lg:grid-cols-5' : 'lg:grid-cols-4'} gap-4`}>
        <button
          type="button"
          onClick={() => setActiveSection('projects')}
          className="glass-panel card-lift text-left p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-blue-500/45"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t.totalProjects}</span>
            <FolderKanban className="w-4 h-4 text-blue-500" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {stats.totalProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.allOrders}
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('projects')}
          className="glass-panel card-lift text-left p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-cyan-500/45"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t.activeOrders}</span>
            <Briefcase className="w-4 h-4 text-cyan-500" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-cyan-600 dark:text-cyan-400">
            {stats.activeOrders}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.avgProgress}: <span className="font-mono tabular-nums">{stats.avgStageProgress}%</span>
          </p>
        </button>

        <button
          type="button"
          onClick={() => setActiveSection('projects')}
          className="glass-panel card-lift text-left p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-emerald-500/45"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t.completedWorks}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {stats.completedProjects}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {t.deliveredObjects}
          </p>
        </button>

        {isAdmin && (
          <button
            type="button"
            onClick={() => setActiveSection('customers')}
            className="glass-panel card-lift text-left p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-sky-500/45"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{t.totalClients}</span>
              <Users className="w-4 h-4 text-sky-500" />
            </div>
            <p className="mt-3 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-sky-600 dark:text-sky-400">
              {db.customers.length}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.clientsSub}
            </p>
          </button>
        )}

        <button
          type="button"
          onClick={() => setActiveSection('workforce')}
          className="glass-panel card-lift text-left p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-[#D4A843]/45 col-span-2 lg:col-span-1"
        >
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{t.todayAtWork}</span>
            <Users className="w-4 h-4 text-[#D4A843]" />
          </div>
          <p className="mt-3 text-2xl sm:text-3xl font-semibold font-mono tabular-nums text-[#B88B28] dark:text-[#D4A843]">
            {stats.todayPresentWorkers}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {lang === 'ru'
              ? `Всего ${db.workers.length} маст. · ${stats.todayTasks} задач`
              : `Jami ${db.workers.length} usta · ${stats.todayTasks} vazifa`}
          </p>
        </button>
      </div>

      {/* Financial Summary Strip (Admin Only) */}
      {isAdmin && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <button
            type="button"
            onClick={() => setActiveSection('finance')}
            className="text-left glass-panel card-lift p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-cyan-500/40"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.totalRevenue}
            </p>
            <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {fmtMoney(stats.totalIncome)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {t.outstandingDebt}: <span className="text-cyan-600 dark:text-cyan-400 font-medium">{fmtMoney(stats.remainingDebt, true)}</span>
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('finance')}
            className="text-left glass-panel card-lift p-5 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] hover:border-slate-400/50"
          >
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              {t.totalExpenses}
            </p>
            <p className="mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
              {fmtMoney(stats.totalExpense)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {t.expensesSub}
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveSection('finance')}
            className="text-left glass-panel card-lift p-5 rounded-2xl border border-[#D4A843]/35 hover:border-[#D4A843]/60"
          >
            <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
              <span>{t.netProfit}</span>
              <TrendingUp className="w-4 h-4 text-[#D4A843]" />
            </div>
            <p
              className={`mt-2 text-xl sm:text-2xl font-semibold font-mono tabular-nums ${
                stats.estimatedProfit >= 0
                  ? 'text-[#B58927] dark:text-[#D4A843]'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {fmtMoney(stats.estimatedProfit)}
            </p>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {stats.totalIncome > 0
                ? `${t.profitMargin}: ${((stats.estimatedProfit / stats.totalIncome) * 100).toFixed(1)}%`
                : t.noIncomeYet}
            </p>
          </button>
        </div>
      )}

      {/* Real Project Status Breakdown Strip */}
      {stats.totalProjects > 0 && (
        <section className="glass-panel rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t.projectStatusBreakdown}
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {stats.totalProjects} {lang === 'ru' ? 'объектов' : 'obyekt'}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full overflow-hidden flex bg-slate-200 dark:bg-[#131F35]">
            {(
              [
                ['Yangi', 'bg-slate-400'],
                ['Jarayonda', 'bg-cyan-500'],
                ['Kutilmoqda', 'bg-amber-500'],
                ['Tugallandi', 'bg-emerald-500'],
              ] as const
            ).map(([status, colorClass]) => {
              const count = stats.statusBreakdown[status];
              if (count === 0) return null;
              const pct = (count / stats.totalProjects) * 100;
              return (
                <div
                  key={status}
                  className={`${colorClass} h-full transition-all duration-300`}
                  style={{ width: `${pct}%` }}
                  title={`${status}: ${count}`}
                />
              );
            })}
          </div>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs text-slate-600 dark:text-slate-300">
            {(
              [
                ['Yangi', 'text-slate-500 dark:text-slate-400', 'bg-slate-400'],
                ['Jarayonda', 'text-cyan-600 dark:text-cyan-400', 'bg-cyan-500'],
                ['Kutilmoqda', 'text-amber-600 dark:text-amber-400', 'bg-amber-500'],
                ['Tugallandi', 'text-emerald-600 dark:text-emerald-400', 'bg-emerald-500'],
              ] as const
            ).map(([status, textCls, barCls]) => (
              <button
                key={status}
                type="button"
                onClick={() => setActiveSection('projects')}
                className="inline-flex items-center gap-2 hover:underline"
              >
                <span className={`w-2.5 h-2.5 rounded-xs ${barCls}`} aria-hidden="true" />
                <span className={textCls}>{status}:</span>
                <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                  {stats.statusBreakdown[status]}
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Main Split: Chart + Notifications / Alerts */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-stretch">
        {isAdmin ? (
          <section className="xl:col-span-2 p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                  {t.monthlyDynamics}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {t.monthlySub}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-[#09101E] border border-slate-200 dark:border-[#1E2C47] text-xs">
                  <button
                    type="button"
                    onClick={() => setChartType('area')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      chartType === 'area'
                        ? 'bg-white dark:bg-[#172540] text-cyan-600 dark:text-cyan-300 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t.chartArea}
                  </button>
                  <button
                    type="button"
                    onClick={() => setChartType('bar')}
                    className={`px-2.5 py-1 rounded-md font-medium transition-colors ${
                      chartType === 'bar'
                        ? 'bg-white dark:bg-[#172540] text-cyan-600 dark:text-cyan-300 shadow-xs'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {t.chartBar}
                  </button>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveSection('finance')}
                  className="inline-flex items-center gap-1 text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
                >
                  {t.details} <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {monthlyChartData.length === 0 ? (
              <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center">
                <p className="text-sm text-slate-500 dark:text-slate-400">
                  Hali moliyaviy yozuvlar yo‘q.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveSection('finance')}
                  className="mt-3 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-medium hover:bg-blue-700"
                >
                  Birinchi yozuvni qo‘shish
                </button>
              </div>
            ) : (
              <div className="h-[280px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  {chartType === 'area' ? (
                    <AreaChart data={monthlyChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                      <defs>
                        <linearGradient id="ustaIncomeGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#38BDF8" stopOpacity={0.35} />
                          <stop offset="95%" stopColor="#38BDF8" stopOpacity={0.0} />
                        </linearGradient>
                        <linearGradient id="ustaExpenseGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#D4A843" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#D4A843" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={isDark ? '#1E2C47' : '#E2E8F0'}
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${Number(val).toFixed(2)} mln so‘m`,
                          name === 'tushumMln' ? 'Tushum' : 'Xarajat',
                        ]}
                        contentStyle={{
                          backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                          borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                          borderRadius: '12px',
                          color: isDark ? '#F1F5F9' : '#0F172A',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="tushumMln"
                        stroke="#38BDF8"
                        strokeWidth={2.5}
                        fill="url(#ustaIncomeGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="xarajatMln"
                        stroke="#D4A843"
                        strokeWidth={2}
                        fill="url(#ustaExpenseGrad)"
                      />
                    </AreaChart>
                  ) : (
                    <BarChart data={monthlyChartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                      <CartesianGrid
                        strokeDasharray="3 3"
                        vertical={false}
                        stroke={isDark ? '#1E2C47' : '#E2E8F0'}
                      />
                      <XAxis
                        dataKey="month"
                        tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fill: isDark ? '#94A3B8' : '#475569', fontSize: 12 }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: unknown, name: unknown) => [
                          `${Number(val).toFixed(2)} mln so‘m`,
                          name === 'tushumMln' ? 'Tushum' : 'Xarajat',
                        ]}
                        contentStyle={{
                          backgroundColor: isDark ? '#0B1221' : '#FFFFFF',
                          borderColor: isDark ? '#1E2C47' : '#E2E8F0',
                          borderRadius: '12px',
                          color: isDark ? '#F1F5F9' : '#0F172A',
                          fontSize: '12px',
                        }}
                      />
                      <Bar dataKey="tushumMln" fill="#38BDF8" radius={[6, 6, 0, 0]} maxBarSize={36} />
                      <Bar dataKey="xarajatMln" fill="#D4A843" radius={[6, 6, 0, 0]} maxBarSize={36} />
                    </BarChart>
                  )}
                </ResponsiveContainer>
              </div>
            )}

            <div className="mt-4 pt-3 border-t border-slate-100 dark:border-[#1E2C47]/70 flex items-center gap-6 text-xs text-slate-600 dark:text-slate-400">
              <span className="flex items-center gap-2">
                <span className="w-3 h-2.5 rounded-xs bg-sky-400 inline-block" aria-hidden="true" />
                {t.income}
              </span>
              <span className="flex items-center gap-2">
                <span className="w-3 h-2.5 rounded-xs bg-[#D4A843] inline-block" aria-hidden="true" />
                {t.expense}
              </span>
            </div>
          </section>
        ) : (
          <section className="xl:col-span-2 p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel flex flex-col">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-500" />
              Faol bosqichlar jarayoni
            </h3>
            {stats.hasStages ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-600 dark:text-slate-300">O‘rtacha bajarilish ko‘rsatkichi</span>
                  <span className="font-mono font-bold tabular-nums text-cyan-500">{stats.avgStageProgress}%</span>
                </div>
                <div className="h-2.5 w-full rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-[#D4A843]"
                    style={{ width: `${stats.avgStageProgress}%` }}
                  />
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Moliyaviy tushum va foyda ma’lumotlari Ishchi rejimida yashirilgan.
                </p>
              </div>
            ) : (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Hali loyiha bosqichlari kiritilmagan.
              </p>
            )}
          </section>
        )}

        {/* Recent Notifications & Upcoming Tasks */}
        <section className="p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel flex flex-col gap-5">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#D4A843]" />
                {t.notificationsTitle}
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {notifications.length}
              </span>
            </div>

            {notifications.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                {t.notificationsEmpty}
              </p>
            ) : (
              <ul className="space-y-2">
                {notifications.map((n) => (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={n.action}
                      className="w-full text-left p-3 rounded-xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0A1120]/60 hover:border-cyan-500/40 transition-colors"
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
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
                        {n.detail}
                      </p>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="pt-4 border-t border-slate-100 dark:border-[#1E2C47]/80 space-y-3 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t.upcomingTasks}
              </h3>
              <button
                type="button"
                onClick={() => setActiveSection('calendar')}
                className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
              >
                {t.calendar}
              </button>
            </div>

            {upcomingItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                {t.noUpcoming}
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {upcomingItems.slice(0, 4).map((item) => {
                  const isToday = item.date === today;
                  const isOverdue = item.date < today;
                  return (
                    <li key={`${item.source}_${item.id}`} className="py-2.5 flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleToggleUpcoming(item)}
                        className="mt-0.5 w-4.5 h-4.5 rounded border border-slate-300 dark:border-slate-600 hover:border-cyan-500 hover:bg-cyan-500/10 flex items-center justify-center shrink-0 transition-colors"
                        aria-label={`"${item.title}" ni bajarildi deb belgilash`}
                      >
                        <Check className="w-3 h-3 text-transparent hover:text-cyan-500" />
                      </button>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-medium text-slate-900 dark:text-slate-100 leading-snug">
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate tabular-nums">
                          <span className={isOverdue ? 'text-red-500 font-medium' : isToday ? 'text-[#C99B35] dark:text-[#D4A843] font-medium' : ''}>
                            {isToday ? 'Bugun' : formatUzDate(item.date, db.settings.dateFormat)}
                            {item.time ? ` ${item.time}` : ''}
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span>{item.typeLabel}</span>
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Project Progress Indicators */}
      {activeProjectsProgress.length > 0 && (
        <section className="glass-panel rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.activeProjectsProgress}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('projects')}
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
            >
              {t.allProjects}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {activeProjectsProgress.map(({ project, progress, workerCount }) => (
              <button
                key={project.id}
                type="button"
                onClick={() => {
                  setSelectedProjectId(project.id);
                  setActiveSection('projects');
                }}
                className="text-left p-4 rounded-xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/60 dark:bg-[#0A1120]/60 hover:border-cyan-500/40 transition-colors space-y-2.5"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                      {project.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {project.location} · {workerCount} usta · Muddat: {formatUzDate(project.expectedEndDate, db.settings.dateFormat)}
                    </p>
                  </div>
                  <span className="text-sm font-mono font-bold tabular-nums text-cyan-600 dark:text-cyan-400 shrink-0">
                    {progress}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-[#D4A843] transition-all duration-500"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </button>
            ))}
          </div>
        </section>
      )}

      {/* Bottom Split: Recent Orders Table + Low Stock Warning */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel overflow-hidden">
          <div className="px-5 sm:px-6 py-4 border-b border-slate-200/80 dark:border-[#1E2C47] flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {t.recentOrders}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('projects')}
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
            >
              {t.all} ({db.projects.length})
            </button>
          </div>

          {recentProjects.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              {t.noProjectsYet}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200/80 dark:border-[#1E2C47] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                    <th className="py-3 px-5">Loyiha</th>
                    {isAdmin && <th className="py-3 px-4 hidden sm:table-cell">Mijoz</th>}
                    <th className="py-3 px-4">Holat</th>
                    <th className="py-3 px-4 hidden md:table-cell">Muddat</th>
                    {isAdmin && <th className="py-3 px-5 text-right">Shartnoma</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                  {recentProjects.map((proj) => {
                    const customer = db.customers.find((c) => c.id === proj.customerId);
                    return (
                      <tr
                        key={proj.id}
                        onClick={() => {
                          setSelectedProjectId(proj.id);
                          setActiveSection('projects');
                        }}
                        className="cursor-pointer hover:bg-slate-50/80 dark:hover:bg-[#131F35]/70 transition-colors"
                      >
                        <td className="py-3 px-5">
                          <div className="font-medium text-slate-900 dark:text-slate-100 truncate max-w-[260px]">
                            {proj.title}
                          </div>
                          <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[260px]">
                            {proj.location}
                          </div>
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-4 text-slate-600 dark:text-slate-300 hidden sm:table-cell whitespace-nowrap">
                            {customer?.fullName ?? t.unassignedLabel}
                          </td>
                        )}
                        <td className={`py-3 px-4 font-medium whitespace-nowrap ${statusTextClass(proj.status)}`}>
                          {proj.status}
                        </td>
                        <td className="py-3 px-4 text-slate-500 dark:text-slate-400 font-mono text-xs tabular-nums hidden md:table-cell whitespace-nowrap">
                          {formatUzDate(proj.expectedEndDate, db.settings.dateFormat)}
                        </td>
                        {isAdmin && (
                          <td className="py-3 px-5 text-right font-mono tabular-nums text-slate-900 dark:text-slate-100 whitespace-nowrap">
                            {fmtMoney(proj.contractAmount)}
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Low Stock Alert Summary */}
        <section className="rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel p-5 sm:p-6">
          <div className="flex items-center justify-between gap-2 mb-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-500" />
              {t.lowStockMaterials}
            </h3>
            <button
              type="button"
              onClick={() => setActiveSection('inventory')}
              className="text-xs font-medium text-cyan-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
            >
              {t.warehouse}
            </button>
          </div>

          {lowStockMaterials.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              {t.allStockOk}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
              {lowStockMaterials.map((m) => (
                <li key={m.id} className="py-3 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                      {m.name}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {m.category} · Min: {m.minStock} {m.unit}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-sm font-mono font-semibold tabular-nums text-amber-600 dark:text-amber-400">
                      {m.stock} {m.unit}
                    </p>
                    <p className="text-[11px] text-amber-600/80 dark:text-amber-400/80">
                      {t.lowStockTag}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Recent Activity Timeline */}
      {recentActivity.length > 0 && (
        <section className="rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel p-5 sm:p-6">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Activity className="w-4 h-4 text-cyan-500" />
            {t.recentActivity}
          </h3>
          <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
            {recentActivity.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <p className="text-slate-800 dark:text-slate-200 truncate">{item.text}</p>
                  <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                    {formatUzDate(item.date, db.settings.dateFormat)}
                  </p>
                </div>
                <span className={`text-xs font-mono font-medium tabular-nums shrink-0 ${item.tone}`}>
                  {item.meta}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
