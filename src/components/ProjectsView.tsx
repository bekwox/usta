import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ImagePlus,
  KanbanSquare,
  Layers,
  LayoutGrid,
  MapPin,
  Package,
  Plus,
  Search,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Project, ProjectPhotoPhase, ProjectStage, ProjectStatus } from '../types';
import { compressImageFile } from '../services/firebaseAdapter';
import { formatUZS, formatUzDate, generateId, todayISO } from '../utils/format';
import { calculateSmartHouseReport } from '../utils/smartEstimatorEngine';
import { Modal } from './ui/Modal';
import { SafeImage } from './ui/SafeImage';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { VoiceInputButton } from './ui/VoiceInputButton';

const STATUS_OPTIONS: ProjectStatus[] = ['Yangi', 'Jarayonda', 'Kutilmoqda', 'Tugallandi'];

const PHOTO_PHASES: Array<{ id: ProjectPhotoPhase; label: string }> = [
  { id: 'oldin', label: 'Oldin' },
  { id: 'jarayonda', label: 'Jarayonda' },
  { id: 'keyin', label: 'Keyin' },
];

function photoPhaseLabel(phase?: ProjectPhotoPhase): string {
  if (phase === 'oldin') return 'Oldin';
  if (phase === 'keyin') return 'Keyin';
  return 'Jarayonda';
}

function photoPhaseClass(phase?: ProjectPhotoPhase): string {
  if (phase === 'oldin') return 'text-amber-600 dark:text-amber-400';
  if (phase === 'keyin') return 'text-emerald-600 dark:text-emerald-400';
  return 'text-cyan-600 dark:text-cyan-400';
}

function statusColor(status: ProjectStatus): string {
  switch (status) {
    case 'Jarayonda':
      return 'text-blue-600 dark:text-blue-400';
    case 'Tugallandi':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Kutilmoqda':
      return 'text-amber-600 dark:text-amber-400';
    default:
      return 'text-slate-500 dark:text-slate-400';
  }
}

