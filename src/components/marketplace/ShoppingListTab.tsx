import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  FileText,
  Paperclip,
  Plus,
  ShoppingCart,
  Trash2,
  Upload,
} from 'lucide-react';
import type {
  DeliveryStatus,
  Project,
  ShoppingListItem,
  UserRole,
} from '../../types';
import { formatNumber, formatUZS, formatUzDate, todayISO } from '../../utils/format';
import { Modal } from '../ui/Modal';
import { ConfirmDialog } from '../ui/ConfirmDialog';

const DELIVERY_STATUSES: DeliveryStatus[] = [
  'Kutilmoqda',
  'Buyurtma berildi',
  'Yo‘lda',
  'Yetkazildi',
];

const MAX_RECEIPT_BYTES = 1.5 * 1024 * 1024; // 1.5 MB safe limit for local storage
const ALLOWED_RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'application/pdf',
]);

function isSafeReceiptDataUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:image/jpeg;base64,') ||
    url.startsWith('data:image/png;base64,') ||
    url.startsWith('data:image/webp;base64,') ||
    url.startsWith('data:application/pdf;base64,')
  );
}

function statusColor(status: DeliveryStatus): string {
  switch (status) {
    case 'Yetkazildi':
      return 'text-emerald-600 dark:text-emerald-400';
    case 'Yo‘lda':
      return 'text-cyan-600 dark:text-cyan-400';
    case 'Buyurtma berildi':
      return 'text-blue-600 dark:text-blue-400';
    default:
      return 'text-amber-600 dark:text-amber-400';
  }
}

interface ShoppingListTabProps {
  items: ShoppingListItem[];
  projects: Project[];
  currentRole: UserRole;
  dateFormat: 'DD.MM.YYYY' | 'YYYY-MM-DD' | 'DD MMM YYYY';
  onAdd: (item: Omit<ShoppingListItem, 'id'>) => void;
  onUpdate: (id: string, patch: Partial<ShoppingListItem>) => void;
  onDelete: (id: string) => void;
  onNotify: (msg: string, tone?: 'success' | 'info' | 'warning' | 'error') => void;
}

