import React, { useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useStore } from '../context/StoreContext';
import type { ExpenseCategory, IncomeCategory, TransactionType } from '../types';
import {
  formatUZS,
  formatUzDate,
  monthKeyFromISO,
  monthLabelUz,
  todayISO,
} from '../utils/format';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

const EXPENSE_CATS: ExpenseCategory[] = ['Mehnat haqi', 'Materiallar', 'Transport', 'Asbob-uskuna', 'Boshqa'];
const INCOME_CATS: IncomeCategory[] = ['Avans', 'Bosqich to‘lovi', 'Yakuniy to‘lov', 'Qo‘shimcha ish'];
const BAR_COLORS = ['#3B82F6', '#D4A843', '#10B981', '#6366F1', '#94A3B8'];

export function FinanceView() {
  const { db, addTransaction, deleteTransaction } = useStore();

  const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('monthly');
  const [typeFilter, setTypeFilter] = useState<'all' | TransactionType>('all');
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const [form, setForm] = useState({
    type: 'tushum' as TransactionType,
    category: 'Bosqich to‘lovi' as ExpenseCategory | IncomeCategory,
    amount: '',
    date: todayISO(),
    projectId: '',
    customerId: '',
    description: '',
  });

  const totals = useMemo(() => {
    const income = db.transactions
      .filter((t) => t.type === 'tushum')
      .reduce((s, t) => s + t.amount, 0);
    const expense = db.transactions
      .filter((t) => t.type === 'xarajat')
      .reduce((s, t) => s + t.amount, 0);
    const labor = db.transactions
      .filter((t) => t.type === 'xarajat' && t.category === 'Mehnat haqi')
      .reduce((s, t) => s + t.amount, 0);
    const materials = db.transactions
      .filter((t) => t.type === 'xarajat' && t.category === 'Materiallar')
      .reduce((s, t) => s + t.amount, 0);
    const totalContract = db.projects.reduce((s, p) => s + p.contractAmount, 0);
    const debt = Math.max(0, totalContract - income);
    return { income, expense, labor, materials, debt, profit: income - expense };
  }, [db.transactions, db.projects]);

  const chartData = useMemo(() => {
    const map = new Map<string, { key: string; label: string; tushum: number; xarajat: number }>();

    const getBucket = (iso: string) => {
      if (period === 'daily') return { key: iso, label: iso.slice(5) };
      if (period === 'weekly') {
        const dt = new Date(`${iso}T12:00:00`);
        const day = dt.getDay() || 7;
        dt.setDate(dt.getDate() - day + 1);
        const start = dt.toISOString().slice(0, 10);
        return { key: start, label: `Hafta ${start.slice(5)}` };
      }
      const mk = monthKeyFromISO(iso);
      return { key: mk, label: monthLabelUz(mk) };
    };

    for (const tx of db.transactions) {
      const b = getBucket(tx.date);
      if (!map.has(b.key)) {
        map.set(b.key, { key: b.key, label: b.label, tushum: 0, xarajat: 0 });
      }
      const row = map.get(b.key)!;
      if (tx.type === 'tushum') row.tushum += tx.amount;
      else row.xarajat += tx.amount;
    }

    return Array.from(map.values())
      .sort((a, b) => a.key.localeCompare(b.key))
      .slice(-8)
      .map((r) => ({
        ...r,
        tushumMln: Number((r.tushum / 1_000_000).toFixed(2)),
        xarajatMln: Number((r.xarajat / 1_000_000).toFixed(2)),
      }));
  }, [db.transactions, period]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of db.transactions) {
      if (tx.type !== 'xarajat') continue;
      map.set(tx.category, (map.get(tx.category) ?? 0) + tx.amount);
    }
    return Array.from(map.entries())
      .map(([name, value]) => ({ name, value, valueMln: Number((value / 1_000_000).toFixed(2)) }))
      .sort((a, b) => b.value - a.value);
  }, [db.transactions]);

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    return [...db.transactions]
      .filter((tx) => {
        if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
        if (!q) return true;
        return (
          tx.description.toLowerCase().includes(q) ||
          tx.category.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.transactions, typeFilter, search]);

  const handleOpenAdd = (type: TransactionType) => {
    setForm({
      type,
      category: type === 'tushum' ? 'Bosqich to‘lovi' : 'Materiallar',
      amount: '',
      date: todayISO(),
      projectId: db.projects[0]?.id ?? '',
      customerId: '',
      description: '',
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!amount || amount <= 0) return;
    addTransaction({
      type: form.type,
      category: form.category,
      amount,
      date: form.date,
      projectId: form.projectId || undefined,
      customerId: form.customerId || undefined,
      description: form.description.trim() || form.category,
    });
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Moliyaviy boshqaruv
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tushumlar, xarajatlar, ish haqi, qarzdorlik va sof foyda hisobotlari.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleOpenAdd('xarajat')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
          >
            <Plus className="w-4 h-4" />
            Xarajat
          </button>
          <button
            type="button"
            onClick={() => handleOpenAdd('tushum')}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Tushum
          </button>
        </div>
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <KpiCard label="Umumiy tushum" value={formatUZS(totals.income)} accent="text-emerald-600 dark:text-emerald-400" />
        <KpiCard label="Umumiy xarajat" value={formatUZS(totals.expense)} />
        <KpiCard label="Sof foyda" value={formatUZS(totals.profit)} accent={totals.profit >= 0 ? 'text-[#B58927] dark:text-[#D4A843]' : 'text-red-500'} />
        <KpiCard label="Mijozlardan qoldiq" value={formatUZS(totals.debt)} accent="text-blue-600 dark:text-blue-400" />
      </div>

      {/* Charts Split */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="xl:col-span-2 p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Tushum va xarajat hisoboti
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">mln so‘m kesimida</p>
            </div>
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0B1221] border border-slate-200 dark:border-[#1E2C47]">
              {(
                [
                  ['daily', 'Kunlik'],
                  ['weekly', 'Haftalik'],
                  ['monthly', 'Oylik'],
                ] as const
              ).map(([k, label]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setPeriod(k)}
                  className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    period === k
                      ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke={db.settings.theme === 'dark' ? '#1E2C47' : '#E2E8F0'} />
                <XAxis dataKey="label" tick={{ fill: db.settings.theme === 'dark' ? '#94A3B8' : '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: db.settings.theme === 'dark' ? '#94A3B8' : '#475569', fontSize: 12 }} axisLine={false} tickLine={false} />
                <Tooltip
                  formatter={(v: unknown, name: unknown) => [
                    `${Number(v).toFixed(2)} mln so‘m`,
                    name === 'tushumMln' ? 'Tushum' : 'Xarajat',
                  ]}
                  contentStyle={{
                    backgroundColor: db.settings.theme === 'dark' ? '#0B1221' : '#FFFFFF',
                    borderColor: db.settings.theme === 'dark' ? '#1E2C47' : '#E2E8F0',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="tushumMln" fill="#3B82F6" radius={[4, 4, 0, 0]} maxBarSize={34} />
                <Bar dataKey="xarajatMln" fill="#D4A843" radius={[4, 4, 0, 0]} maxBarSize={34} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Expense Breakdown */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] flex flex-col">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-1">
            Xarajatlar tarkibi
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            Material: {formatUZS(totals.materials, true)} · Ish haqi: {formatUZS(totals.labor, true)}
          </p>

          {expenseBreakdown.length === 0 ? (
            <p className="text-sm text-slate-500 py-8">Xarajatlar mavjud emas.</p>
          ) : (
            <div className="space-y-3 flex-1">
              {expenseBreakdown.map((item, idx) => {
                const pct = totals.expense > 0 ? Math.round((item.value / totals.expense) * 100) : 0;
                return (
                  <div key={item.name} className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-700 dark:text-slate-300 font-medium">{item.name}</span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUZS(item.value, true)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-slate-100 dark:bg-[#0B1221] overflow-hidden">
                      <div
                        className="h-full rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: BAR_COLORS[idx % BAR_COLORS.length],
                        }}
                      />
                    </div>
                  </div>
                );
              })}
              <div className="pt-3 mt-auto">
                <ResponsiveContainer width="100%" height={90}>
                  <BarChart data={expenseBreakdown} layout="horizontal">
                    <Bar dataKey="valueMln" radius={[3, 3, 0, 0]}>
                      {expenseBreakdown.map((entry, idx) => (
                        <Cell key={entry.name} fill={BAR_COLORS[idx % BAR_COLORS.length]} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Transactions Ledger */}
      <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 dark:border-[#1E2C47] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0B1221] self-start">
            {(
              [
                ['all', 'Barchasi'],
                ['tushum', 'Tushumlar'],
                ['xarajat', 'Xarajatlar'],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setTypeFilter(k)}
                className={`px-3 py-1 text-xs font-medium rounded-md ${
                  typeFilter === k
                    ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="relative sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Tavsif bo‘yicha qidirish..."
              className="w-full pl-9 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 dark:border-[#1E2C47] text-left text-xs font-medium text-slate-500 dark:text-slate-400">
                <th className="py-3 px-5">Sana</th>
                <th className="py-3 px-3">Tavsif</th>
                <th className="py-3 px-3 hidden sm:table-cell">Toifa</th>
                <th className="py-3 px-3 hidden md:table-cell">Loyiha</th>
                <th className="py-3 px-4 text-right">Summa</th>
                <th className="py-3 px-4 w-12"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
              {filteredList.map((tx) => {
                const proj = db.projects.find((p) => p.id === tx.projectId);
                return (
                  <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-[#131E33]/60">
                    <td className="py-3 px-5 font-mono text-xs tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {formatUzDate(tx.date, db.settings.dateFormat)}
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {tx.description}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300 hidden sm:table-cell whitespace-nowrap">
                      {tx.category}
                    </td>
                    <td className="py-3 px-3 text-xs text-slate-500 dark:text-slate-400 hidden md:table-cell truncate max-w-[200px]">
                      {proj?.title ?? '—'}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                        tx.type === 'tushum'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-900 dark:text-slate-100'
                      }`}
                    >
                      {tx.type === 'tushum' ? '+' : '-'}{formatUZS(tx.amount)}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteId(tx.id)}
                        className="p-1 text-slate-400 hover:text-red-500"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={form.type === 'tushum' ? 'Yangi tushum qo‘shish' : 'Yangi xarajat qo‘shish'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Turi
              </label>
              <select
                value={form.type}
                onChange={(e) => {
                  const t = e.target.value as TransactionType;
                  setForm((s) => ({
                    ...s,
                    type: t,
                    category: t === 'tushum' ? 'Bosqich to‘lovi' : 'Materiallar',
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="tushum">Tushum</option>
                <option value="xarajat">Xarajat</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Toifa
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm((s) => ({ ...s, category: e.target.value as ExpenseCategory | IncomeCategory }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                {(form.type === 'tushum' ? INCOME_CATS : EXPENSE_CATS).map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Summa (UZS) *
              </label>
              <input
                type="number"
                min="1"
                value={form.amount}
                onChange={(e) => setForm((s) => ({ ...s, amount: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Loyiha (ixtiyoriy)
            </label>
            <select
              value={form.projectId}
              onChange={(e) => setForm((s) => ({ ...s, projectId: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            >
              <option value="">Umumiy</option>
              {db.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Tavsif
            </label>
            <input
              type="text"
              value={form.description}
              onChange={(e) => setForm((s) => ({ ...s, description: e.target.value }))}
              placeholder="Masalan: Mijozdan 2-bosqich avans"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>

          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium">
              Bekor qilish
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteId)}
        onClose={() => setDeleteId(null)}
        title="Moliyaviy yozuvni o‘chirish"
        description="Bu moliyaviy yozuvni o‘chirishni tasdiqlaysizmi? Barcha hisob-kitoblar avtomatik yangilanadi."
        confirmLabel="O‘chirish"
        onConfirm={() => {
          if (deleteId) deleteTransaction(deleteId);
        }}
      />
    </div>
  );
}

function KpiCard({ label, value, accent = 'text-slate-900 dark:text-white' }: { label: string; value: string; accent?: string }) {
  return (
    <div className="p-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className={`mt-2 text-lg sm:text-xl font-mono font-semibold tabular-nums ${accent}`}>
        {value}
      </p>
    </div>
  );
}