export function ProjectsView() {
  const {
    db,
    currentRole,
    selectedProjectId,
    setSelectedProjectId,
    addProject,
    updateProject,
    deleteProject,
    addDailyReport,
    updateDailyReport,
    deleteDailyReport,
    addTransaction,
    notify,
  } = useStore();
  const isAdmin = currentRole === 'admin';

  const [viewMode, setViewMode] = useState<'grid' | 'kanban'>('grid');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'Barchasi' | ProjectStatus>('Barchasi');
  const [formOpen, setFormOpen] = useState(false);
  const [editingProject, setEditingProject] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);

  // Detail sub-forms
  const [newNote, setNewNote] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDate, setNewTaskDate] = useState(todayISO());
  const [newTaskPriority, setNewTaskPriority] = useState<'Yuqori' | 'O‘rta' | 'Past'>('O‘rta');
  const [newTaskWorkerId, setNewTaskWorkerId] = useState('');
  const [newStageTitle, setNewStageTitle] = useState('');
  const [newStageStart, setNewStageStart] = useState(todayISO());
  const [newStageEnd, setNewStageEnd] = useState(todayISO());
  const [txAmount, setTxAmount] = useState('');
  const [txType, setTxType] = useState<'tushum' | 'xarajat'>('xarajat');
  const [txDesc, setTxDesc] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [uploadPhase, setUploadPhase] = useState<ProjectPhotoPhase>('jarayonda');
  const [photoFilter, setPhotoFilter] = useState<'all' | ProjectPhotoPhase>('all');
  const [reportWorkerId, setReportWorkerId] = useState('');
  const [reportHours, setReportHours] = useState('8');
  const [reportSummary, setReportSummary] = useState('');
  const [reportBlockers, setReportBlockers] = useState('');

  // Project create/edit form state
  const [formState, setFormState] = useState({
    title: '',
    customerId: '',
    location: '',
    description: '',
    startDate: todayISO(),
    expectedEndDate: todayISO(),
    status: 'Yangi' as ProjectStatus,
    contractAmount: '',
  });
  const [formError, setFormError] = useState('');

  const filteredProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.projects.filter((p) => {
      if (statusFilter !== 'Barchasi' && p.status !== statusFilter) return false;
      if (!q) return true;
      const customer = db.customers.find((c) => c.id === p.customerId);
      return (
        p.title.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q) ||
        (customer?.fullName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [db.projects, db.customers, search, statusFilter]);

  const selectedProject = useMemo(
    () => db.projects.find((p) => p.id === selectedProjectId) ?? null,
    [db.projects, selectedProjectId]
  );

  const openCreateModal = () => {
    setEditingProject(null);
    setFormState({
      title: '',
      customerId: db.customers[0]?.id ?? '',
      location: '',
      description: '',
      startDate: todayISO(),
      expectedEndDate: todayISO(),
      status: 'Yangi',
      contractAmount: '',
    });
    setFormError('');
    setFormOpen(true);
  };

  const openEditModal = (project: Project) => {
    setEditingProject(project);
    setFormState({
      title: project.title,
      customerId: project.customerId,
      location: project.location,
      description: project.description,
      startDate: project.startDate,
      expectedEndDate: project.expectedEndDate,
      status: project.status,
      contractAmount: String(project.contractAmount || ''),
    });
    setFormError('');
    setFormOpen(true);
  };

  const handleSaveProject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.title.trim()) {
      setFormError('Loyiha nomini kiriting.');
      return;
    }
    const contractAmount = Math.max(0, Number(formState.contractAmount) || 0);
    if (editingProject) {
      updateProject(editingProject.id, {
        title: formState.title.trim(),
        customerId: formState.customerId,
        location: formState.location.trim(),
        description: formState.description.trim(),
        startDate: formState.startDate,
        expectedEndDate: formState.expectedEndDate,
        status: formState.status,
        contractAmount,
      });
      notify('Loyiha yangilandi');
    } else {
      const created = addProject({
        title: formState.title.trim(),
        customerId: formState.customerId,
        location: formState.location.trim() || 'Manzil kiritilmagan',
        description: formState.description.trim(),
        startDate: formState.startDate,
        expectedEndDate: formState.expectedEndDate,
        status: formState.status,
        contractAmount,
        photos: [],
        notes: [],
        tasks: [],
      });
      setSelectedProjectId(created.id);
    }
    setFormOpen(false);
  };

  const handlePhotoUpload = async (project: Project, file: File | undefined) => {
    if (!file) return;
    setUploadingPhoto(true);
    try {
      const url = await compressImageFile(file);
      updateProject(project.id, {
        photos: [
          {
            id: generateId('ph'),
            url,
            caption: file.name.replace(/\.[^.]+$/, ''),
            phase: uploadPhase,
            uploadedAt: todayISO(),
          },
          ...project.photos,
        ],
      });
      notify(`Rasm "${photoPhaseLabel(uploadPhase)}" bosqichi bilan qo‘shildi`);
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Rasm yuklanmadi', 'error');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // Detail View
  if (selectedProject) {
    const customer = db.customers.find((c) => c.id === selectedProject.customerId);
    const projectTxs = db.transactions
      .filter((t) => t.projectId === selectedProject.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const income = projectTxs
      .filter((t) => t.type === 'tushum')
      .reduce((acc, t) => acc + t.amount, 0);
    const expense = projectTxs
      .filter((t) => t.type === 'xarajat')
      .reduce((acc, t) => acc + t.amount, 0);
    const profit = income - expense;
    const completedTasks = selectedProject.tasks.filter((t) => t.completed).length;

    const linkedClassicEstimateTotal = db.estimates
      .filter((e) => e.projectId === selectedProject.id)
      .reduce((acc, e) => {
        const matTotal = e.materials.reduce((m, r) => m + r.quantity * r.unitPrice, 0);
        return acc + e.laborCost + matTotal + e.additionalExpenses - e.discount;
      }, 0);
    const linkedSmartEstimateTotal = db.smartEstimates
      .filter((se) => se.linkedProjectId === selectedProject.id)
      .reduce((acc, se) => {
        try {
          return acc + calculateSmartHouseReport(se, db.catalogProducts).summary.grandTotal;
        } catch {
          return acc;
        }
      }, 0);
    const plannedBudget =
      linkedSmartEstimateTotal > 0
        ? linkedSmartEstimateTotal
        : linkedClassicEstimateTotal > 0
          ? linkedClassicEstimateTotal
          : selectedProject.contractAmount;
    const plannedSourceLabel =
      linkedSmartEstimateTotal > 0
        ? 'Uy smetasi PRO bo‘yicha'
        : linkedClassicEstimateTotal > 0
          ? 'Bog‘langan smeta bo‘yicha'
          : 'Shartnoma summasi bo‘yicha';
    const budgetPercent = plannedBudget > 0 ? Math.min(130, Math.round((expense / plannedBudget) * 100)) : 0;
    const isOverBudget = plannedBudget > 0 && expense > plannedBudget;

    const projectReports = db.dailyReports
      .filter((r) => r.projectId === selectedProject.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const projectMovements = db.movements
      .filter((m) => m.projectId === selectedProject.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const projectShopping = db.shoppingList.filter((i) => i.projectId === selectedProject.id);
    const filteredPhotos = selectedProject.photos.filter(
      (ph) => photoFilter === 'all' || (ph.phase ?? 'jarayonda') === photoFilter
    );

    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setSelectedProjectId(null)}
            className="inline-flex items-center gap-2 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" />
            Barcha loyihalar
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => openEditModal(selectedProject)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33] whitespace-nowrap shrink-0"
            >
              <Edit3 className="w-4 h-4" />
              Tahrirlash
            </button>
            <button
              type="button"
              onClick={() => setDeleteTarget(selectedProject)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-red-300 dark:border-red-900/60 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-4 h-4" />
              O‘chirish
            </button>
          </div>
        </div>

        {/* Overview Header */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
            <div className="space-y-2 max-w-3xl">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className={`font-semibold ${statusColor(selectedProject.status)}`}>
                  {selectedProject.status}
                </span>
                <span aria-hidden="true">·</span>
                <span>{customer?.fullName ?? 'Mijoz biriktirilmagan'}</span>
                {selectedProject.isDemo && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-[#C99B35] dark:text-[#D4A843]">Demo yozuv</span>
                  </>
                )}
              </div>
              <h2 className="text-2xl font-semibold text-slate-900 dark:text-white">
                {selectedProject.title}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {selectedProject.description || 'Tavsif kiritilmagan.'}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5" />
                  {selectedProject.location}
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono tabular-nums">
                  <Calendar className="w-3.5 h-3.5" />
                  {formatUzDate(selectedProject.startDate, db.settings.dateFormat)} — {formatUzDate(selectedProject.expectedEndDate, db.settings.dateFormat)}
                </span>
              </div>
            </div>

            <div className="shrink-0">
              <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                Holatni o‘zgartirish
              </label>
              <select
                value={selectedProject.status}
                onChange={(e) => {
                  updateProject(selectedProject.id, { status: e.target.value as ProjectStatus });
                  notify('Loyiha holati yangilandi');
                }}
                className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-blue-500"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {isAdmin && (
            <div className="mt-6 pt-5 border-t border-slate-200 dark:border-[#1E2C47] space-y-5">
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Shartnoma summasi</p>
                  <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatUZS(selectedProject.contractAmount)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Olingan to‘lov</p>
                  <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-blue-600 dark:text-blue-400">
                    {formatUZS(income)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Xarajatlar (Fakt)</p>
                  <p className="mt-1 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
                    {formatUZS(expense)}
                  </p>
                </div>
                <div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Joriy foyda</p>
                  <p className={`mt-1 text-lg font-mono font-semibold tabular-nums ${profit >= 0 ? 'text-[#B58927] dark:text-[#D4A843]' : 'text-red-500'}`}>
                    {formatUZS(profit)}
                  </p>
                </div>
              </div>

              {/* Planned vs Actual Expenses */}
              {plannedBudget > 0 && (
                <div className="p-3.5 rounded-xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      Reja vs Faktik xarajat ({plannedSourceLabel})
                    </span>
                    <span className={`font-mono font-semibold tabular-nums ${isOverBudget ? 'text-red-500' : 'text-cyan-600 dark:text-cyan-400'}`}>
                      {formatUZS(expense, true)} / {formatUZS(plannedBudget, true)} ({budgetPercent}%)
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isOverBudget
                          ? 'bg-gradient-to-r from-amber-500 to-red-500'
                          : 'bg-gradient-to-r from-blue-600 to-cyan-400'
                      }`}
                      style={{ width: `${Math.min(100, budgetPercent)}%` }}
                    />
                  </div>
                  {isOverBudget && (
                    <p className="text-[11px] text-red-500 font-medium">
                      Diqqat: Faktik xarajat rejadagidan {formatUZS(expense - plannedBudget)} ga oshgan.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Overall Progress Bar */}
          {(() => {
            const stages = selectedProject.stages ?? [];
            const pct =
              stages.length > 0
                ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
                : selectedProject.tasks.length > 0
                  ? Math.round((completedTasks / selectedProject.tasks.length) * 100)
                  : selectedProject.status === 'Tugallandi'
                    ? 100
                    : 0;
            return (
              <div className="mt-5 pt-4 border-t border-slate-100 dark:border-[#1E2C47]/70">
                <div className="flex items-center justify-between text-xs mb-1.5">
                  <span className="text-slate-500 dark:text-slate-400 font-medium">
                    Umumiy bajarilish jarayoni
                  </span>
                  <span className="font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
                    {pct}%
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })()}
        </section>

        {/* Project Stages & Timeline */}
        <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-500" />
              Bosqichlar va muddatlar jadvali
            </h3>
            <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
              {(selectedProject.stages ?? []).length} ta bosqich
            </span>
          </div>

          <form
            className="grid grid-cols-1 sm:grid-cols-12 gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (!newStageTitle.trim()) return;
              const nextStage: ProjectStage = {
                id: generateId('stg'),
                title: newStageTitle.trim(),
                startDate: newStageStart,
                endDate: newStageEnd,
                progress: 0,
                status: 'Rejada',
                assignedWorkerIds: [],
              };
              updateProject(selectedProject.id, {
                stages: [...(selectedProject.stages ?? []), nextStage],
              });
              setNewStageTitle('');
              notify('Bosqich qo‘shildi');
            }}
          >
            <input
              type="text"
              placeholder="Yangi bosqich (masalan: Elektr montaji)..."
              value={newStageTitle}
              onChange={(e) => setNewStageTitle(e.target.value)}
              className="sm:col-span-5 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
            />
            <input
              type="date"
              value={newStageStart}
              onChange={(e) => setNewStageStart(e.target.value)}
              className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <input
              type="date"
              value={newStageEnd}
              onChange={(e) => setNewStageEnd(e.target.value)}
              className="sm:col-span-2 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs font-mono text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium whitespace-nowrap"
            >
              Qo‘shish
            </button>
          </form>

          {(selectedProject.stages ?? []).length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-2">
              Hali loyiha bosqichlari kiritilmagan.
            </p>
          ) : (
            <div className="space-y-3">
              {(selectedProject.stages ?? []).map((stage) => {
                const updateStage = (patch: Partial<ProjectStage>) => {
                  updateProject(selectedProject.id, {
                    stages: (selectedProject.stages ?? []).map((s) =>
                      s.id === stage.id ? { ...s, ...patch } : s
                    ),
                  });
                };
                return (
                  <div
                    key={stage.id}
                    className="p-4 rounded-lg border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] space-y-3"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-slate-900 dark:text-white">
                          {stage.title}
                        </p>
                        <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                          {formatUzDate(stage.startDate, db.settings.dateFormat)} — {formatUzDate(stage.endDate, db.settings.dateFormat)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <select
                          value={stage.status}
                          onChange={(e) => {
                            const status = e.target.value as ProjectStage['status'];
                            updateStage({
                              status,
                              progress: status === 'Tugallandi' ? 100 : status === 'Rejada' ? 0 : Math.max(stage.progress, 25),
                            });
                          }}
                          className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="Rejada">Rejada</option>
                          <option value="Jarayonda">Jarayonda</option>
                          <option value="Tugallandi">Tugallandi</option>
                        </select>
                        <button
                          type="button"
                          onClick={() =>
                            updateProject(selectedProject.id, {
                              stages: (selectedProject.stages ?? []).filter((s) => s.id !== stage.id),
                            })
                          }
                          className="p-1 text-slate-400 hover:text-red-500"
                          aria-label="Bosqichni o‘chirish"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={stage.progress}
                        onChange={(e) => {
                          const progress = Number(e.target.value);
                          updateStage({
                            progress,
                            status: progress === 100 ? 'Tugallandi' : progress > 0 ? 'Jarayonda' : 'Rejada',
                          });
                        }}
                        className="flex-1 accent-blue-500"
                      />
                      <span className="w-11 text-right text-xs font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
                        {stage.progress}%
                      </span>
                    </div>

                    {db.workers.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1 mr-1">
                          <UserCheck className="w-3.5 h-3.5" /> Ustalar:
                        </span>
                        {db.workers.map((w) => {
                          const assigned = stage.assignedWorkerIds.includes(w.id);
                          return (
                            <button
                              key={w.id}
                              type="button"
                              onClick={() => {
                                const next = assigned
                                  ? stage.assignedWorkerIds.filter((id) => id !== w.id)
                                  : [...stage.assignedWorkerIds, w.id];
                                updateStage({ assignedWorkerIds: next });
                              }}
                              className={`px-2 py-0.5 rounded border transition-colors ${
                                assigned
                                  ? 'border-blue-500 bg-blue-600/15 text-blue-600 dark:text-blue-400 font-medium'
                                  : 'border-slate-200 dark:border-[#1E2C47] text-slate-500 dark:text-slate-400 hover:border-blue-500/40'
                              }`}
                            >
                              {w.fullName.split(' ')[0]}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Tasks */}
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
            <div className="flex items-center justify-between gap-2 mb-4">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Vazifalar
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {completedTasks}/{selectedProject.tasks.length} bajarildi
              </span>
            </div>

            <form
              className="space-y-2 mb-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newTaskTitle.trim()) return;
                updateProject(selectedProject.id, {
                  tasks: [
                    {
                      id: generateId('pt'),
                      title: newTaskTitle.trim(),
                      dueDate: newTaskDate,
                      completed: false,
                      priority: newTaskPriority,
                      assignedWorkerId: newTaskWorkerId || undefined,
                    },
                    ...selectedProject.tasks,
                  ],
                });
                setNewTaskTitle('');
                notify('Vazifa qo‘shildi');
              }}
            >
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Yangi vazifa..."
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-blue-500"
                />
                <VoiceInputButton
                  onTranscript={(text) =>
                    setNewTaskTitle((prev) => (prev ? `${prev} ${text}` : text))
                  }
                  title="Vazifani ovoz bilan kiritish"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shrink-0"
                >
                  Qo‘shish
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="date"
                  value={newTaskDate}
                  onChange={(e) => setNewTaskDate(e.target.value)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs font-mono text-slate-900 dark:text-slate-100"
                />
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as 'Yuqori' | 'O‘rta' | 'Past')}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="Yuqori">Yuqori</option>
                  <option value="O‘rta">O‘rta</option>
                  <option value="Past">Past</option>
                </select>
                <select
                  value={newTaskWorkerId}
                  onChange={(e) => setNewTaskWorkerId(e.target.value)}
                  className="flex-1 min-w-[140px] px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">Ishchi biriktirish</option>
                  {db.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName}
                    </option>
                  ))}
                </select>
              </div>
            </form>

            {selectedProject.tasks.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Hali vazifa qo‘shilmagan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {selectedProject.tasks.map((task) => {
                  const assignedWorker = db.workers.find((w) => w.id === task.assignedWorkerId);
                  return (
                    <li key={task.id} className="py-2.5 flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(selectedProject.id, {
                            tasks: selectedProject.tasks.map((t) =>
                              t.id === task.id ? { ...t, completed: !t.completed } : t
                            ),
                          })
                        }
                        className="flex items-center gap-3 text-left min-w-0 flex-1"
                      >
                        <span
                          className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                            task.completed
                              ? 'bg-emerald-600 border-emerald-600 text-white'
                              : 'border-slate-300 dark:border-slate-600'
                          }`}
                        >
                          {task.completed && <Check className="w-3.5 h-3.5" />}
                        </span>
                        <div className="min-w-0">
                          <p className={`text-sm truncate ${task.completed ? 'line-through text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
                            {task.title}
                          </p>
                          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                            {formatUzDate(task.dueDate, db.settings.dateFormat)} · {task.priority}
                            {assignedWorker ? ` · ${assignedWorker.fullName}` : ''}
                          </p>
                        </div>
                      </button>
                    <button
                      type="button"
                      onClick={() =>
                        updateProject(selectedProject.id, {
                          tasks: selectedProject.tasks.filter((t) => t.id !== task.id),
                        })
                      }
                      className="p-1.5 text-slate-400 hover:text-red-500 shrink-0"
                      aria-label="Vazifani o‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Project Finance (Admin Only) */}
          {isAdmin && (
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              To‘lovlar va xarajatlar
            </h3>

            <form
              className="grid grid-cols-1 sm:grid-cols-12 gap-2 mb-4"
              onSubmit={(e) => {
                e.preventDefault();
                const amount = Number(txAmount);
                if (!amount || amount <= 0) return;
                addTransaction({
                  type: txType,
                  category: txType === 'tushum' ? 'Bosqich to‘lovi' : 'Materiallar',
                  amount,
                  date: todayISO(),
                  projectId: selectedProject.id,
                  customerId: selectedProject.customerId || undefined,
                  description: txDesc.trim() || (txType === 'tushum' ? 'Loyiha to‘lovi' : 'Loyiha xarajati'),
                });
                setTxAmount('');
                setTxDesc('');
              }}
            >
              <select
                value={txType}
                onChange={(e) => setTxType(e.target.value as 'tushum' | 'xarajat')}
                className="sm:col-span-3 px-2.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="xarajat">Xarajat</option>
                <option value="tushum">To‘lov</option>
              </select>
              <input
                type="number"
                min="1"
                placeholder="Summa (UZS)"
                value={txAmount}
                onChange={(e) => setTxAmount(e.target.value)}
                className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
              />
              <input
                type="text"
                placeholder="Izoh"
                value={txDesc}
                onChange={(e) => setTxDesc(e.target.value)}
                className="sm:col-span-3 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                className="sm:col-span-2 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
              >
                Qo‘sh
              </button>
            </form>

            {projectTxs.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Ushbu loyiha bo‘yicha moliyaviy yozuvlar yo‘q.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70 max-h-64 overflow-y-auto">
                {projectTxs.map((tx) => (
                  <li key={tx.id} className="py-2.5 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm text-slate-900 dark:text-slate-100 truncate">
                        {tx.description}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatUzDate(tx.date, db.settings.dateFormat)} · {tx.category}
                      </p>
                    </div>
                    <span
                      className={`text-sm font-mono font-medium tabular-nums shrink-0 ${
                        tx.type === 'tushum'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {tx.type === 'tushum' ? '+' : '-'}{formatUZS(tx.amount)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          )}

          {/* Photos: Before / During / After */}
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Obyekt rasmlari (Oldin / Jarayonda / Keyin)
              </h3>
              <div className="flex items-center gap-2">
                <select
                  value={uploadPhase}
                  onChange={(e) => setUploadPhase(e.target.value as ProjectPhotoPhase)}
                  aria-label="Rasm bosqichini tanlash"
                  className="px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-800 dark:text-slate-200"
                >
                  {PHOTO_PHASES.map((ph) => (
                    <option key={ph.id} value={ph.id}>
                      {ph.label}
                    </option>
                  ))}
                </select>
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 text-xs font-medium cursor-pointer transition-colors">
                  <ImagePlus className="w-4 h-4" />
                  {uploadingPhoto ? 'Yuklanmoqda...' : 'Rasm yuklash'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      void handlePhotoUpload(selectedProject, e.target.files?.[0]);
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
            </div>

            {selectedProject.photos.length > 0 && (
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['all', 'oldin', 'jarayonda', 'keyin'] as const).map((ph) => {
                  const count =
                    ph === 'all'
                      ? selectedProject.photos.length
                      : selectedProject.photos.filter((p) => (p.phase ?? 'jarayonda') === ph).length;
                  return (
                    <button
                      key={ph}
                      type="button"
                      onClick={() => setPhotoFilter(ph)}
                      className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                        photoFilter === ph
                          ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
                          : 'border-slate-200 dark:border-[#1E2C47] text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                      }`}
                    >
                      {ph === 'all' ? 'Barchasi' : photoPhaseLabel(ph)} ({count})
                    </button>
                  );
                })}
              </div>
            )}

            {filteredPhotos.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-8 text-center">
                {selectedProject.photos.length === 0
                  ? 'Oldin, jarayonda yoki yakuniy natija rasmlarini bosqich tanlab shu yerga yuklang.'
                  : 'Tanlangan bosqich bo‘yicha rasm topilmadi.'}
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {filteredPhotos.map((photo) => (
                  <div key={photo.id} className="group relative rounded-lg overflow-hidden border border-slate-200 dark:border-[#1E2C47]">
                    <SafeImage
                      src={photo.url}
                      alt={photo.caption}
                      className="w-full h-40 object-cover"
                    />
                    <div className="px-3 py-2 flex items-center justify-between gap-2 bg-slate-50 dark:bg-[#131E33]">
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate">
                          {photo.caption}
                        </p>
                        <p className="text-[11px] font-mono tabular-nums flex items-center gap-1.5 text-slate-500">
                          <span className={`font-sans font-semibold ${photoPhaseClass(photo.phase)}`}>
                            {photoPhaseLabel(photo.phase)}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{formatUzDate(photo.uploadedAt, db.settings.dateFormat)}</span>
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          updateProject(selectedProject.id, {
                            photos: selectedProject.photos.filter((p) => p.id !== photo.id),
                          })
                        }
                        className="p-1 text-slate-400 hover:text-red-500 shrink-0"
                        aria-label="Rasmni o‘chirish"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Notes */}
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white mb-4">
              Loyiha qaydnomalari
            </h3>
            <form
              className="flex gap-2 mb-4"
              onSubmit={(e) => {
                e.preventDefault();
                if (!newNote.trim()) return;
                updateProject(selectedProject.id, {
                  notes: [
                    {
                      id: generateId('note'),
                      text: newNote.trim(),
                      createdAt: todayISO(),
                    },
                    ...selectedProject.notes,
                  ],
                });
                setNewNote('');
                notify('Qayd saqlandi');
              }}
            >
              <input
                type="text"
                placeholder="Muhim eslatma yoki o‘zgarish yozing..."
                value={newNote}
                onChange={(e) => setNewNote(e.target.value)}
                className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
              />
              <VoiceInputButton
                onTranscript={(text) =>
                  setNewNote((prev) => (prev ? `${prev} ${text}` : text))
                }
                title="Qaydni ovoz bilan kiritish"
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shrink-0"
              >
                Saqlash
              </button>
            </form>

            {selectedProject.notes.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Qaydlar mavjud emas.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {selectedProject.notes.map((n) => (
                  <li key={n.id} className="py-3 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm text-slate-800 dark:text-slate-200 leading-relaxed">
                        {n.text}
                      </p>
                      <p className="mt-1 text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUzDate(n.createdAt, db.settings.dateFormat)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        updateProject(selectedProject.id, {
                          notes: selectedProject.notes.filter((x) => x.id !== n.id),
                        })
                      }
                      className="p-1 text-slate-400 hover:text-red-500 shrink-0"
                      aria-label="Qaydni o‘chirish"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Daily Work Reports & Material Usage / Purchases */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                <ClipboardList className="w-4 h-4 text-cyan-500" />
                Kunlik ish hisobotlari
              </h3>
              <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                {projectReports.length} ta
              </span>
            </div>

            <form
              className="space-y-2.5"
              onSubmit={(e) => {
                e.preventDefault();
                if (!reportSummary.trim()) return;
                const worker = db.workers.find((w) => w.id === reportWorkerId);
                addDailyReport({
                  projectId: selectedProject.id,
                  date: todayISO(),
                  workerId: worker?.id,
                  workerName: worker?.fullName ?? db.settings.masterName,
                  summary: reportSummary.trim(),
                  hours: Math.max(0.5, Number(reportHours) || 8),
                  blockers: reportBlockers.trim() || undefined,
                  status: 'Yangi',
                });
                setReportSummary('');
                setReportBlockers('');
              }}
            >
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select
                  value={reportWorkerId}
                  onChange={(e) => setReportWorkerId(e.target.value)}
                  className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-900 dark:text-slate-100"
                >
                  <option value="">Bosh usta ({db.settings.masterName})</option>
                  {db.workers.map((w) => (
                    <option key={w.id} value={w.id}>
                      {w.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={0.5}
                  max={24}
                  step={0.5}
                  value={reportHours}
                  onChange={(e) => setReportHours(e.target.value)}
                  placeholder="Soat"
                  aria-label="Ishlangan soat"
                  className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs font-mono tabular-nums text-slate-900 dark:text-slate-100"
                />
              </div>
              <textarea
                rows={2}
                value={reportSummary}
                onChange={(e) => setReportSummary(e.target.value)}
                placeholder="Bugun bajarilgan ishlar xulosasi..."
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={reportBlockers}
                  onChange={(e) => setReportBlockers(e.target.value)}
                  placeholder="Muammo yoki yetishmayotgan material (ixtiyoriy)"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-medium shrink-0"
                >
                  Yuborish
                </button>
              </div>
            </form>

            {projectReports.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400 py-4">
                Hali kunlik hisobot yuborilmagan.
              </p>
            ) : (
              <ul className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {projectReports.map((rep) => (
                  <li
                    key={rep.id}
                    className="p-3 rounded-lg border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221] space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-white">
                        {rep.workerName}
                      </span>
                      <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                        {formatUzDate(rep.date, db.settings.dateFormat)} · {rep.hours} soat
                      </span>
                    </div>
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {rep.summary}
                    </p>
                    {rep.blockers && (
                      <p className="text-[11px] text-amber-600 dark:text-amber-400">
                        Izoh/muammo: {rep.blockers}
                      </p>
                    )}
                    <div className="flex items-center justify-between pt-1 text-[11px]">
                      <span
                        className={
                          rep.status === 'Ko‘rib chiqildi'
                            ? 'text-emerald-600 dark:text-emerald-400 font-medium'
                            : 'text-cyan-600 dark:text-cyan-400 font-medium'
                        }
                      >
                        {rep.status}
                      </span>
                      {isAdmin && (
                        <div className="flex items-center gap-2">
                          {rep.status !== 'Ko‘rib chiqildi' && (
                            <button
                              type="button"
                              onClick={() => updateDailyReport(rep.id, { status: 'Ko‘rib chiqildi' })}
                              className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 hover:underline font-medium"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              Tasdiqlash
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => deleteDailyReport(rep.id)}
                            className="text-slate-400 hover:text-red-500"
                            aria-label="Hisobotni o‘chirish"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="p-5 sm:p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Package className="w-4 h-4 text-[#D4A843]" />
              Material sarfi va xaridlar
            </h3>

            <div className="space-y-3">
              <div>
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Ombor harakatlari ({projectMovements.length})
                </p>
                {projectMovements.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Ushbu loyihaga biriktirilgan ombor harakati yo‘q.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70 max-h-40 overflow-y-auto">
                    {projectMovements.map((mv) => {
                      const mat = db.materials.find((x) => x.id === mv.materialId);
                      return (
                        <li key={mv.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="text-slate-800 dark:text-slate-100 truncate">
                              {mat?.name ?? 'Material'}
                            </p>
                            <p className="text-[11px] font-mono text-slate-500">
                              {formatUzDate(mv.date, db.settings.dateFormat)}
                            </p>
                          </div>
                          <span
                            className={`font-mono font-medium tabular-nums shrink-0 ${
                              mv.type === 'kirim' ? 'text-cyan-600 dark:text-cyan-400' : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {mv.type === 'kirim' ? '+' : '-'}{mv.quantity} {mat?.unit ?? ''}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-[#1E2C47]/70">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                  Bozor xarid ro‘yxati ({projectShopping.length})
                </p>
                {projectShopping.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Hali ushbu loyiha uchun xarid so‘rovi qo‘shilmagan.
                  </p>
                ) : (
                  <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70 max-h-40 overflow-y-auto">
                    {projectShopping.map((item) => (
                      <li key={item.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="text-slate-800 dark:text-slate-100 truncate">
                            {item.materialName}
                          </p>
                          <p className="text-[11px] text-slate-500">
                            {item.deliveryStatus} · {item.supplierName}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums text-slate-700 dark:text-slate-200 shrink-0">
                          {item.purchasedQuantity}/{item.plannedQuantity} {item.unit}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>
        </div>

        {/* Modals inside detail view */}
        <Modal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          title={editingProject ? 'Loyihani tahrirlash' : 'Yangi loyiha'}
        >
          <ProjectForm
            formState={formState}
            setFormState={setFormState}
            customers={db.customers}
            error={formError}
            onSubmit={handleSaveProject}
            onCancel={() => setFormOpen(false)}
          />
        </Modal>

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          title="Loyihani o‘chirish"
          description={`"${deleteTarget?.title ?? ''}" loyihasini o‘chirishni tasdiqlaysizmi? Bu amalni ortga qaytarib bo‘lmaydi.`}
          confirmLabel="Ha, o‘chirish"
          onConfirm={() => {
            if (deleteTarget) deleteProject(deleteTarget.id);
          }}
        />
      </div>
    );
  }

  // List View
  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
            Loyihalar boshqaruvi
          </h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Barcha ta’mirlash va qurilish obyektlarini bir joydan kuzating.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          Yangi loyiha
        </button>
      </div>

      {/* Filters & View Mode Switch */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Loyiha, manzil yoki mijoz qidirish..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-2 focus:outline-blue-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {viewMode === 'grid' && (
            <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E2C47] overflow-x-auto">
              {(['Barchasi', ...STATUS_OPTIONS] as const).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    statusFilter === st
                      ? 'bg-white dark:bg-blue-600 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
          )}

          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-200/70 dark:bg-[#0F172A] border border-slate-200 dark:border-[#1E2C47]">
            <button
              type="button"
              onClick={() => setViewMode('grid')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'grid'
                  ? 'bg-white dark:bg-cyan-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              Ro‘yxat
            </button>
            <button
              type="button"
              onClick={() => setViewMode('kanban')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                viewMode === 'kanban'
                  ? 'bg-white dark:bg-cyan-600 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              <KanbanSquare className="w-3.5 h-3.5" />
              Kanban
            </button>
          </div>
        </div>
      </div>

      {/* Kanban Board View */}
      {viewMode === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4 items-start">
          {STATUS_OPTIONS.map((columnStatus, colIdx) => {
            const q = search.trim().toLowerCase();
            const colProjects = db.projects.filter((p) => {
              if (p.status !== columnStatus) return false;
              if (!q) return true;
              const customer = db.customers.find((c) => c.id === p.customerId);
              return (
                p.title.toLowerCase().includes(q) ||
                p.location.toLowerCase().includes(q) ||
                (customer?.fullName.toLowerCase().includes(q) ?? false)
              );
            });
            return (
              <section
                key={columnStatus}
                className="rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-100/70 dark:bg-[#0B1221]/80 p-3.5 space-y-3 min-h-[240px]"
              >
                <div className="flex items-center justify-between px-1">
                  <h3 className={`text-sm font-semibold ${statusColor(columnStatus)}`}>
                    {columnStatus}
                  </h3>
                  <span className="text-xs font-mono font-semibold tabular-nums text-slate-500 dark:text-slate-400">
                    {colProjects.length}
                  </span>
                </div>

                {colProjects.length === 0 ? (
                  <p className="text-xs text-slate-400 dark:text-slate-500 px-1 py-6 text-center">
                    Bo‘sh ustun
                  </p>
                ) : (
                  <div className="space-y-3">
                    {colProjects.map((project) => {
                      const stages = project.stages ?? [];
                      const progress =
                        stages.length > 0
                          ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
                          : project.status === 'Tugallandi'
                            ? 100
                            : 0;
                      const workerCount = new Set(stages.flatMap((s) => s.assignedWorkerIds ?? [])).size;
                      return (
                        <article
                          key={project.id}
                          className="glass-panel rounded-xl border border-slate-200/80 dark:border-[#1E2C47] p-3.5 space-y-2.5 hover:border-cyan-500/45 transition-colors"
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedProjectId(project.id)}
                            className="text-left w-full space-y-1"
                          >
                            <h4 className="text-sm font-semibold text-slate-900 dark:text-white leading-snug">
                              {project.title}
                            </h4>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                              {project.location}
                            </p>
                          </button>

                          <div className="space-y-1">
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              <span>{workerCount} usta</span>
                              <span className="text-cyan-600 dark:text-cyan-400 font-semibold">{progress}%</span>
                            </div>
                            <div className="h-1.5 rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400"
                                style={{ width: `${progress}%` }}
                              />
                            </div>
                          </div>

                          <div className="pt-2 border-t border-slate-100 dark:border-[#1E2C47]/70 flex items-center justify-between gap-2 text-[11px]">
                            <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                              {formatUzDate(project.expectedEndDate, db.settings.dateFormat)}
                            </span>
                            <div className="flex items-center gap-1">
                              {colIdx > 0 && (
                                <button
                                  type="button"
                                  title={`${STATUS_OPTIONS[colIdx - 1]} bosqichiga o‘tkazish`}
                                  onClick={() => {
                                    updateProject(project.id, { status: STATUS_OPTIONS[colIdx - 1] });
                                    notify(`"${project.title}" → ${STATUS_OPTIONS[colIdx - 1]}`);
                                  }}
                                  className="p-1 rounded border border-slate-200 dark:border-[#1E2C47] text-slate-500 hover:text-cyan-500 hover:border-cyan-500/40"
                                  aria-label="Oldingi bosqichga o‘tkazish"
                                >
                                  <ArrowLeft className="w-3 h-3" />
                                </button>
                              )}
                              {colIdx < STATUS_OPTIONS.length - 1 && (
                                <button
                                  type="button"
                                  title={`${STATUS_OPTIONS[colIdx + 1]} bosqichiga o‘tkazish`}
                                  onClick={() => {
                                    updateProject(project.id, { status: STATUS_OPTIONS[colIdx + 1] });
                                    notify(`"${project.title}" → ${STATUS_OPTIONS[colIdx + 1]}`);
                                  }}
                                  className="p-1 rounded border border-slate-200 dark:border-[#1E2C47] text-slate-500 hover:text-cyan-500 hover:border-cyan-500/40"
                                  aria-label="Keyingi bosqichga o‘tkazish"
                                >
                                  <ArrowRight className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-12 text-center">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Tanlangan filtr bo‘yicha loyiha topilmadi.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-4 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            Birinchi loyihani yaratish
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {filteredProjects.map((project) => {
            const customer = db.customers.find((c) => c.id === project.customerId);
            const cover = project.photos[0]?.url;
            const paid = db.transactions
              .filter((t) => t.projectId === project.id && t.type === 'tushum')
              .reduce((a, b) => a + b.amount, 0);
            const spent = db.transactions
              .filter((t) => t.projectId === project.id && t.type === 'xarajat')
              .reduce((a, b) => a + b.amount, 0);
            const doneTasks = project.tasks.filter((t) => t.completed).length;
            const stages = project.stages ?? [];
            const progress =
              stages.length > 0
                ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
                : project.status === 'Tugallandi'
                  ? 100
                  : 0;
            const workerCount = new Set(stages.flatMap((s) => s.assignedWorkerIds ?? [])).size;

            return (
              <article
                key={project.id}
                onClick={() => setSelectedProjectId(project.id)}
                className="group cursor-pointer rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel card-lift hover:border-cyan-500/45 overflow-hidden flex flex-col"
              >
                <div className="relative h-44 w-full overflow-hidden bg-[#0B1221]">
                  <SafeImage
                    src={cover}
                    alt={project.title}
                    fallbackLabel={project.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#060B14]/85 via-[#060B14]/25 to-transparent" />
                  <div className="absolute bottom-3 inset-x-4 flex items-center justify-between gap-2 text-xs text-white">
                    <span className="font-semibold drop-shadow-sm">{project.status}</span>
                    <span className="font-mono font-bold tabular-nums text-[#D4A843] drop-shadow-sm">
                      {progress}%
                    </span>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className={`font-medium ${statusColor(project.status)}`}>
                      {workerCount > 0 ? `${workerCount} usta biriktirilgan` : 'Brigada belgilanmagan'}
                    </span>
                    <span className="font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatUzDate(project.expectedEndDate, db.settings.dateFormat)}
                    </span>
                  </div>

                  <h3 className="mt-2 text-base font-semibold text-slate-900 dark:text-white leading-snug">
                    {project.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400 truncate">
                    {customer?.fullName ?? 'Mijoz biriktirilmagan'} · {project.location}
                  </p>

                  <div className="mt-3.5 h-1.5 rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-blue-600 via-cyan-400 to-[#D4A843] transition-all duration-300"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-slate-100 dark:border-[#1E2C47]/80 grid grid-cols-2 gap-3 text-xs mt-auto">
                    <div>
                      <span className="text-slate-500 dark:text-slate-400 block">Shartnoma</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100">
                        {formatUZS(project.contractAmount, true)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 dark:text-slate-400 block">To‘langan / Xarajat</span>
                      <span className="font-mono tabular-nums text-slate-700 dark:text-slate-300">
                        {formatUZS(paid, true)} / {formatUZS(spent, true)}
                      </span>
                    </div>
                  </div>
                  <div className="mt-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono tabular-nums flex items-center justify-between">
                    <span>Vazifalar: {doneTasks}/{project.tasks.length}</span>
                    <span>{stages.length} bosqich</span>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingProject ? 'Loyihani tahrirlash' : 'Yangi loyiha yaratish'}
      >
        <ProjectForm
          formState={formState}
          setFormState={setFormState}
          customers={db.customers}
          error={formError}
          onSubmit={handleSaveProject}
          onCancel={() => setFormOpen(false)}
        />
      </Modal>
    </div>
  );
}

interface ProjectFormProps {
  formState: {
    title: string;
    customerId: string;
    location: string;
    description: string;
    startDate: string;
    expectedEndDate: string;
    status: ProjectStatus;
    contractAmount: string;
  };
  setFormState: React.Dispatch<React.SetStateAction<ProjectFormProps['formState']>>;
  customers: { id: string; fullName: string }[];
  error: string;
  onSubmit: (e: React.FormEvent) => void;
  onCancel: () => void;
}

function ProjectForm({
  formState,
  setFormState,
  customers,
  error,
  onSubmit,
  onCancel,
}: ProjectFormProps) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {error && (
        <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
      )}
      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          Loyiha nomi *
        </label>
        <input
          type="text"
          value={formState.title}
          onChange={(e) => setFormState((s) => ({ ...s, title: e.target.value }))}
          placeholder="Masalan: Chilonzor 2 xonali kvartira ta’miri"
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
          required
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Mijoz
          </label>
          <select
            value={formState.customerId}
            onChange={(e) => setFormState((s) => ({ ...s, customerId: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="">Mijozni tanlang</option>
            {customers.map((c) => (
              <option key={c.id} value={c.id}>
                {c.fullName}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Holat
          </label>
          <select
            value={formState.status}
            onChange={(e) => setFormState((s) => ({ ...s, status: e.target.value as ProjectStatus }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
          >
            {STATUS_OPTIONS.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Obyekt manzili
          </label>
          <input
            type="text"
            value={formState.location}
            onChange={(e) => setFormState((s) => ({ ...s, location: e.target.value }))}
            placeholder="Tuman, ko‘cha, uy raqami"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Shartnoma summasi (UZS)
          </label>
          <input
            type="number"
            min="0"
            value={formState.contractAmount}
            onChange={(e) => setFormState((s) => ({ ...s, contractAmount: e.target.value }))}
            placeholder="0"
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Boshlanish sanasi
          </label>
          <input
            type="date"
            value={formState.startDate}
            onChange={(e) => setFormState((s) => ({ ...s, startDate: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
            Tugash muddati
          </label>
          <input
            type="date"
            value={formState.expectedEndDate}
            onChange={(e) => setFormState((s) => ({ ...s, expectedEndDate: e.target.value }))}
            className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono text-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div>
        <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
          Ishlar tavsifi
        </label>
        <textarea
          rows={3}
          value={formState.description}
          onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
          placeholder="Bajariladigan asosiy ishlar ro‘yxati va talablar..."
          className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm text-slate-900 dark:text-slate-100"
        />
      </div>

      <div className="pt-2 flex items-center justify-end gap-3">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70"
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
  );
}