export function ShoppingListTab({
  items,
  projects,
  currentRole,
  dateFormat,
  onAdd,
  onUpdate,
  onDelete,
  onNotify,
}: ShoppingListTabProps) {
  const isAdmin = currentRole === 'admin';
  const [projectFilter, setProjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [clientPreviewOnly, setClientPreviewOnly] = useState<boolean>(false);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<ShoppingListItem | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<ShoppingListItem | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ShoppingListItem | null>(null);

  // Form state
  const [formProjectId, setFormProjectId] = useState<string>(projects[0]?.id ?? '');
  const [formName, setFormName] = useState('');
  const [formUnit, setFormUnit] = useState('qop');
  const [formPlannedQty, setFormPlannedQty] = useState<number>(1);
  const [formPurchasedQty, setFormPurchasedQty] = useState<number>(0);
  const [formSupplier, setFormSupplier] = useState('');
  const [formPlannedPrice, setFormPlannedPrice] = useState<number>(0);
  const [formPurchasePrice, setFormPurchasePrice] = useState<number>(0);
  const [formStatus, setFormStatus] = useState<DeliveryStatus>('Kutilmoqda');
  const [formDate, setFormDate] = useState(todayISO());
  const [formApprovedForClient, setFormApprovedForClient] = useState(false);
  const [formNote, setFormNote] = useState('');
  const [formReceiptName, setFormReceiptName] = useState<string | undefined>(undefined);
  const [formReceiptDataUrl, setFormReceiptDataUrl] = useState<string | undefined>(undefined);

  const openNewForm = () => {
    setEditingItem(null);
    setFormProjectId(projectFilter !== 'all' && projectFilter !== 'general' ? projectFilter : (projects[0]?.id ?? ''));
    setFormName('');
    setFormUnit('qop');
    setFormPlannedQty(1);
    setFormPurchasedQty(0);
    setFormSupplier('');
    setFormPlannedPrice(0);
    setFormPurchasePrice(0);
    setFormStatus('Kutilmoqda');
    setFormDate(todayISO());
    setFormApprovedForClient(false);
    setFormNote('');
    setFormReceiptName(undefined);
    setFormReceiptDataUrl(undefined);
    setAddModalOpen(true);
  };

  const openEditForm = (item: ShoppingListItem) => {
    setEditingItem(item);
    setFormProjectId(item.projectId);
    setFormName(item.materialName);
    setFormUnit(item.unit);
    setFormPlannedQty(item.plannedQuantity);
    setFormPurchasedQty(item.purchasedQuantity);
    setFormSupplier(item.supplierName);
    setFormPlannedPrice(item.plannedUnitPrice);
    setFormPurchasePrice(item.purchasePrice);
    setFormStatus(item.deliveryStatus);
    setFormDate(item.purchaseDate);
    setFormApprovedForClient(item.approvedForClient);
    setFormNote(item.note ?? '');
    setFormReceiptName(item.receiptName);
    setFormReceiptDataUrl(item.receiptDataUrl);
    setAddModalOpen(true);
  };

  const handleReceiptUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!ALLOWED_RECEIPT_MIMES.has(file.type.toLowerCase())) {
      onNotify('Faqat JPEG, PNG, WebP yoki PDF chek qabul qilinadi.', 'error');
      return;
    }
    if (file.size > MAX_RECEIPT_BYTES) {
      onNotify('Chek fayli 1.5 MB dan oshmasligi kerak.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (isSafeReceiptDataUrl(result)) {
        setFormReceiptName(file.name);
        setFormReceiptDataUrl(result);
        onNotify('Chek biriktirildi', 'info');
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      onNotify('Material nomini kiriting', 'warning');
      return;
    }
    const payload: Omit<ShoppingListItem, 'id'> = {
      projectId: formProjectId,
      productId: editingItem?.productId,
      materialName: formName.trim(),
      unit: formUnit.trim() || 'dona',
      plannedQuantity: Math.max(0, Number(formPlannedQty) || 0),
      purchasedQuantity: Math.max(0, Number(formPurchasedQty) || 0),
      supplierName: formSupplier.trim(),
      plannedUnitPrice: Math.max(0, Number(formPlannedPrice) || 0),
      purchasePrice: Math.max(0, Number(formPurchasePrice) || 0),
      deliveryStatus: formStatus,
      purchaseDate: formDate || todayISO(),
      receiptName: formReceiptName,
      receiptDataUrl: formReceiptDataUrl,
      requestedByRole: editingItem ? editingItem.requestedByRole : currentRole,
      approvedForClient: isAdmin ? formApprovedForClient : (editingItem?.approvedForClient ?? false),
      note: formNote.trim() || undefined,
    };

    if (editingItem) {
      onUpdate(editingItem.id, payload);
    } else {
      onAdd(payload);
    }
    setAddModalOpen(false);
  };

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (projectFilter === 'general' && item.projectId !== '') return false;
      if (projectFilter !== 'all' && projectFilter !== 'general' && item.projectId !== projectFilter) return false;
      if (statusFilter !== 'all' && item.deliveryStatus !== statusFilter) return false;
      if (clientPreviewOnly && !item.approvedForClient) return false;
      return true;
    });
  }, [items, projectFilter, statusFilter, clientPreviewOnly]);

  const kpis = useMemo(() => {
    const plannedTotal = filtered.reduce((s, i) => s + i.plannedQuantity * i.plannedUnitPrice, 0);
    const actualTotal = filtered.reduce(
      (s, i) => s + i.purchasedQuantity * (i.purchasePrice || i.plannedUnitPrice),
      0
    );
    const variance = actualTotal - plannedTotal;
    const deliveredCount = filtered.filter((i) => i.deliveryStatus === 'Yetkazildi').length;
    const workerRequests = filtered.filter((i) => i.requestedByRole === 'worker' && i.deliveryStatus === 'Kutilmoqda').length;
    return { plannedTotal, actualTotal, variance, deliveredCount, workerRequests };
  }, [filtered]);

  const projectMap = useMemo(() => {
    return new Map(projects.map((p) => [p.id, p.title]));
  }, [projects]);

  return (
    <div className="space-y-5">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Rejadagi xarajat</p>
          <p className="mt-1.5 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            {isAdmin || clientPreviewOnly ? formatUZS(kpis.plannedTotal) : '—'}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Haqiqiy sarflangan</p>
          <p className="mt-1.5 text-lg font-mono font-semibold tabular-nums text-cyan-600 dark:text-cyan-400">
            {isAdmin || clientPreviewOnly ? formatUZS(kpis.actualTotal) : '—'}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Farq (Reja / Haqiqiy)</p>
          <p
            className={`mt-1.5 text-lg font-mono font-semibold tabular-nums ${
              !isAdmin && !clientPreviewOnly
                ? 'text-slate-400'
                : kpis.variance > 0
                  ? 'text-red-500'
                  : 'text-emerald-600 dark:text-emerald-400'
            }`}
          >
            {isAdmin || clientPreviewOnly
              ? `${kpis.variance > 0 ? '+' : ''}${formatUZS(kpis.variance, true)}`
              : '—'}
          </p>
        </div>
        <div className="p-4 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          <p className="text-xs text-slate-500 dark:text-slate-400">Yetkazilgan / So‘rovlar</p>
          <p className="mt-1.5 text-lg font-mono font-semibold tabular-nums text-slate-900 dark:text-white">
            {kpis.deliveredCount}/{filtered.length}
            {kpis.workerRequests > 0 && (
              <span className="ml-2 text-xs font-sans font-medium text-amber-500">
                {kpis.workerRequests} yangi
              </span>
            )}
          </p>
        </div>
      </div>

      {/* Filters & actions */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <select
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="all">Barcha loyihalar</option>
            <option value="general">Umumiy (loyihasiz)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-xs sm:text-sm text-slate-900 dark:text-slate-100"
          >
            <option value="all">Barcha holatlar</option>
            {DELIVERY_STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setClientPreviewOnly((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border text-xs font-medium transition-colors ${
              clientPreviewOnly
                ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-600 dark:text-emerald-300'
                : 'border-slate-300 dark:border-[#1E2C47] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131E33]'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Mijoz ko‘rinishi (faqat tasdiqlanganlar)
          </button>
        </div>

        <button
          type="button"
          onClick={openNewForm}
          className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          {isAdmin ? 'Xarid qo‘shish' : 'Material so‘rash'}
        </button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] p-10 text-center space-y-2">
          <ShoppingCart className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
            Xarid ro‘yxatida hozircha yozuv yo‘q
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Katalogdan, taqqoslash jadvalidan yoki “Loyihaga moslash” bo‘limidan materiallarni qo‘shing.
          </p>
        </div>
      ) : (
        <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[840px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-left text-xs font-semibold text-slate-500 dark:text-slate-400">
                  <th className="py-3 px-4">Material va loyiha</th>
                  <th className="py-3 px-3 text-right">Reja / Olingan / Qoldiq</th>
                  <th className="py-3 px-3">Yetkazuvchi</th>
                  {(isAdmin || clientPreviewOnly) && <th className="py-3 px-3 text-right">Narx (Reja / Haq.)</th>}
                  <th className="py-3 px-3">Holat / Sana</th>
                  <th className="py-3 px-3 text-center">Mijozga</th>
                  <th className="py-3 px-4 text-right">Amallar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-[#1E2C47]/70">
                {filtered.map((item) => {
                  const remaining = Math.max(0, Number((item.plannedQuantity - item.purchasedQuantity).toFixed(2)));
                  const projTitle = item.projectId ? projectMap.get(item.projectId) ?? 'Noma’lum loyiha' : 'Umumiy';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-[#131E33]/50 align-top">
                      <td className="py-3 px-4">
                        <p className="font-medium text-slate-900 dark:text-slate-100">{item.materialName}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                          {projTitle}
                          {item.requestedByRole === 'worker' && (
                            <span className="ml-2 text-amber-500 font-medium">Ishchi so‘rovi</span>
                          )}
                        </p>
                        {item.note && (
                          <p className="text-[11px] text-slate-400 mt-0.5 truncate max-w-[260px]">{item.note}</p>
                        )}
                      </td>
                      <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                        <p className="text-slate-800 dark:text-slate-200">
                          {formatNumber(item.plannedQuantity, 1)} / <span className="text-cyan-600 dark:text-cyan-400">{formatNumber(item.purchasedQuantity, 1)}</span> {item.unit}
                        </p>
                        <p className={`mt-0.5 ${remaining > 0 ? 'text-amber-500' : 'text-emerald-500'}`}>
                          Qoldiq: {formatNumber(remaining, 1)} {item.unit}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600 dark:text-slate-300">
                        {item.supplierName || 'Belgilanmagan'}
                      </td>
                      {(isAdmin || clientPreviewOnly) && (
                        <td className="py-3 px-3 text-right font-mono tabular-nums text-xs whitespace-nowrap">
                          <p className="text-slate-500 dark:text-slate-400">{formatUZS(item.plannedUnitPrice)}</p>
                          <p className="font-semibold text-slate-900 dark:text-white mt-0.5">
                            {item.purchasePrice > 0 ? formatUZS(item.purchasePrice) : '—'}
                          </p>
                        </td>
                      )}
                      <td className="py-3 px-3 text-xs whitespace-nowrap">
                        <p className={`font-medium ${statusColor(item.deliveryStatus)}`}>
                          {item.deliveryStatus}
                        </p>
                        <p className="font-mono tabular-nums text-slate-500 dark:text-slate-400 mt-0.5">
                          {formatUzDate(item.purchaseDate, dateFormat)}
                        </p>
                      </td>
                      <td className="py-3 px-3 text-center">
                        {isAdmin ? (
                          <button
                            type="button"
                            onClick={() => onUpdate(item.id, { approvedForClient: !item.approvedForClient })}
                            className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-1 rounded-md border transition-colors ${
                              item.approvedForClient
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                                : 'border-slate-300 dark:border-[#1E2C47] text-slate-500 dark:text-slate-400'
                            }`}
                            title="Mijoz ko‘rinishiga ruxsat berish"
                          >
                            <CheckCircle2 className="w-3 h-3" />
                            {item.approvedForClient ? 'Ruxsat' : 'Yashirin'}
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-500">
                            {item.approvedForClient ? 'Tasdiqlangan' : 'Kutilmoqda'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isSafeReceiptDataUrl(item.receiptDataUrl) && (
                            <button
                              type="button"
                              onClick={() => setReceiptPreview(item)}
                              className="p-1.5 rounded-lg border border-slate-200 dark:border-[#1E2C47] text-cyan-500 hover:bg-cyan-500/10"
                              title="Chekni ko‘rish"
                              aria-label="Chekni ko‘rish"
                            >
                              <Paperclip className="w-3.5 h-3.5" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openEditForm(item)}
                            className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
                          >
                            {isAdmin ? 'Tahrirlash' : 'Ko‘rish'}
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-red-500/10"
                              aria-label="O‘chirish"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit modal */}
      <Modal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        title={editingItem ? 'Xarid yozuvini tahrirlash' : isAdmin ? 'Yangi xarid qo‘shish' : 'Material so‘rovi yuborish'}
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Loyiha</span>
              <select
                value={formProjectId}
                onChange={(e) => setFormProjectId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
              >
                <option value="">Umumiy (loyihasiz)</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Material nomi *</span>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Masalan: Knauf Rotband 30 kg"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100"
              />
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Reja miqdori</span>
              <input
                type="number"
                step="any"
                min={0}
                value={formPlannedQty}
                onChange={(e) => setFormPlannedQty(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Xarid qilingan</span>
              <input
                type="number"
                step="any"
                min={0}
                disabled={!isAdmin && Boolean(editingItem)}
                value={formPurchasedQty}
                onChange={(e) => setFormPurchasedQty(Number(e.target.value))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums disabled:opacity-60"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Birlik</span>
              <input
                type="text"
                value={formUnit}
                onChange={(e) => setFormUnit(e.target.value)}
                placeholder="qop, m², dona"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
          </div>

          {isAdmin && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>Rejadagi birlik narxi (so‘m)</span>
                <input
                  type="number"
                  min={0}
                  value={formPlannedPrice}
                  onChange={(e) => setFormPlannedPrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                />
              </label>
              <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
                <span>Haqiqiy xarid narxi (so‘m)</span>
                <input
                  type="number"
                  min={0}
                  value={formPurchasePrice}
                  onChange={(e) => setFormPurchasePrice(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono tabular-nums"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazib beruvchi</span>
              <input
                type="text"
                value={formSupplier}
                onChange={(e) => setFormSupplier(e.target.value)}
                placeholder="Do‘kon / bozor"
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              />
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Yetkazish holati</span>
              <select
                value={formStatus}
                onChange={(e) => setFormStatus(e.target.value as DeliveryStatus)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
              >
                {DELIVERY_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300">
              <span>Sana</span>
              <input
                type="date"
                value={formDate}
                onChange={(e) => setFormDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm font-mono"
              />
            </label>
          </div>

          <label className="space-y-1 text-xs text-slate-600 dark:text-slate-300 block">
            <span>Izoh</span>
            <textarea
              rows={2}
              value={formNote}
              onChange={(e) => setFormNote(e.target.value)}
              placeholder="Masalan: 1-bosqich uchun zudlik bilan kerak"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm"
            />
          </label>

          {/* Receipt upload */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221]">
            <div className="text-xs text-slate-600 dark:text-slate-300 min-w-0">
              <p className="font-medium">Chek / nakladnoy (JPEG, PNG, WebP, PDF · ≤ 1.5 MB)</p>
              {formReceiptName && (
                <p className="text-cyan-600 dark:text-cyan-400 truncate mt-0.5">{formReceiptName}</p>
              )}
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium cursor-pointer hover:border-cyan-500/50">
              <Upload className="w-3.5 h-3.5" />
              Yuklash
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp,application/pdf"
                className="hidden"
                onChange={handleReceiptUpload}
              />
            </label>
          </div>

          {isAdmin && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={formApprovedForClient}
                onChange={(e) => setFormApprovedForClient(e.target.checked)}
                className="rounded border-slate-300 text-blue-600"
              />
              Mijoz ko‘rinishida tasdiqlangan xarajat sifatida ko‘rsatish
            </label>
          )}

          <div className="flex items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddModalOpen(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200"
            >
              Bekor qilish
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              Saqlash
            </button>
          </div>
        </form>
      </Modal>

      {/* Receipt Preview Modal */}
      <Modal
        open={Boolean(receiptPreview)}
        onClose={() => setReceiptPreview(null)}
        title={receiptPreview?.receiptName || 'Biriktirilgan chek'}
        maxWidthClass="max-w-2xl"
      >
        {receiptPreview?.receiptDataUrl && isSafeReceiptDataUrl(receiptPreview.receiptDataUrl) && (
          receiptPreview.receiptDataUrl.startsWith('data:application/pdf;base64,') ? (
            <div className="space-y-3 text-center">
              <FileText className="w-10 h-10 text-cyan-500 mx-auto" />
              <p className="text-sm text-slate-600 dark:text-slate-300">
                PDF chek biriktirilgan: <strong>{receiptPreview.receiptName}</strong>
              </p>
              <a
                href={receiptPreview.receiptDataUrl}
                download={receiptPreview.receiptName || 'chek.pdf'}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
              >
                PDF ni yuklab olish
              </a>
            </div>
          ) : (
            <img
              src={receiptPreview.receiptDataUrl}
              alt={receiptPreview.receiptName || 'Xarid cheki'}
              className="w-full max-h-[65vh] object-contain rounded-lg border border-slate-200 dark:border-[#1E2C47]"
            />
          )
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDelete(deleteTarget.id);
        }}
        title="Xarid yozuvini o‘chirish"
        description={`"${deleteTarget?.materialName ?? ''}" yozuvini xarid ro‘yxatidan o‘chirishni tasdiqlaysizmi?`}
        confirmLabel="O‘chirish"
      />
    </div>
  );
}
