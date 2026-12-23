import React, { useMemo, useState } from 'react';
import {
  CalendarCheck,
  Edit3,
  Plus,
  Search,
  Trash2,
  UserPlus,
  Users,
  Wallet,
  Clock,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AttendanceRecord, Worker } from '../types';
import { formatUzDate, formatNumber, formatUZS, todayISO } from '../utils/format';
import { validatePhoneUz } from '../utils/security';
import { Modal } from './ui/Modal';
import { ConfirmDialog } from './ui/ConfirmDialog';

type WorkforceTab = 'workers' | 'attendance' | 'payments';

const STATUS_OPTIONS: Worker['status'][] = ['Faol', 'Dam olishda', 'Nofaol'];
const ATTENDANCE_OPTIONS: AttendanceRecord['status'][] = ['Keldi', 'Yarim kun', 'Kelmadi'];

export function WorkforceView() {
  const {
    db,
    currentRole,
    addWorker,
    updateWorker,
    deleteWorker,
    upsertAttendance,
    deleteAttendance,
    addWorkerPayment,
    deleteWorkerPayment,
    notify,
  } = useStore();

  const isAdmin = currentRole === 'admin';
  const [tab, setTab] = useState<WorkforceTab>('workers');
  const [search, setSearch] = useState('');
  const [selectedDate, setSelectedDate] = useState<string>(todayISO());

  // Worker modal state
  const [workerModalOpen, setWorkerModalOpen] = useState(false);
  const [editingWorker, setEditingWorker] = useState<Worker | null>(null);
  const [wName, setWName] = useState('');
  const [wSpecialty, setWSpecialty] = useState('');
  const [wPhone, setWPhone] = useState('+998 ');
  const [wDailyRate, setWDailyRate] = useState('350000');
  const [wStatus, setWStatus] = useState<Worker['status']>('Faol');
  const [wNotes, setWNotes] = useState('');

  // Payment modal state
  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payWorkerId, setPayWorkerId] = useState('');
  const [payProjectId, setPayProjectId] = useState('');
  const [payAmount, setPayAmount] = useState('');
  const [payDate, setPayDate] = useState(todayISO());
  const [payNote, setPayNote] = useState('');
  const [paySyncFinance, setPaySyncFinance] = useState(true);

  // Confirm delete state
  const [deleteTarget, setDeleteTarget] = useState<{
    type: 'worker' | 'attendance' | 'payment';
    id: string;
    label: string;
  } | null>(null);

  const workerStats = useMemo(() => {
    const today = todayISO();
    const activeWorkers = db.workers.filter((w) => w.status === 'Faol').length;
    const todayPresent = db.attendance.filter(
      (a) => a.date === today && (a.status === 'Keldi' || a.status === 'Yarim kun')
    ).length;
    const totalHours = db.attendance.reduce((sum, a) => sum + (a.hours || 0), 0);
    const totalPaid = db.workerPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
    return { activeWorkers, todayPresent, totalHours, totalPaid };
  }, [db.workers, db.attendance, db.workerPayments]);

  const workerFinancialMap = useMemo(() => {
    const map = new Map<string, { hours: number; earned: number; paid: number; days: number; tasksCount: number }>();
    db.workers.forEach((w) => {
      map.set(w.id, { hours: 0, earned: 0, paid: 0, days: 0, tasksCount: 0 });
    });
    db.attendance.forEach((a) => {
      const worker = db.workers.find((w) => w.id === a.workerId);
      const entry = map.get(a.workerId);
      if (!entry || !worker) return;
      entry.hours += a.hours || 0;
      if (a.status === 'Keldi') {
        entry.days += 1;
        entry.earned += worker.dailyRate;
      } else if (a.status === 'Yarim kun') {
        entry.days += 0.5;
        entry.earned += worker.dailyRate * 0.5;
      }
    });
    db.workerPayments.forEach((p) => {
      const entry = map.get(p.workerId);
      if (entry) entry.paid += p.amount || 0;
    });
    db.projects.forEach((proj) => {
      proj.tasks.forEach((t) => {
        if (!t.completed && t.assignedWorkerId) {
          const entry = map.get(t.assignedWorkerId);
          if (entry) entry.tasksCount += 1;
        }
      });
    });
    return map;
  }, [db.workers, db.attendance, db.workerPayments, db.projects]);

  const filteredWorkers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return db.workers;
    return db.workers.filter(
      (w) =>
        w.fullName.toLowerCase().includes(q) ||
        w.specialty.toLowerCase().includes(q) ||
        w.phone.toLowerCase().includes(q)
    );
  }, [db.workers, search]);

  const openAddWorker = () => {
    setEditingWorker(null);
    setWName('');
    setWSpecialty('');
    setWPhone('+998 ');
    setWDailyRate('350000');
    setWStatus('Faol');
    setWNotes('');
    setWorkerModalOpen(true);
  };

  const openEditWorker = (w: Worker) => {
    setEditingWorker(w);
    setWName(w.fullName);
    setWSpecialty(w.specialty);
    setWPhone(w.phone);
    setWDailyRate(String(w.dailyRate));
    setWStatus(w.status);
    setWNotes(w.notes);
    setWorkerModalOpen(true);
  };

  const handleSaveWorker = (e: React.FormEvent) => {
    e.preventDefault();
    if (!wName.trim() || !wSpecialty.trim()) {
      notify('Ishchi ismi va mutaxassisligini kiriting', 'warning');
      return;
    }
    if (wPhone.trim() && wPhone.trim() !== '+998' && !validatePhoneUz(wPhone)) {
      notify('Telefon raqami formati noto‘g‘ri (+998 XX XXX XX XX)', 'warning');
      return;
    }
    const rate = Math.max(0, Number(wDailyRate) || 0);
    if (editingWorker) {
      updateWorker(editingWorker.id, {
        fullName: wName.trim(),
        specialty: wSpecialty.trim(),
        phone: wPhone.trim(),
        dailyRate: rate,
        status: wStatus,
        notes: wNotes.trim(),
      });
    } else {
      addWorker({
        fullName: wName.trim(),
        specialty: wSpecialty.trim(),
        phone: wPhone.trim(),
        dailyRate: rate,
        status: wStatus,
        notes: wNotes.trim(),
      });
    }
    setWorkerModalOpen(false);
  };

  const openPaymentModal = (workerId?: string) => {
    setPayWorkerId(workerId || db.workers[0]?.id || '');
    setPayProjectId(db.projects[0]?.id || '');
    setPayAmount('');
    setPayDate(todayISO());
    setPayNote('');
    setPaySyncFinance(true);
    setPayModalOpen(true);
  };

  const handleSavePayment = (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(payAmount);
    if (!payWorkerId) {
      notify('Ishchini tanlang', 'warning');
      return;
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      notify('To‘lov summasini to‘g‘ri kiriting', 'warning');
      return;
    }
    addWorkerPayment(
      {
        workerId: payWorkerId,
        projectId: payProjectId || undefined,
        amount,
        date: payDate,
        note: payNote.trim() || 'Ish haqi to‘lovi',
      },
      paySyncFinance
    );
    setPayModalOpen(false);
  };

  const handleQuickAttendance = (
    worker: Worker,
    status: AttendanceRecord['status'],
    projectId?: string,
    hours?: number
  ) => {
    const existing = db.attendance.find((a) => a.workerId === worker.id && a.date === selectedDate);
    const defaultHours = status === 'Keldi' ? 8 : status === 'Yarim kun' ? 4 : 0;
    upsertAttendance({
      workerId: worker.id,
      projectId: projectId !== undefined ? projectId : existing?.projectId || db.projects[0]?.id,
      date: selectedDate,
      status,
      hours: hours !== undefined ? hours : defaultHours,
      note: existing?.note || '',
    });
  };

  const confirmDelete = () => {
    if (!deleteTarget) return;
    if (deleteTarget.type === 'worker') deleteWorker(deleteTarget.id);
    if (deleteTarget.type === 'attendance') deleteAttendance(deleteTarget.id);
    if (deleteTarget.type === 'payment') deleteWorkerPayment(deleteTarget.id);
    setDeleteTarget(null);
  };

  const sortedPayments = useMemo(
    () => [...db.workerPayments].sort((a, b) => b.date.localeCompare(a.date)),
    [db.workerPayments]
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Ishchilar va davomat
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Ustalar tarkibi, kunlik ish soatlari, biriktirilgan vazifalar va mehnat haqi hisobi.
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => openPaymentModal()}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#223454] bg-white dark:bg-[#111B2E] hover:bg-slate-50 dark:hover:bg-[#16233B] text-slate-800 dark:text-slate-100 text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <Wallet className="w-4 h-4 text-[#D4A843]" />
              To‘lov yozish
            </button>
            <button
              type="button"
              onClick={openAddWorker}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              Ishchi qo‘shish
            </button>
          </div>
        )}
      </div>

      {!isAdmin && (
        <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-4 py-3 text-sm text-cyan-800 dark:text-cyan-200 flex items-center gap-2.5">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>Ishchi rejimidasiz: jamoa ro‘yxati va davomatni ko‘rishingiz mumkin. Ish haqi va xodimlarni o‘zgartirish faqat Administrator uchun ochiq.</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 glass-surface">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Faol ishchilar</span>
            <Users className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {workerStats.activeWorkers}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Jami {db.workers.length} nafar usta
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 glass-surface">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Bugun ishda</span>
            <CalendarCheck className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {workerStats.todayPresent}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {formatUzDate(todayISO(), db.settings.dateFormat)}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 glass-surface">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Jami ish soati</span>
            <Clock className="w-4 h-4 text-cyan-500" />
          </div>
          <div className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatNumber(workerStats.totalHours, 0)} <span className="text-sm font-normal text-slate-400">soat</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {db.attendance.length} ta davomat yozuvi
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 glass-surface">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>{isAdmin ? 'To‘langan ish haqi' : 'Faol vazifalar'}</span>
            <Wallet className="w-4 h-4 text-[#D4A843]" />
          </div>
          <div className="mt-2 text-xl sm:text-2xl font-bold font-mono tabular-nums text-slate-900 dark:text-white truncate">
            {isAdmin
              ? formatUZS(workerStats.totalPaid)
              : db.projects.reduce((s, p) => s + p.tasks.filter((t) => !t.completed && t.assignedWorkerId).length, 0)}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {isAdmin ? `${db.workerPayments.length} ta to‘lov qayd etilgan` : 'Biriktirilgan ochiq ishlar'}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-slate-200 dark:border-[#1E2C47] flex items-center gap-6 overflow-x-auto">
        {(
          [
            { id: 'workers', label: 'Xodimlar tarkibi', icon: Users },
            { id: 'attendance', label: 'Kunlik davomat', icon: CalendarCheck },
            ...(isAdmin ? [{ id: 'payments' as const, label: 'Ish haqi to‘lovlari', icon: Wallet }] : []),
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`pb-3 text-sm font-medium flex items-center gap-2 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-4 h-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Tab 1: Workers */}
      {tab === 'workers' && (
        <div className="space-y-4">
          <div className="relative max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Ism, mutaxassislik yoki telefon..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40"
            />
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            {filteredWorkers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Ishchilar topilmadi. {isAdmin && '“Ishchi qo‘shish” tugmasi orqali qo‘shing.'}
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-[#1E2C47] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0B1221]">
                    <tr>
                      <th className="py-3 px-4">F.I.Sh.</th>
                      <th className="py-3 px-4">Mutaxassislik</th>
                      <th className="py-3 px-4">Telefon</th>
                      <th className="py-3 px-4">Holat</th>
                      <th className="py-3 px-4 text-right">Ish soati</th>
                      <th className="py-3 px-4 text-right">Ochiq vazifa</th>
                      {isAdmin && <th className="py-3 px-4 text-right">Kunlik stavka</th>}
                      {isAdmin && <th className="py-3 px-4 text-right">Balans</th>}
                      {isAdmin && <th className="py-3 px-4 text-right">Amallar</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                    {filteredWorkers.map((w) => {
                      const stats = workerFinancialMap.get(w.id) ?? {
                        hours: 0,
                        earned: 0,
                        paid: 0,
                        days: 0,
                        tasksCount: 0,
                      };
                      const balance = stats.earned - stats.paid;
                      return (
                        <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/60 transition-colors">
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{w.fullName}</div>
                            {w.notes && (
                              <div className="text-xs text-slate-500 dark:text-slate-400 truncate max-w-[220px]">
                                {w.notes}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">{w.specialty}</td>
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {isAdmin ? w.phone || '—' : 'Maxfiy'}
                          </td>
                          <td className="py-3.5 px-4">
                            <span
                              className={`text-xs font-medium ${
                                w.status === 'Faol'
                                  ? 'text-emerald-600 dark:text-emerald-400'
                                  : w.status === 'Dam olishda'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : 'text-slate-500 dark:text-slate-400'
                              }`}
                            >
                              {w.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {formatNumber(stats.hours, 0)} s
                          </td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                            {stats.tasksCount}
                          </td>
                          {isAdmin && (
                            <td className="py-3.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200 whitespace-nowrap">
                              {formatUZS(w.dailyRate)}
                            </td>
                          )}
                          {isAdmin && (
                            <td
                              className={`py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap font-medium ${
                                balance > 0
                                  ? 'text-amber-600 dark:text-amber-400'
                                  : balance < 0
                                    ? 'text-cyan-600 dark:text-cyan-400'
                                    : 'text-emerald-600 dark:text-emerald-400'
                              }`}
                            >
                              {balance > 0 ? `+${formatUZS(balance)}` : formatUZS(balance)}
                            </td>
                          )}
                          {isAdmin && (
                            <td className="py-3.5 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => openPaymentModal(w.id)}
                                  className="p-1.5 rounded-lg text-[#D4A843] hover:bg-amber-500/10 transition-colors"
                                  title="To‘lov yozish"
                                  aria-label="To‘lov yozish"
                                >
                                  <Wallet className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => openEditWorker(w)}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-blue-600 hover:bg-blue-500/10 transition-colors"
                                  title="Tahrirlash"
                                  aria-label="Tahrirlash"
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTarget({ type: 'worker', id: w.id, label: w.fullName })}
                                  className="p-1.5 rounded-lg text-slate-500 hover:text-red-500 hover:bg-red-500/10 transition-colors"
                                  title="O‘chirish"
                                  aria-label="O‘chirish"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
          {isAdmin && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Balans = (Davomat bo‘yicha hisoblangan kunlik stavka) − (To‘langan ish haqi). Musbat summa ishchiga to‘lanishi kerak bo‘lgan qarzni bildiradi.
            </p>
          )}
        </div>
      )}

      {/* Tab 2: Daily Attendance */}
      {tab === 'attendance' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <label htmlFor="att-date" className="text-sm font-medium text-slate-600 dark:text-slate-300">
                Sana:
              </label>
              <input
                id="att-date"
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {selectedDate === todayISO() ? 'Bugungi davomat jadvali' : formatUzDate(selectedDate, db.settings.dateFormat)}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            {db.workers.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Avval ishchilar qo‘shing.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-[#1E2C47] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0B1221]">
                    <tr>
                      <th className="py-3 px-4">Ishchi</th>
                      <th className="py-3 px-4">Davomat holati</th>
                      <th className="py-3 px-4">Loyiha</th>
                      <th className="py-3 px-4 text-right">Soat</th>
                      {isAdmin && <th className="py-3 px-4 text-right">Tozalash</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                    {db.workers.map((w) => {
                      const rec = db.attendance.find((a) => a.workerId === w.id && a.date === selectedDate);
                      return (
                        <tr key={w.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50">
                          <td className="py-3.5 px-4">
                            <div className="font-medium text-slate-900 dark:text-slate-100">{w.fullName}</div>
                            <div className="text-xs text-slate-500 dark:text-slate-400">{w.specialty}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex flex-wrap items-center gap-1.5">
                              {ATTENDANCE_OPTIONS.map((opt) => {
                                const active = rec?.status === opt;
                                const activeClass =
                                  opt === 'Keldi'
                                    ? 'bg-emerald-600 text-white border-emerald-600'
                                    : opt === 'Yarim kun'
                                      ? 'bg-amber-500 text-white border-amber-500'
                                      : 'bg-red-600 text-white border-red-600';
                                return (
                                  <button
                                    key={opt}
                                    type="button"
                                    onClick={() => handleQuickAttendance(w, opt)}
                                    className={`px-2.5 py-1 rounded-md border text-xs font-medium transition-colors whitespace-nowrap ${
                                      active
                                        ? activeClass
                                        : 'border-slate-200 dark:border-[#243658] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#16233B]'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <select
                              value={rec?.projectId ?? ''}
                              onChange={(e) =>
                                handleQuickAttendance(
                                  w,
                                  rec?.status ?? 'Keldi',
                                  e.target.value || undefined,
                                  rec?.hours ?? 8
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs text-slate-800 dark:text-slate-200 max-w-[200px]"
                            >
                              <option value="">Loyihasiz</option>
                              {db.projects.map((p) => (
                                <option key={p.id} value={p.id}>
                                  {p.title}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <input
                              type="number"
                              min={0}
                              max={24}
                              step={0.5}
                              value={rec?.hours ?? 0}
                              onChange={(e) =>
                                handleQuickAttendance(
                                  w,
                                  rec?.status ?? 'Keldi',
                                  rec?.projectId,
                                  Math.max(0, Math.min(24, Number(e.target.value) || 0))
                                )
                              }
                              className="w-20 px-2 py-1 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-right font-mono tabular-nums text-xs text-slate-900 dark:text-slate-100"
                            />
                          </td>
                          {isAdmin && (
                            <td className="py-3.5 px-4 text-right">
                              {rec ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDeleteTarget({
                                      type: 'attendance',
                                      id: rec.id,
                                      label: `${w.fullName} (${rec.date})`,
                                    })
                                  }
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                                  title="Yozuvni o‘chirish"
                                  aria-label="Yozuvni o‘chirish"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Tab 3: Worker Payments (Admin Only) */}
      {tab === 'payments' && isAdmin && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Barcha mehnat haqi to‘lovlari avtomatik ravishda Moliya bo‘limidagi “Mehnat haqi” xarajatlariga qo‘shilishi mumkin.
            </p>
            <button
              type="button"
              onClick={() => openPaymentModal()}
              className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              Yangi to‘lov
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
            {sortedPayments.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500 dark:text-slate-400">
                Hali ish haqi to‘lovlari yozilmagan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 dark:border-[#1E2C47] text-xs font-medium text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-[#0B1221]">
                    <tr>
                      <th className="py-3 px-4">Sana</th>
                      <th className="py-3 px-4">Ishchi</th>
                      <th className="py-3 px-4">Loyiha</th>
                      <th className="py-3 px-4">Izoh</th>
                      <th className="py-3 px-4 text-right">Summa</th>
                      <th className="py-3 px-4 text-right">O‘chirish</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#1A263F]">
                    {sortedPayments.map((p) => {
                      const worker = db.workers.find((w) => w.id === p.workerId);
                      const proj = db.projects.find((pr) => pr.id === p.projectId);
                      return (
                        <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50">
                          <td className="py-3.5 px-4 font-mono text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                            {formatUzDate(p.date, db.settings.dateFormat)}
                          </td>
                          <td className="py-3.5 px-4 font-medium text-slate-900 dark:text-slate-100">
                            {worker?.fullName ?? 'O‘chirilgan ishchi'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                            {proj?.title ?? 'Umumiy'}
                          </td>
                          <td className="py-3.5 px-4 text-slate-500 dark:text-slate-400">{p.note}</td>
                          <td className="py-3.5 px-4 text-right font-mono tabular-nums font-medium text-slate-900 dark:text-white whitespace-nowrap">
                            {formatUZS(p.amount)}
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setDeleteTarget({
                                  type: 'payment',
                                  id: p.id,
                                  label: `${worker?.fullName ?? 'Ishchi'} — ${formatUZS(p.amount)}`,
                                })
                              }
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                              aria-label="To‘lovni o‘chirish"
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
            )}
          </div>
        </div>
      )}

      {/* Add/Edit Worker Modal */}
      <Modal
        open={workerModalOpen}
        onClose={() => setWorkerModalOpen(false)}
        title={editingWorker ? 'Ishchini tahrirlash' : 'Yangi ishchi qo‘shish'}
      >
        <form onSubmit={handleSaveWorker} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                F.I.Sh. *
              </label>
              <input
                type="text"
                required
                value={wName}
                onChange={(e) => setWName(e.target.value)}
                placeholder="Masalan: Jasur Toshmatov"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Mutaxassislik *
              </label>
              <input
                type="text"
                required
                value={wSpecialty}
                onChange={(e) => setWSpecialty(e.target.value)}
                placeholder="Kafelchi, bo‘yoqchi, elektrik..."
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Telefon raqami
              </label>
              <input
                type="tel"
                value={wPhone}
                onChange={(e) => setWPhone(e.target.value)}
                placeholder="+998 90 123 45 67"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Kunlik stavka (UZS)
              </label>
              <input
                type="number"
                min={0}
                step={10000}
                value={wDailyRate}
                onChange={(e) => setWDailyRate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Holat
            </label>
            <div className="flex items-center gap-2">
              {STATUS_OPTIONS.map((opt) => (
                <button
                  key={opt}
                  type="button"
                  onClick={() => setWStatus(opt)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
                    wStatus === opt
                      ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-400'
                      : 'border-slate-200 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Izoh
            </label>
            <textarea
              rows={2}
              value={wNotes}
              onChange={(e) => setWNotes(e.target.value)}
              placeholder="Tajriba, asboblar, ishlash jadvali haqida..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setWorkerModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4" />
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      {/* Payment Modal */}
      <Modal
        open={payModalOpen}
        onClose={() => setPayModalOpen(false)}
        title="Ish haqi to‘lovini qayd etish"
      >
        <form onSubmit={handleSavePayment} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Ishchi *
            </label>
            <select
              required
              value={payWorkerId}
              onChange={(e) => setPayWorkerId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="">Ishchini tanlang</option>
              {db.workers.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.fullName} — {w.specialty}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Summa (UZS) *
              </label>
              <input
                type="number"
                required
                min={1000}
                step={10000}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                placeholder="500000"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={payDate}
                onChange={(e) => setPayDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Loyiha (ixtiyoriy)
            </label>
            <select
              value={payProjectId}
              onChange={(e) => setPayProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
            >
              <option value="">Umumiy</option>
              {db.projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1.5">
              Izoh
            </label>
            <input
              type="text"
              value={payNote}
              onChange={(e) => setPayNote(e.target.value)}
              placeholder="Avans, haftalik hisob-kitob..."
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={paySyncFinance}
              onChange={(e) => setPaySyncFinance(e.target.checked)}
              className="rounded border-slate-300 text-blue-600"
            />
            Moliya bo‘limida “Mehnat haqi” xarajati sifatida ham saqlash
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-300"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              To‘lovni saqlash
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        title="Yozuvni o‘chirish"
        description={
          deleteTarget
            ? `“${deleteTarget.label}” yozuvini rostdan ham o‘chirmoqchimisiz?`
            : ''
        }
        confirmLabel="Ha, o‘chirish"
      />
    </div>
  );
}
