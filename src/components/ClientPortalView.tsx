import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileText,
  Image as ImageIcon,
  MapPin,
  Phone,
  Send,
  ShoppingBag,
  Wallet,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ProjectPhotoPhase } from '../types';
import { formatNumber, formatUZS, formatUzDate, generateId, todayISO } from '../utils/format';
import { calculateSmartHouseReport } from '../utils/smartEstimatorEngine';
import { UI_COPY, getLang } from '../utils/i18n';
import { SafeImage } from './ui/SafeImage';
import { BrandLogo } from './ui/BrandLogo';
import { Modal } from './ui/Modal';

export function ClientPortalView() {
  const { db, updateProject, notify } = useStore();
  const lang = getLang(db.settings.language);
  const t = UI_COPY[lang];
  const [selectedId, setSelectedId] = useState<string>(db.projects[0]?.id ?? '');
  const [photoFilter, setPhotoFilter] = useState<'all' | ProjectPhotoPhase>('all');
  const [clientMessage, setClientMessage] = useState('');
  const [previewPhoto, setPreviewPhoto] = useState<{
    url: string;
    caption: string;
    phase?: ProjectPhotoPhase;
    uploadedAt: string;
  } | null>(null);

  const project = useMemo(
    () => db.projects.find((p) => p.id === selectedId) ?? db.projects[0] ?? null,
    [db.projects, selectedId]
  );

  const customer = useMemo(
    () => (project ? db.customers.find((c) => c.id === project.customerId) ?? null : null),
    [db.customers, project]
  );

  const stats = useMemo(() => {
    if (!project) {
      return {
        progress: 0,
        paid: 0,
        remaining: 0,
        payments: [] as typeof db.transactions,
        approvedItems: [] as typeof db.shoppingList,
        approvedEstimates: [] as Array<{
          id: string;
          number: string;
          title: string;
          date: string;
          total: number;
          sourceLabel: string;
        }>,
      };
    }
    const stages = project.stages ?? [];
    const progress =
      stages.length > 0
        ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
        : project.status === 'Tugallandi'
          ? 100
          : 0;
    const payments = db.transactions
      .filter((tx) => tx.projectId === project.id && tx.type === 'tushum')
      .sort((a, b) => b.date.localeCompare(a.date));
    const paid = payments.reduce((s, tx) => s + tx.amount, 0);
    const remaining = Math.max(0, project.contractAmount - paid);
    const approvedItems = db.shoppingList.filter(
      (i) => i.projectId === project.id && i.approvedForClient
    );

    const classicApproved = db.estimates
      .filter((e) => e.projectId === project.id && e.approvedForClient)
      .map((e) => {
        const matTotal = e.materials.reduce((m, r) => m + r.quantity * r.unitPrice, 0);
        return {
          id: e.id,
          number: e.number,
          title: e.projectName || project.title,
          date: e.date,
          total: e.laborCost + matTotal + e.additionalExpenses - e.discount,
          sourceLabel: 'Rasmiy smeta',
        };
      });

    const smartApproved = db.smartEstimates
      .filter((se) => se.linkedProjectId === project.id && se.approvedForClient)
      .map((se) => {
        let total = 0;
        try {
          total = calculateSmartHouseReport(se, db.catalogProducts).summary.grandTotal;
        } catch {
          total = 0;
        }
        return {
          id: se.id,
          number: se.estimateNumber || 'SM-PRO',
          title: se.property.projectName || project.title,
          date: se.updatedAt,
          total,
          sourceLabel: 'Uy Smetasi PRO',
        };
      });

    return {
      progress,
      paid,
      remaining,
      payments,
      approvedItems,
      approvedEstimates: [...classicApproved, ...smartApproved],
    };
  }, [project, db.transactions, db.shoppingList, db.estimates, db.smartEstimates, db.catalogProducts]);

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!project || !clientMessage.trim()) return;
    const note = {
      id: generateId('note'),
      text: `${t.clientTag} ${clientMessage.trim()}`,
      createdAt: todayISO(),
    };
    updateProject(project.id, { notes: [note, ...project.notes] });
    setClientMessage('');
    notify(t.messageSentToast, 'success');
  };

  if (!project) {
    return (
      <div className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-12 text-center space-y-4">
        <BrandLogo size="lg" showText={false} className="justify-center" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Hozircha biriktirilgan loyiha yo‘q
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">
          Loyiha yaratilgach, bu portalda ta’mir bosqichlari, fotohisobotlar, tasdiqlangan materiallar va to‘lovlar holati aks etadi.
        </p>
      </div>
    );
  }

  const coverUrl = project.photos[0]?.url;
  const stages = project.stages ?? [];
  const filteredPhotos = project.photos.filter(
    (ph) => photoFilter === 'all' || (ph.phase ?? 'jarayonda') === photoFilter
  );
  const phaseLabel = (phase?: ProjectPhotoPhase) =>
    phase === 'oldin' ? 'Oldin' : phase === 'keyin' ? 'Keyin' : 'Jarayonda';

  return (
    <div className="space-y-6">
      {/* Portal Top Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#B88B28] dark:text-[#D4A843]">
            Mijoz kuzatuv portali
          </p>
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900 dark:text-white text-balance">
            Obyekt jarayonini shaffof kuzating
          </h2>
        </div>

        {db.projects.length > 1 && (
          <select
            value={project.id}
            onChange={(e) => setSelectedId(e.target.value)}
            aria-label="Loyihani tanlash"
            className="px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0D1526] text-sm text-slate-900 dark:text-slate-100 max-w-xs"
          >
            {db.projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Hero Showcase Card */}
      <section className="relative rounded-2xl border border-slate-200 dark:border-[#1E2C47] overflow-hidden bg-[#0B1221] min-h-[260px] flex flex-col justify-end">
        <div className="absolute inset-0">
          <SafeImage
            src={coverUrl}
            alt={project.title}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060B14]/95 via-[#060B14]/65 to-[#060B14]/30" />
        </div>

        <div className="relative p-6 sm:p-8 flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-200/90">
              <span className="font-semibold text-cyan-300">{project.status}</span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#D4A843]" />
                {project.location}
              </span>
              <span aria-hidden="true">·</span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                <Calendar className="w-3.5 h-3.5 text-cyan-300" />
                Muddat: {formatUzDate(project.expectedEndDate, db.settings.dateFormat)}
              </span>
            </div>
            <h3 className="text-2xl sm:text-3xl font-semibold tracking-tight text-white text-balance">
              {project.title}
            </h3>
            <p className="text-sm text-slate-200/85 leading-relaxed">
              {project.description}
            </p>
          </div>

          <div className="glass-surface rounded-xl border border-white/15 bg-slate-950/60 p-4 min-w-[200px] shrink-0 text-white">
            <p className="text-xs text-slate-300">Umumiy bajarilish</p>
            <div className="mt-1 flex items-baseline justify-between gap-3">
              <span className="text-3xl font-bold font-mono tabular-nums text-[#D4A843]">
                {stats.progress}%
              </span>
              <span className="text-xs text-slate-300 font-mono tabular-nums">
                {stages.filter((s) => s.status === 'Tugallandi').length}/{stages.length} bosqich
              </span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-white/15 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-blue-500 via-cyan-400 to-[#D4A843] transition-all duration-500"
                style={{ width: `${stats.progress}%` }}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Financial & Master Contact Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="glass-panel card-lift rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
            <Wallet className="w-3.5 h-3.5 text-cyan-500" />
            Shartnoma qiymati
          </p>
          <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-slate-900 dark:text-white">
            {formatUZS(project.contractAmount)}
          </p>
        </div>

        <div className="glass-panel card-lift rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">To‘langan summa</p>
          <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatUZS(stats.paid)}
          </p>
        </div>

        <div className="glass-panel card-lift rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Qolgan to‘lov</p>
          <p className="mt-2 text-xl font-semibold font-mono tabular-nums text-[#B88B28] dark:text-[#D4A843]">
            {formatUZS(stats.remaining)}
          </p>
        </div>

        <div className="glass-panel card-lift rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Mas’ul bosh usta</p>
          <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white truncate">
            {db.settings.masterName}
          </p>
          <p className="mt-0.5 text-xs font-mono tabular-nums text-cyan-600 dark:text-cyan-400 flex items-center gap-1">
            <Phone className="w-3 h-3" />
            {db.settings.masterPhone}
          </p>
        </div>
      </div>

      {/* Main Split: Timeline + Notes & Approved Materials */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Stage Timeline */}
        <section className="xl:col-span-2 glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-6 space-y-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Ta’mirlash bosqichlari jadvali
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {customer ? `Buyurtmachi: ${customer.fullName}` : 'Loyiha jadvali'}
              </p>
            </div>
          </div>

          {stages.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-6">
              Hali bosqichlar kiritilmagan.
            </p>
          ) : (
            <ol className="space-y-4">
              {stages.map((stage, idx) => {
                const done = stage.status === 'Tugallandi';
                const inProg = stage.status === 'Jarayonda';
                return (
                  <li
                    key={stage.id}
                    className="rounded-xl border border-slate-200/80 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0A1120]/70 p-4 space-y-2.5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs font-mono font-semibold shrink-0 ${
                            done
                              ? 'bg-emerald-500/15 text-emerald-500 border border-emerald-500/35'
                              : inProg
                                ? 'bg-cyan-500/15 text-cyan-400 border border-cyan-500/35'
                                : 'bg-slate-200 dark:bg-slate-800 text-slate-500'
                          }`}
                        >
                          {done ? <CheckCircle2 className="w-4 h-4" /> : idx + 1}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                            {stage.title}
                          </p>
                          <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                            {formatUzDate(stage.startDate, db.settings.dateFormat)} — {formatUzDate(stage.endDate, db.settings.dateFormat)}
                          </p>
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <span
                          className={`text-xs font-medium ${
                            done
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : inProg
                                ? 'text-cyan-600 dark:text-cyan-400'
                                : 'text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          {stage.status}
                        </span>
                        <span className="block text-sm font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                          {stage.progress}%
                        </span>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-slate-200 dark:bg-[#1A263F] overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all duration-500 ${
                          done
                            ? 'bg-emerald-500'
                            : 'bg-gradient-to-r from-blue-600 to-cyan-400'
                        }`}
                        style={{ width: `${stage.progress}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>

        {/* Master Notes + Approved Procurement */}
        <div className="space-y-6">
          <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-[#D4A843]" />
              Usta izohlari va yangiliklar
            </h3>
            {project.notes.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Hali izohlar kiritilmagan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
                {project.notes.slice(0, 5).map((note) => (
                  <li key={note.id} className="py-2.5 space-y-1">
                    <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">
                      {note.text}
                    </p>
                    <p className="text-[11px] font-mono tabular-nums text-slate-400 flex items-center gap-1">
                      <Clock className="w-3 h-3" />
                      {formatUzDate(note.createdAt, db.settings.dateFormat)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <ShoppingBag className="w-4 h-4 text-cyan-500" />
              Tasdiqlangan materiallar ({stats.approvedItems.length})
            </h3>
            {stats.approvedItems.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Hozircha mijoz ko‘rinishiga tasdiqlangan material xaridlari yo‘q.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
                {stats.approvedItems.map((item) => (
                  <li key={item.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {item.materialName}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatNumber(item.purchasedQuantity || item.plannedQuantity, 1)} {item.unit} · {item.deliveryStatus}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-slate-900 dark:text-white shrink-0">
                      {formatUZS(
                        (item.purchasedQuantity || item.plannedQuantity) *
                          (item.purchasePrice || item.plannedUnitPrice)
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-5 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-500" />
              Tasdiqlangan smetalar ({stats.approvedEstimates.length})
            </h3>
            {stats.approvedEstimates.length === 0 ? (
              <p className="text-xs text-slate-500 dark:text-slate-400 py-2">
                Ushbu loyiha uchun mijozga tasdiqlangan smeta hali belgilanmagan.
              </p>
            ) : (
              <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
                {stats.approvedEstimates.map((est) => (
                  <li key={est.id} className="py-2.5 flex items-start justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {est.number} · {est.sourceLabel}
                      </p>
                      <p className="text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                        {formatUzDate(est.date, db.settings.dateFormat)}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-[#B88B28] dark:text-[#D4A843] shrink-0">
                      {formatUZS(est.total)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      {/* Payment History & Client Message Composer */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Wallet className="w-4 h-4 text-emerald-500" />
              {t.paymentHistory} ({stats.payments.length})
            </h3>
            <span className="text-xs font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
              {formatUZS(stats.paid)}
            </span>
          </div>
          {stats.payments.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400 py-3">
              {t.noPaymentsYet}
            </p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-[#1E2C47]/80">
              {stats.payments.map((pay) => (
                <li key={pay.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium text-slate-900 dark:text-slate-100 truncate">
                      {pay.description || pay.category}
                    </p>
                    <p className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {formatUzDate(pay.date, db.settings.dateFormat)}
                    </p>
                  </div>
                  <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400 shrink-0">
                    +{formatUZS(pay.amount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-6 space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Send className="w-4 h-4 text-cyan-500" />
            {t.sendMessageTitle}
          </h3>
          <form onSubmit={handleSendMessage} className="space-y-3">
            <textarea
              rows={3}
              value={clientMessage}
              onChange={(e) => setClientMessage(e.target.value)}
              placeholder={t.sendMessagePlaceholder}
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#091121] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40 resize-none"
            />
            <button
              type="submit"
              disabled={!clientMessage.trim()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-600 hover:from-blue-700 hover:to-cyan-700 disabled:opacity-50 text-white text-sm font-medium transition-all"
            >
              <Send className="w-4 h-4" />
              {t.sendMessageBtn}
            </button>
          </form>
        </section>
      </div>

      {/* Photo Gallery: Before / During / After */}
      <section className="glass-panel rounded-2xl border border-slate-200 dark:border-[#1E2C47] p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-cyan-500" />
            Fotohisobot ({project.photos.length})
          </h3>
          {project.photos.length > 0 && (
            <div className="flex items-center gap-1.5 overflow-x-auto">
              {(['all', 'oldin', 'jarayonda', 'keyin'] as const).map((ph) => {
                const count =
                  ph === 'all'
                    ? project.photos.length
                    : project.photos.filter((p) => (p.phase ?? 'jarayonda') === ph).length;
                return (
                  <button
                    key={ph}
                    type="button"
                    onClick={() => setPhotoFilter(ph)}
                    className={`px-3 py-1 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      photoFilter === ph
                        ? 'border-cyan-500 bg-cyan-500/12 text-cyan-700 dark:text-cyan-300'
                        : 'border-slate-200 dark:border-[#1E2C47] text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {ph === 'all' ? 'Barchasi' : phaseLabel(ph)} ({count})
                  </button>
                );
              })}
            </div>
          )}
        </div>
        {filteredPhotos.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {project.photos.length === 0
              ? 'Hali obyekt fotosuratlari yuklanmagan.'
              : 'Tanlangan bosqich bo‘yicha rasm topilmadi.'}
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPhotos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => setPreviewPhoto(photo)}
                className="group text-left rounded-xl overflow-hidden border border-slate-200 dark:border-[#1E2C47] bg-slate-100 dark:bg-[#0B1221] card-lift"
              >
                <div className="h-44 overflow-hidden">
                  <SafeImage
                    src={photo.url}
                    alt={photo.caption}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
                <div className="p-3">
                  <p className="text-xs font-medium text-slate-800 dark:text-slate-100 truncate">
                    {photo.caption}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5 flex items-center gap-1.5">
                    <span className="font-sans font-semibold text-cyan-600 dark:text-cyan-400">
                      {phaseLabel(photo.phase)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatUzDate(photo.uploadedAt, db.settings.dateFormat)}</span>
                  </p>
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      <Modal
        open={Boolean(previewPhoto)}
        onClose={() => setPreviewPhoto(null)}
        title={previewPhoto?.caption || 'Obyekt surati'}
        maxWidthClass="max-w-3xl"
      >
        {previewPhoto && (
          <div className="space-y-2">
            <SafeImage
              src={previewPhoto.url}
              alt={previewPhoto.caption}
              className="w-full max-h-[70vh] object-contain rounded-xl border border-slate-200 dark:border-[#1E2C47]"
            />
            <p className="text-xs font-mono text-slate-500 dark:text-slate-400">
              Yuklangan sana: {formatUzDate(previewPhoto.uploadedAt, db.settings.dateFormat)}
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
