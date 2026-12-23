import React, { useMemo, useState } from 'react';
import {
  Edit3,
  MapPin,
  Phone,
  Plus,
  Search,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Customer } from '../types';
import { formatUZS, formatUzDate } from '../utils/format';
import { validatePhoneUz } from '../utils/security';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

export function CustomersView() {
  const {
    db,
    currentRole,
    addCustomer,
    updateCustomer,
    deleteCustomer,
    setSelectedProjectId,
    setActiveSection,
  } = useStore();

  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'debt' | 'paid'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);

  const [form, setForm] = useState({
    fullName: '',
    phone: '',
    address: '',
    notes: '',
  });
  const [error, setError] = useState('');

  const enrichedCustomers = useMemo(() => {
    return db.customers.map((c) => {
      const projects = db.projects.filter((p) => p.customerId === c.id);
      const totalContract = projects.reduce((sum, p) => sum + p.contractAmount, 0);
      const payments = db.transactions.filter(
        (t) => t.type === 'tushum' && (t.customerId === c.id || projects.some((p) => p.id === t.projectId))
      );
      // Avoid double counting if transaction matches both customerId and projectId
      const uniquePayments = Array.from(new Map(payments.map((p) => [p.id, p])).values());
      const totalPaid = uniquePayments.reduce((sum, t) => sum + t.amount, 0);
      const balance = Math.max(0, totalContract - totalPaid);
      return {
        ...c,
        projects,
        payments: uniquePayments.sort((a, b) => b.date.localeCompare(a.date)),
        totalContract,
        totalPaid,
        balance,
      };
    });
  }, [db.customers, db.projects, db.transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrichedCustomers.filter((c) => {
      if (balanceFilter === 'debt' && c.balance <= 0) return false;
      if (balanceFilter === 'paid' && c.balance > 0) return false;
      if (!q) return true;
      return (
        c.fullName.toLowerCase().includes(q) ||
        c.phone.toLowerCase().includes(q) ||
        c.address.toLowerCase().includes(q)
      );
    });
  }, [enrichedCustomers, search, balanceFilter]);

  const selectedCustomer = useMemo(
    () => enrichedCustomers.find((c) => c.id === selectedId) ?? filtered[0] ?? null,
    [enrichedCustomers, selectedId, filtered]
  );

  const openCreate = () => {
    setEditing(null);
    setForm({ fullName: '', phone: '+998 ', address: '', notes: '' });
    setError('');
    setFormOpen(true);
  };

  const openEdit = (c: Customer) => {
    setEditing(c);
    setForm({
      fullName: c.fullName,
      phone: c.phone,
      address: c.address,
      notes: c.notes,
    });
    setError('');
    setFormOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.fullName.trim()) {
      setError('Mijoz ism-familiyasini kiriting.');
      return;
    }
    if (!form.phone.trim()) {
      setError('Telefon raqamini kiriting.');
      return;
    }
    if (!validatePhoneUz(form.phone)) {
      setError('Telefon raqami formati noto‘g‘ri (+998 XX XXX XX XX).');
      return;
    }
    if (editing) {
      updateCustomer(editing.id, {
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
      });
    } else {
      const created = addCustomer({
        fullName: form.fullName.trim(),
        phone: form.phone.trim(),
        address: form.address.trim(),
        notes: form.notes.trim(),
      });
      setSelectedId(created.id);
    }
    setFormOpen(false);
  };

  if (currentRole === 'worker') {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Mijozlar ma’lumotlari himoyalangan
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Buyurtmachilarning shaxsiy telefon raqamlari, manzillari va to‘lov balansi faqat Administrator rejimida ko‘rinadi.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Mijozlar bazasi (CRM)
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Buyurtmachilar, loyiha tarixi, to‘lovlar va qarzdorlik nazorati.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Yangi mijoz
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Ism, telefon yoki manzil bo‘yicha qidirish..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E2C47]">
          {(
            [
              ['all', 'Barchasi'],
              ['debt', 'Qarzdorligi bor'],
              ['paid', 'To‘liq yopilgan'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setBalanceFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 ${
                balanceFilter === key
                  ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Master-Detail Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              Mijozlar topilmadi.
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
              {filtered.map((c) => {
                const active = selectedCustomer?.id === c.id;
                return (
                  <li key={c.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(c.id)}
                      className={`w-full text-left px-5 py-4 transition-colors ${
                        active
                          ? 'bg-blue-600/8 dark:bg-blue-500/12'
                          : 'hover:bg-slate-50 dark:hover:bg-[#131E33]/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-medium text-slate-900 dark:text-white truncate">
                            {c.fullName}
                          </p>
                          <p className="mt-0.5 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {c.phone}
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          {c.balance > 0 ? (
                            <span className="text-xs font-mono font-medium tabular-nums text-amber-600 dark:text-amber-400">
                              Qoldiq: {formatUZS(c.balance, true)}
                            </span>
                          ) : (
                            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                              Hisob yopilgan
                            </span>
                          )}
                        </div>
                      </div>
                      <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
                        {c.projects.length} ta loyiha · {c.address || 'Manzil kiritilmagan'}
                      </p>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Customer Detail */}
        <div className="lg:col-span-7 space-y-5">
          {!selectedCustomer ? (
            <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-10 text-center text-sm text-slate-500 dark:text-slate-400">
              Batafsil ma’lumot ko‘rish uchun chap ro‘yxatdan mijozni tanlang.
            </div>
          ) : (
            <section className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="text-xl font-semibold text-slate-900 dark:text-white">
                    {selectedCustomer.fullName}
                  </h3>
                  <div className="mt-2 space-y-1 text-sm text-slate-600 dark:text-slate-300">
                    <p className="flex items-center gap-2 font-mono tabular-nums">
                      <Phone className="w-4 h-4 text-slate-400" />
                      {selectedCustomer.phone}
                    </p>
                    <p className="flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                      {selectedCustomer.address || 'Manzil kiritilmagan'}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(selectedCustomer)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Tahrirlash
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(selectedCustomer)}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-red-300 dark:border-red-900/60 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    O‘chirish
                  </button>
                </div>
              </div>

              {selectedCustomer.notes && (
                <p className="text-sm text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#131E33] p-3.5 rounded-lg border border-slate-200/80 dark:border-[#1E2C47]">
                  {selectedCustomer.notes}
                </p>
              )}

              <div className="grid grid-cols-3 gap-4 py-4 border-y border-slate-200 dark:border-[#1E2C47]">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Jami shartnoma</p>
                  <p className="mt-1 text-base font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatUZS(selectedCustomer.totalContract)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">To‘langan</p>
                  <p className="mt-1 text-base font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                    {formatUZS(selectedCustomer.totalPaid)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Qoldiq qarzdorlik</p>
                  <p className={`mt-1 text-base font-mono font-semibold tabular-nums ${selectedCustomer.balance > 0 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-500 dark:text-slate-400'}`}>
                    {formatUZS(selectedCustomer.balance)}
                  </p>
                </div>
              </div>

              {/* Linked Projects */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  Loyihalar tarixi ({selectedCustomer.projects.length})
                </h4>
                {selectedCustomer.projects.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hali ushbu mijozga loyiha biriktirilmagan.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                    {selectedCustomer.projects.map((p) => (
                      <li key={p.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(p.id);
                            setActiveSection('projects');
                          }}
                          className="w-full py-2.5 flex items-center justify-between gap-3 text-left hover:text-blue-600 dark:hover:text-blue-400 transition-colors"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium truncate">{p.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400">
                              {p.status} · {formatUzDate(p.expectedEndDate, db.settings.dateFormat)}
                            </p>
                          </div>
                          <span className="text-sm font-mono tabular-nums shrink-0">
                            {formatUZS(p.contractAmount)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              {/* Payment History */}
              <div>
                <h4 className="text-sm font-semibold text-slate-900 dark:text-white mb-2.5">
                  To‘lovlar tarixi ({selectedCustomer.payments.length})
                </h4>
                {selectedCustomer.payments.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    To‘lovlar qayd etilmagan.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                    {selectedCustomer.payments.map((tx) => (
                      <li key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm text-slate-900 dark:text-slate-100">{tx.description}</p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatUzDate(tx.date, db.settings.dateFormat)} · {tx.category}
                          </p>
                        </div>
                        <span className="text-sm font-mono font-medium tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                          +{formatUZS(tx.amount)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>
          )}
        </div>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Mijozni tahrirlash' : 'Yangi mijoz qo‘shish'}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <p className="text-sm text-red-500">{error}</p>}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              F.I.Sh. *
            </label>
            <input
              type="text"
              value={form.fullName}
              onChange={(e) => setForm((s) => ({ ...s, fullName: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Telefon raqam *
            </label>
            <input
              type="tel"
              value={form.phone}
              onChange={(e) => setForm((s) => ({ ...s, phone: e.target.value }))}
              placeholder="+998 90 123 45 67"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              required
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Manzil
            </label>
            <input
              type="text"
              value={form.address}
              onChange={(e) => setForm((s) => ({ ...s, address: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Qo‘shimcha izoh
            </label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Mijozni o‘chirish"
        description={`"${deleteTarget?.fullName ?? ''}" mijozini o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
        onConfirm={() => {
          if (deleteTarget) {
            deleteCustomer(deleteTarget.id);
            if (selectedId === deleteTarget.id) setSelectedId(null);
          }
        }}
      />
    </div>
  );
}
