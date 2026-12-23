import React, { useMemo, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { CalendarEventType } from '../types';
import {
  UZ_MONTHS_FULL,
  UZ_WEEKDAYS_SHORT,
  formatUzDate,
  todayISO,
} from '../utils/format';
import { Modal } from './ui/Modal';
import { VoiceInputButton } from './ui/VoiceInputButton';

const TYPE_LABELS: Record<CalendarEventType, string> = {
  vazifa: 'Vazifa',
  uchrashuv: 'Uchrashuv',
  muddat: 'Loyiha muddati',
  eslatma: 'Eslatma',
};

function typeColor(type: CalendarEventType): string {
  switch (type) {
    case 'uchrashuv':
      return 'text-blue-600 dark:text-blue-400';
    case 'muddat':
      return 'text-[#B58927] dark:text-[#D4A843]';
    case 'eslatma':
      return 'text-amber-600 dark:text-amber-400';
    default:
      return 'text-emerald-600 dark:text-emerald-400';
  }
}

export function CalendarView() {
  const { db, addEvent, updateEvent, deleteEvent, setSelectedProjectId, setActiveSection } = useStore();
  const today = todayISO();

  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });
  const [selectedDate, setSelectedDate] = useState(today);
  const [filterType, setFilterType] = useState<'all' | CalendarEventType>('all');
  const [modalOpen, setModalOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    date: today,
    time: '10:00',
    type: 'vazifa' as CalendarEventType,
    projectId: '',
    customerId: '',
    notes: '',
  });

  // Combine real events with auto-projected project deadlines
  const allEntries = useMemo(() => {
    const evs = db.events.map((e) => ({
      id: e.id,
      source: 'event' as const,
      title: e.title,
      date: e.date,
      time: e.time,
      type: e.type,
      projectId: e.projectId,
      notes: e.notes,
      completed: e.completed,
    }));

    const deadlines = db.projects
      .filter((p) => p.status !== 'Tugallandi' && p.expectedEndDate)
      .map((p) => ({
        id: `dl_${p.id}`,
        source: 'deadline' as const,
        title: `Muddat: ${p.title}`,
        date: p.expectedEndDate,
        time: '',
        type: 'muddat' as CalendarEventType,
        projectId: p.id,
        notes: p.location,
        completed: false,
      }));

    return [...evs, ...deadlines].filter((x) => filterType === 'all' || x.type === filterType);
  }, [db.events, db.projects, filterType]);

  const monthCells = useMemo(() => {
    const firstDay = new Date(viewMonth.year, viewMonth.month, 1);
    const startWeekday = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewMonth.year, viewMonth.month + 1, 0).getDate();
    const cells: { iso: string; day: number }[] = [];

    for (let i = 0; i < startWeekday; i++) {
      cells.push({ iso: `empty_${i}`, day: 0 });
    }
    for (let day = 1; day <= daysInMonth; day++) {
      const m = String(viewMonth.month + 1).padStart(2, '0');
      const d = String(day).padStart(2, '0');
      cells.push({ iso: `${viewMonth.year}-${m}-${d}`, day });
    }
    return cells;
  }, [viewMonth]);

  const selectedDayItems = useMemo(
    () => allEntries.filter((e) => e.date === selectedDate).sort((a, b) => a.time.localeCompare(b.time)),
    [allEntries, selectedDate]
  );

  const upcomingWeekItems = useMemo(
    () => allEntries.filter((e) => e.date >= today && !e.completed).sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8),
    [allEntries, today]
  );

  const changeMonth = (delta: number) => {
    setViewMonth((prev) => {
      const dt = new Date(prev.year, prev.month + delta, 1);
      return { year: dt.getFullYear(), month: dt.getMonth() };
    });
  };

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addEvent({
      title: form.title.trim(),
      date: form.date,
      time: form.time,
      type: form.type,
      projectId: form.projectId || undefined,
      customerId: form.customerId || undefined,
      notes: form.notes.trim(),
      completed: false,
    });
    setSelectedDate(form.date);
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Ish kalendari va vazifalar
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Kunlik rejalar, mijoz uchrashuvlari, eslatmalar va loyiha muddatlari.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setForm({
              title: '',
              date: selectedDate,
              time: '10:00',
              type: 'vazifa',
              projectId: '',
              customerId: '',
              notes: '',
            });
            setModalOpen(true);
          }}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Vazifa / uchrashuv
        </button>
      </div>

      {/* Type Filter */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        {(
          [
            ['all', 'Barchasi'],
            ['vazifa', 'Vazifalar'],
            ['uchrashuv', 'Uchrashuvlar'],
            ['muddat', 'Muddatlar'],
            ['eslatma', 'Eslatmalar'],
          ] as const
        ).map(([k, label]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilterType(k)}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium border whitespace-nowrap shrink-0 ${
              filterType === k
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white dark:bg-[#0F172A] text-slate-600 dark:text-slate-300 border-slate-200 dark:border-[#1E2C47]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <section className="xl:col-span-7 p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <div className="flex items-center justify-between gap-2 mb-5">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              {UZ_MONTHS_FULL[viewMonth.month]} {viewMonth.year}
            </h3>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => changeMonth(-1)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#131E33]"
                aria-label="Oldingi oy"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  const now = new Date();
                  setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
                  setSelectedDate(today);
                }}
                className="px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-[#1E2C47] hover:bg-slate-100 dark:hover:bg-[#131E33]"
              >
                Bugun
              </button>
              <button
                type="button"
                onClick={() => changeMonth(1)}
                className="p-2 rounded-lg hover:bg-slate-100 dark:hover:bg-[#131E33]"
                aria-label="Keyingi oy"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 mb-2 text-center text-xs font-medium text-slate-500 dark:text-slate-400">
            {UZ_WEEKDAYS_SHORT.map((d) => (
              <div key={d} className="py-1">{d}</div>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1">
            {monthCells.map((cell) => {
              if (cell.day === 0) {
                return <div key={cell.iso} className="h-14 sm:h-16" />;
              }
              const count = allEntries.filter((e) => e.date === cell.iso).length;
              const isSelected = cell.iso === selectedDate;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDate(cell.iso)}
                  className={`h-14 sm:h-16 rounded-lg border p-1.5 flex flex-col items-start justify-between transition-colors ${
                    isSelected
                      ? 'border-blue-600 bg-blue-600/10 dark:bg-blue-500/15'
                      : isToday
                        ? 'border-[#D4A843]/70 bg-[#D4A843]/5'
                        : 'border-slate-100 dark:border-[#1E2C47]/60 hover:bg-slate-50 dark:hover:bg-[#131E33]'
                  }`}
                >
                  <span
                    className={`text-xs font-mono tabular-nums font-semibold ${
                      isSelected
                        ? 'text-blue-600 dark:text-blue-400'
                        : isToday
                          ? 'text-[#B58927] dark:text-[#D4A843]'
                          : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {cell.day}
                  </span>
                  {count > 0 && (
                    <span className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {count} ta
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Day + Upcoming */}
        <div className="xl:col-span-5 space-y-5">
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white font-mono tabular-nums">
                {formatUzDate(selectedDate, db.settings.dateFormat)}
              </h3>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                {selectedDayItems.length} ta reja
              </span>
            </div>

            {selectedDayItems.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-5">
                Bu kun uchun vazifa yoki uchrashuv belgilanmagan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {selectedDayItems.map((item) => (
                  <li key={item.id} className="py-3 flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {item.source === 'event' && (
                        <button
                          type="button"
                          onClick={() => updateEvent(item.id, { completed: !item.completed })}
                          className={`mt-0.5 w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                            item.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                          aria-label="Holatni o‘zgartirish"
                        >
                          {item.completed && <Check className="w-3.5 h-3.5" />}
                        </button>
                      )}
                      <div className="min-w-0">
                        <p className={`text-sm font-medium ${item.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-white'}`}>
                          {item.title}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                          <span className={typeColor(item.type)}>{TYPE_LABELS[item.type]}</span>
                          {item.time ? <span className="font-mono"> · {item.time}</span> : null}
                        </p>
                        {item.notes && (
                          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{item.notes}</p>
                        )}
                      </div>
                    </div>
                    {item.source === 'event' ? (
                      <button
                        type="button"
                        onClick={() => deleteEvent(item.id)}
                        className="p-1 text-slate-400 hover:text-red-500 shrink-0"
                        aria-label="O‘chirish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    ) : (
                      item.projectId && (
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedProjectId(item.projectId!);
                            setActiveSection('projects');
                          }}
                          className="text-xs font-medium text-blue-600 dark:text-blue-400 shrink-0"
                        >
                          Ochish
                        </button>
                      )
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">
              Kelgusi rejalar ro‘yxati
            </h3>
            {upcomingWeekItems.length === 0 ? (
              <p className="text-xs text-slate-500">Hali kelgusi rejalar yo‘q.</p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {upcomingWeekItems.map((item) => (
                  <li key={`up_${item.id}`} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-800 dark:text-slate-200 truncate">{item.title}</p>
                      <p className={`text-xs ${typeColor(item.type)}`}>{TYPE_LABELS[item.type]}</p>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-slate-500 shrink-0">
                      {formatUzDate(item.date, db.settings.dateFormat)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Kalendarga yangi reja qo‘shish"
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleAddEvent} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Sarlavha *
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((s) => ({ ...s, title: e.target.value }))}
                placeholder="Masalan: Mijoz bilan material tanlash"
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
                required
              />
              <VoiceInputButton
                onTranscript={(text) =>
                  setForm((s) => ({ ...s, title: s.title ? `${s.title} ${text}` : text }))
                }
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Turi
              </label>
              <select
                value={form.type}
                onChange={(e) => setForm((s) => ({ ...s, type: e.target.value as CalendarEventType }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="vazifa">Vazifa</option>
                <option value="uchrashuv">Uchrashuv</option>
                <option value="eslatma">Eslatma</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Sana
              </label>
              <input
                type="date"
                value={form.date}
                onChange={(e) => setForm((s) => ({ ...s, date: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Vaqt
              </label>
              <input
                type="time"
                value={form.time}
                onChange={(e) => setForm((s) => ({ ...s, time: e.target.value }))}
                className="w-full px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Bog‘liq loyiha (ixtiyoriy)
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
              Izoh
            </label>
            <div className="flex items-start gap-2">
              <textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm((s) => ({ ...s, notes: e.target.value }))}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
              <VoiceInputButton
                onTranscript={(text) =>
                  setForm((s) => ({ ...s, notes: s.notes ? `${s.notes} ${text}` : text }))
                }
                title="Izohni ovoz bilan kiritish"
              />
            </div>
          </div>
          <div className="pt-2 flex justify-end gap-3">
            <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium">
              Bekor qilish
            </button>
            <button type="submit" className="px-5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium">
              Qo‘shish
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
