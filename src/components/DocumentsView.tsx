import { useMemo, useState } from 'react';
import {
  FileSpreadsheet,
  FileText,
  FolderKanban,
  Printer,
  Receipt,
  ShieldAlert,
  ClipboardList,
  Info,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUzDate, formatNumber, formatUZS, todayISO } from '../utils/format';

type DocType = 'estimate' | 'invoice' | 'summary' | 'work-report';

export function DocumentsView() {
  const { db, currentRole } = useStore();
  const [docType, setDocType] = useState<DocType>('estimate');
  const [selectedEstimateId, setSelectedEstimateId] = useState<string>(db.estimates[0]?.id ?? '');
  const [selectedProjectId, setSelectedProjectId] = useState<string>(db.projects[0]?.id ?? '');
  const [invoiceNumber, setInvoiceNumber] = useState<string>(
    `HF-${new Date().getFullYear()}-0${Math.max(1, db.estimates.length)}`
  );

  const selectedEstimate = useMemo(
    () => db.estimates.find((e) => e.id === selectedEstimateId) ?? db.estimates[0] ?? null,
    [db.estimates, selectedEstimateId]
  );

  const selectedProject = useMemo(
    () => db.projects.find((p) => p.id === selectedProjectId) ?? db.projects[0] ?? null,
    [db.projects, selectedProjectId]
  );

  const projectFinance = useMemo(() => {
    if (!selectedProject) return { income: 0, expense: 0, balance: 0, txList: [] };
    const txList = db.transactions.filter((t) => t.projectId === selectedProject.id);
    const income = txList.filter((t) => t.type === 'tushum').reduce((s, t) => s + t.amount, 0);
    const expense = txList.filter((t) => t.type === 'xarajat').reduce((s, t) => s + t.amount, 0);
    return {
      income,
      expense,
      balance: Math.max(0, selectedProject.contractAmount - income),
      txList,
    };
  }, [db.transactions, selectedProject]);

  const projectCustomer = useMemo(() => {
    if (!selectedProject) return null;
    return db.customers.find((c) => c.id === selectedProject.customerId) ?? null;
  }, [db.customers, selectedProject]);

  const workReportStats = useMemo(() => {
    const totalIncome = db.transactions.filter((t) => t.type === 'tushum').reduce((s, t) => s + t.amount, 0);
    const totalExpense = db.transactions.filter((t) => t.type === 'xarajat').reduce((s, t) => s + t.amount, 0);
    const totalHours = db.attendance.reduce((s, a) => s + (a.hours || 0), 0);
    const totalWorkerPaid = db.workerPayments.reduce((s, p) => s + (p.amount || 0), 0);
    const totalOut = db.movements.filter((m) => m.type === 'chiqim').reduce((s, m) => s + m.totalPrice, 0);
    const completedTasks = db.projects.reduce(
      (s, p) => s + p.tasks.filter((t) => t.completed).length,
      0
    );
    const totalTasks = db.projects.reduce((s, p) => s + p.tasks.length, 0);
    return {
      totalIncome,
      totalExpense,
      profit: totalIncome - totalExpense,
      totalHours,
      totalWorkerPaid,
      totalOut,
      completedTasks,
      totalTasks,
    };
  }, [db.transactions, db.attendance, db.workerPayments, db.movements, db.projects]);

  if (currentRole === 'worker') {
    return (
      <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-8 text-center space-y-3">
        <ShieldAlert className="w-8 h-8 text-amber-500 mx-auto" />
        <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
          Administrator ruxsati talab qilinadi
        </h2>
        <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
          Hujjatlar markazi moliyaviy ma’lumotlar, hisob-fakturalar va mijoz kontaktlarini o‘z ichiga olgani sababli faqat Administrator rejimida ochiq.
        </p>
      </div>
    );
  }

  const estimateMaterialsTotal = selectedEstimate
    ? selectedEstimate.materials.reduce((s, m) => s + m.quantity * m.unitPrice, 0)
    : 0;
  const estimateSubTotal = selectedEstimate
    ? estimateMaterialsTotal + selectedEstimate.laborCost + selectedEstimate.additionalExpenses
    : 0;
  const estimateTotal = selectedEstimate ? Math.max(0, estimateSubTotal - selectedEstimate.discount) : 0;
  const estimateRemaining = selectedEstimate ? Math.max(0, estimateTotal - selectedEstimate.paidAmount) : 0;

  const projectProgress = selectedProject
    ? selectedProject.stages && selectedProject.stages.length > 0
      ? Math.round(
          selectedProject.stages.reduce((s, st) => s + st.progress, 0) / selectedProject.stages.length
        )
      : selectedProject.tasks.length > 0
        ? Math.round(
            (selectedProject.tasks.filter((t) => t.completed).length / selectedProject.tasks.length) * 100
          )
        : selectedProject.status === 'Tugallandi'
          ? 100
          : 0
    : 0;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-6">
      {/* Controls (Hidden on print) */}
      <div className="no-print space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              Hujjatlar markazi
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              USTA PRO AI brendi ostida professional A4 smeta, hisob-faktura, loyiha xulosasi va ish hisobotlari.
            </p>
          </div>
          <button
            type="button"
            onClick={handlePrint}
            className="px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Chop etish / PDF saqlash
          </button>
        </div>

        <div className="rounded-lg border border-blue-500/20 bg-blue-500/5 px-4 py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
          <Info className="w-4 h-4 text-blue-500 shrink-0" />
          <span>
            PDF eksport brauzerning mahalliy “Chop etish → PDF sifatida saqlash” funksiyasi orqali bajariladi (serverga ma’lumot yuborilmaydi).
          </span>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          {(
            [
              { id: 'estimate', label: 'Smeta hujjati', desc: 'Materiallar va mehnat narxi', icon: FileSpreadsheet },
              { id: 'invoice', label: 'Hisob-faktura', desc: 'Shartnoma va to‘lov balansi', icon: Receipt },
              { id: 'summary', label: 'Loyiha xulosasi', desc: 'Bosqichlar, vazifalar, holat', icon: FolderKanban },
              { id: 'work-report', label: 'Ish hisoboti', desc: 'Jamoa, ombor va foyda', icon: ClipboardList },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = docType === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setDocType(item.id)}
                className={`text-left rounded-xl border p-4 transition-colors ${
                  active
                    ? 'border-blue-500 bg-blue-600/10 dark:bg-blue-500/15'
                    : 'border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] hover:border-blue-500/40'
                }`}
              >
                <Icon className={`w-5 h-5 mb-2 ${active ? 'text-blue-500' : 'text-slate-400'}`} />
                <div className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</div>
                <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{item.desc}</div>
              </button>
            );
          })}
        </div>

        {/* Source selectors */}
        <div className="flex flex-wrap items-center gap-4">
          {docType === 'estimate' && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Smeta:</label>
              <select
                value={selectedEstimateId}
                onChange={(e) => setSelectedEstimateId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100"
              >
                {db.estimates.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.number} — {e.projectName}
                  </option>
                ))}
              </select>
            </div>
          )}

          {(docType === 'invoice' || docType === 'summary') && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Loyiha:</label>
              <select
                value={selectedProjectId}
                onChange={(e) => setSelectedProjectId(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100"
              >
                {db.projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {docType === 'invoice' && (
            <div className="flex items-center gap-2">
              <label className="text-xs font-medium text-slate-500 dark:text-slate-400">Raqam:</label>
              <input
                type="text"
                value={invoiceNumber}
                onChange={(e) => setInvoiceNumber(e.target.value)}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm font-mono text-slate-900 dark:text-slate-100 w-40"
              />
            </div>
          )}
        </div>
      </div>

      {/* Printable A4 White-Paper Sheet */}
      <div className="print-sheet mx-auto max-w-[820px] rounded-xl border border-slate-200 bg-white text-slate-900 p-6 sm:p-10 shadow-sm space-y-6">
        {/* Document Branded Header */}
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b-2 border-[#0B1221] pb-5">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-[#0B1221] flex items-center justify-center text-[#D4A843] font-bold text-sm">
                UP
              </div>
              <div>
                <div className="text-xl font-bold tracking-tight text-[#0B1221]">
                  USTA PRO <span className="text-[#C59326]">AI</span>
                </div>
                <div className="text-xs text-slate-500">{db.settings.companyName}</div>
              </div>
            </div>
            <div className="text-xs text-slate-600 mt-3 space-y-0.5">
              <div>{db.settings.companyAddress}</div>
              <div>Tel: {db.settings.companyPhone}</div>
              {db.settings.companyTin && <div>STIR: {db.settings.companyTin}</div>}
            </div>
          </div>
          <div className="sm:text-right">
            <div className="text-xs uppercase tracking-wider font-semibold text-slate-500">
              {docType === 'estimate'
                ? 'SMETA HUJJATI'
                : docType === 'invoice'
                  ? 'HISOB-FAKTURA'
                  : docType === 'summary'
                    ? 'LOYIHA XULOSASI'
                    : 'ISH HISOBOTI'}
            </div>
            <div className="text-lg font-bold font-mono text-[#0B1221] mt-1">
              {docType === 'estimate'
                ? selectedEstimate?.number || 'SM-001'
                : docType === 'invoice'
                  ? invoiceNumber
                  : docType === 'summary'
                    ? `LX-${todayISO().slice(0, 4)}`
                    : `IH-${todayISO().slice(0, 7)}`}
            </div>
            <div className="text-xs text-slate-500 mt-1">
              Sana: {formatUzDate(docType === 'estimate' && selectedEstimate ? selectedEstimate.date : todayISO(), db.settings.dateFormat)}
            </div>
          </div>
        </div>

        {/* Body: Estimate */}
        {docType === 'estimate' &&
          (selectedEstimate ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">Buyurtmachi</div>
                  <div className="font-semibold">{selectedEstimate.customerName}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Loyiha</div>
                  <div className="font-semibold">{selectedEstimate.projectName}</div>
                </div>
              </div>

              {selectedEstimate.workDescription && (
                <div className="text-sm text-slate-700 bg-slate-50 p-3.5 rounded-lg border border-slate-200">
                  <div className="text-xs font-medium text-slate-500 mb-1">Ishlar tavsifi</div>
                  {selectedEstimate.workDescription}
                </div>
              )}

              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                    <th className="py-2 text-left">Material / Pozitsiya</th>
                    <th className="py-2 text-right">Miqdor</th>
                    <th className="py-2 text-right">Birlik narx</th>
                    <th className="py-2 text-right">Jami</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {selectedEstimate.materials.map((m) => (
                    <tr key={m.id}>
                      <td className="py-2.5">{m.name}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums">
                        {formatNumber(m.quantity, 1)} {m.unit}
                      </td>
                      <td className="py-2.5 text-right font-mono tabular-nums">{formatUZS(m.unitPrice)}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-medium">
                        {formatUZS(m.quantity * m.unitPrice)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Materiallar:</span>
                  <span className="font-mono tabular-nums">{formatUZS(estimateMaterialsTotal)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Usta haqi:</span>
                  <span className="font-mono tabular-nums">{formatUZS(selectedEstimate.laborCost)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Qo‘shimcha xarajat:</span>
                  <span className="font-mono tabular-nums">{formatUZS(selectedEstimate.additionalExpenses)}</span>
                </div>
                {selectedEstimate.discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Chegirma:</span>
                    <span className="font-mono tabular-nums">-{formatUZS(selectedEstimate.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between font-bold text-base border-t border-slate-300 pt-2">
                  <span>Jami summa:</span>
                  <span className="font-mono tabular-nums">{formatUZS(estimateTotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>To‘langan:</span>
                  <span className="font-mono tabular-nums">{formatUZS(selectedEstimate.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-semibold text-amber-700">
                  <span>Qoldiq to‘lov:</span>
                  <span className="font-mono tabular-nums">{formatUZS(estimateRemaining)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">
              <FileText className="w-8 h-8 mx-auto mb-2 text-slate-400" />
              Hali saqlangan smeta mavjud emas.
            </div>
          ))}

        {/* Body: Invoice */}
        {docType === 'invoice' &&
          (selectedProject ? (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                <div>
                  <div className="text-xs text-slate-500">To‘lovchi (Mijoz)</div>
                  <div className="font-semibold">{projectCustomer?.fullName ?? 'Noma’lum'}</div>
                  <div className="text-xs text-slate-600">{projectCustomer?.phone}</div>
                  <div className="text-xs text-slate-600">{projectCustomer?.address}</div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Obyekt</div>
                  <div className="font-semibold">{selectedProject.title}</div>
                  <div className="text-xs text-slate-600">{selectedProject.location}</div>
                  <div className="text-xs text-slate-600">Holat: {selectedProject.status}</div>
                </div>
              </div>

              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-xs uppercase text-slate-500">
                    <th className="py-2 text-left">Xizmat / To‘lov tavsifi</th>
                    <th className="py-2 text-left">Sana</th>
                    <th className="py-2 text-right">Summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  <tr>
                    <td className="py-2.5 font-medium">Shartnoma bo‘yicha umumiy qiymat</td>
                    <td className="py-2.5 font-mono text-xs">{formatUzDate(selectedProject.startDate, db.settings.dateFormat)}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums font-medium">
                      {formatUZS(selectedProject.contractAmount)}
                    </td>
                  </tr>
                  {projectFinance.txList
                    .filter((t) => t.type === 'tushum')
                    .map((t) => (
                      <tr key={t.id} className="text-emerald-800">
                        <td className="py-2.5">To‘lov ({t.category}): {t.description}</td>
                        <td className="py-2.5 font-mono text-xs">{formatUzDate(t.date, db.settings.dateFormat)}</td>
                        <td className="py-2.5 text-right font-mono tabular-nums">-{formatUZS(t.amount)}</td>
                      </tr>
                    ))}
                </tbody>
              </table>

              <div className="ml-auto max-w-xs space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <span className="text-slate-600">Shartnoma summasi:</span>
                  <span className="font-mono tabular-nums">{formatUZS(selectedProject.contractAmount)}</span>
                </div>
                <div className="flex justify-between text-emerald-700">
                  <span>Qabul qilingan to‘lovlar:</span>
                  <span className="font-mono tabular-nums">{formatUZS(projectFinance.income)}</span>
                </div>
                <div className="flex justify-between font-bold text-base border-t border-slate-300 pt-2">
                  <span>To‘lanishi kerak:</span>
                  <span className="font-mono tabular-nums">{formatUZS(projectFinance.balance)}</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">Loyiha topilmadi.</div>
          ))}

        {/* Body: Project Summary */}
        {docType === 'summary' &&
          (selectedProject ? (
            <div className="space-y-6">
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-sm">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Bajarilish</div>
                  <div className="text-xl font-bold font-mono tabular-nums">{projectProgress}%</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Shartnoma</div>
                  <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(selectedProject.contractAmount)}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Xarajatlar</div>
                  <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(projectFinance.expense)}</div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-xs text-slate-500">Sof natija</div>
                  <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(projectFinance.income - projectFinance.expense)}</div>
                </div>
              </div>

              <div>
                <h4 className="text-xs uppercase font-semibold text-slate-500 mb-2">Loyiha tavsifi</h4>
                <p className="text-sm text-slate-700">{selectedProject.description || 'Tavsif kiritilmagan.'}</p>
              </div>

              {selectedProject.stages && selectedProject.stages.length > 0 && (
                <div>
                  <h4 className="text-xs uppercase font-semibold text-slate-500 mb-2">Bosqichlar va muddatlar</h4>
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-slate-300 text-xs text-slate-500">
                        <th className="py-1.5 text-left">Bosqich</th>
                        <th className="py-1.5 text-left">Muddat</th>
                        <th className="py-1.5 text-left">Holat</th>
                        <th className="py-1.5 text-right">Jarayon</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {selectedProject.stages.map((st) => (
                        <tr key={st.id}>
                          <td className="py-2 font-medium">{st.title}</td>
                          <td className="py-2 font-mono text-xs text-slate-600">
                            {formatUzDate(st.startDate, db.settings.dateFormat)} — {formatUzDate(st.endDate, db.settings.dateFormat)}
                          </td>
                          <td className="py-2 text-xs">{st.status}</td>
                          <td className="py-2 text-right font-mono tabular-nums">{st.progress}%</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              <div>
                <h4 className="text-xs uppercase font-semibold text-slate-500 mb-2">Vazifalar ro‘yxati</h4>
                <ul className="space-y-1.5 text-sm">
                  {selectedProject.tasks.map((t) => (
                    <li key={t.id} className="flex items-center justify-between border-b border-slate-100 pb-1">
                      <span className={t.completed ? 'line-through text-slate-400' : ''}>
                        {t.completed ? '✓' : '○'} {t.title}
                      </span>
                      <span className="text-xs font-mono text-slate-500">{formatUzDate(t.dueDate, db.settings.dateFormat)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-slate-500">Loyiha topilmadi.</div>
          ))}

        {/* Body: Work Report */}
        {docType === 'work-report' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Umumiy tushum</div>
                <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(workReportStats.totalIncome)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Umumiy xarajat</div>
                <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(workReportStats.totalExpense)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Taxminiy foyda</div>
                <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatUZS(workReportStats.profit)}</div>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Ishlangan soat</div>
                <div className="text-sm font-bold font-mono tabular-nums mt-1">{formatNumber(workReportStats.totalHours, 0)} soat</div>
              </div>
            </div>

            <div>
              <h4 className="text-xs uppercase font-semibold text-slate-500 mb-2">Jamoa samaradorligi</h4>
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-300 text-xs text-slate-500">
                    <th className="py-1.5 text-left">Ishchi</th>
                    <th className="py-1.5 text-left">Mutaxassislik</th>
                    <th className="py-1.5 text-right">Ishlangan soat</th>
                    <th className="py-1.5 text-right">To‘langan summa</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {db.workers.map((w) => {
                    const hrs = db.attendance.filter((a) => a.workerId === w.id).reduce((s, a) => s + a.hours, 0);
                    const paid = db.workerPayments.filter((p) => p.workerId === w.id).reduce((s, p) => s + p.amount, 0);
                    return (
                      <tr key={w.id}>
                        <td className="py-2 font-medium">{w.fullName}</td>
                        <td className="py-2 text-slate-600">{w.specialty}</td>
                        <td className="py-2 text-right font-mono tabular-nums">{formatNumber(hrs, 0)} s</td>
                        <td className="py-2 text-right font-mono tabular-nums">{formatUZS(paid)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm pt-2">
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Bajarilgan vazifalar</div>
                <div className="font-semibold font-mono tabular-nums mt-0.5">
                  {workReportStats.completedTasks} / {workReportStats.totalTasks} ta
                </div>
              </div>
              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200">
                <div className="text-xs text-slate-500">Ombordan ishlatilgan materiallar qiymati</div>
                <div className="font-semibold font-mono tabular-nums mt-0.5">{formatUZS(workReportStats.totalOut)}</div>
              </div>
            </div>
          </div>
        )}

        {/* Signatures Footer */}
        <div className="pt-8 mt-8 border-t border-slate-200 grid grid-cols-2 gap-8 text-xs text-slate-600">
          <div>
            <div className="font-medium text-slate-800">Ijrochi:</div>
            <div className="mt-6 border-b border-slate-400 pb-1">{db.settings.masterName}</div>
            <div className="text-[11px] text-slate-400 mt-1">Imzo / F.I.Sh.</div>
          </div>
          <div>
            <div className="font-medium text-slate-800">Buyurtmachi:</div>
            <div className="mt-6 border-b border-slate-400 pb-1">
              {docType === 'estimate'
                ? selectedEstimate?.customerName ?? ''
                : projectCustomer?.fullName ?? ''}
            </div>
            <div className="text-[11px] text-slate-400 mt-1">Imzo / F.I.Sh.</div>
          </div>
        </div>
      </div>
    </div>
  );
}
