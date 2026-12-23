import React, { useEffect, useRef, useState } from 'react';
import {
  Database,
  Download,
  ImagePlus,
  Lock,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Shield,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { AppDatabase, UserSettings } from '../types';
import { compressImageFile, firebaseReadinessStatus } from '../services/firebaseAdapter';
import { hashPasscode } from '../utils/security';
import {
  COMMON_TIMEZONES,
  COUNTRY_PROFILES,
  CURRENCY_CATALOG,
  SUPPORTED_LOCALES,
} from '../utils/localization';
import { ALL_ECOSYSTEM_ROLES } from '../utils/permissions';
import { ECOSYSTEM_ROLE_LABELS, UI_COPY, getLang } from '../utils/i18n';
import type { CurrencyCode, MeasurementSystem, SupportedLanguage } from '../models/ecosystem';
import { SafeImage } from './ui/SafeImage';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { PWAInstallButton } from './ui/PWAInstallButton';
import { IntegrationStatusBanner } from './ui/IntegrationStatusBanner';
import { PageHeader } from './ui/PageHeader';

export function SettingsView() {
  const {
    db,
    isOnline,
    flushSyncQueue,
    currentRole,
    switchRole,
    lockWorkspace,
    updateSecurity,
    updateSettings,
    importDatabase,
    resetDemoData,
    clearAllRecords,
    notify,
  } = useStore();
  const [form, setForm] = useState<UserSettings>(db.settings);
  const [resetOpen, setResetOpen] = useState(false);
  const [clearOpen, setClearOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Security PIN states (stored as SHA-256 hash only)
  const [adminPinInput, setAdminPinInput] = useState('');
  const [workerPinInput, setWorkerPinInput] = useState('');

  // Live server-side integration checks (no secrets exposed to frontend)
  const [tgStatus, setTgStatus] = useState<{ configured: boolean; message?: string } | null>(null);
  const [aiStatus, setAiStatus] = useState<{ configured: boolean; visionSupported: boolean } | null>(null);
  const [tgTesting, setTgTesting] = useState(false);

  const lang = getLang(db.settings.language);
  const t = UI_COPY[lang];

  useEffect(() => {
    let active = true;
    fetch('/api/telegram/status')
      .then((r) => (r.ok ? r.json() : { configured: false }))
      .then((data: { configured?: boolean; message?: string }) => {
        if (active) setTgStatus({ configured: Boolean(data?.configured), message: data?.message });
      })
      .catch(() => {
        if (active) setTgStatus({ configured: false });
      });
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : { configured: false, visionSupported: false }))
      .then((data: { configured?: boolean; visionSupported?: boolean }) => {
        if (active) {
          setAiStatus({
            configured: Boolean(data?.configured),
            visionSupported: Boolean(data?.visionSupported),
          });
        }
      })
      .catch(() => {
        if (active) setAiStatus({ configured: false, visionSupported: false });
      });
    return () => {
      active = false;
    };
  }, []);

  const handleSavePins = async () => {
    if (!adminPinInput.trim() && !workerPinInput.trim()) {
      notify('Yangilash uchun kamida bitta PIN kod kiriting', 'warning');
      return;
    }
    const patch: { adminPinHash?: string; workerPinHash?: string } = {};
    if (adminPinInput.trim()) {
      if (adminPinInput.trim().length < 4) {
        notify('Admin PIN kamida 4 ta belgidan iborat bo‘lishi kerak', 'warning');
        return;
      }
      patch.adminPinHash = await hashPasscode(adminPinInput.trim());
    }
    if (workerPinInput.trim()) {
      if (workerPinInput.trim().length < 4) {
        notify('Ishchi PIN kamida 4 ta belgidan iborat bo‘lishi kerak', 'warning');
        return;
      }
      patch.workerPinHash = await hashPasscode(workerPinInput.trim());
    }
    updateSecurity(patch);
    setAdminPinInput('');
    setWorkerPinInput('');
    notify('PIN kodlar xavfsiz SHA-256 xesh ko‘rinishida yangilandi');
  };

  const handleTestTelegram = async () => {
    setTgTesting(true);
    try {
      const res = await fetch('/api/telegram/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: `USTA PRO AI — Test xabari`,
          message: `Kompaniya: ${db.settings.companyName}\nVaqt: ${new Date().toLocaleString('uz-UZ')}`,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        sent?: boolean;
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (res.ok && (data.sent || data.ok)) {
        notify('Telegram ga test xabari yuborildi');
      } else {
        notify(data.message || data.error || 'Telegram sozlanmagan', 'warning');
      }
    } catch {
      notify('Server bilan aloqa o‘rnatilmadi', 'error');
    } finally {
      setTgTesting(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings(form);
    notify('Sozlamalar muvaffaqiyatli saqlandi');
  };

  const handleAvatarUpload = async (file: File | undefined) => {
    if (!file) return;
    try {
      const url = await compressImageFile(file, 400, 0.85);
      setForm((s) => ({ ...s, avatarUrl: url }));
      updateSettings({ avatarUrl: url });
      notify('Profil rasmi yangilandi');
    } catch {
      notify('Rasmni yuklab bo‘lmadi', 'error');
    }
  };

  const handleExport = () => {
    const json = JSON.stringify(db, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `usta-pro-ai-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('Zaxira fayli yuklab olindi');
  };

  const handleImport = (file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AppDatabase;
        if (importDatabase(parsed)) {
          setForm(parsed.settings ?? db.settings);
        }
      } catch {
        notify('JSON faylni o‘qib bo‘lmadi', 'error');
      }
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <PageHeader
        eyebrow={t.ecosystemEdition}
        title="Sozlamalar va global hudud"
        subtitle="Profil, biznes rekvizitlari, til, valyuta, o‘lchov tizimi, xavfsizlik va integratsiyalar holati."
      />

      <form onSubmit={handleSave} className="space-y-6">
        {/* Profile */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-5">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Foydalanuvchi profili
          </h3>
          <div className="flex items-center gap-4">
            <SafeImage
              src={form.avatarUrl}
              alt={form.masterName}
              className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-[#1E2C47]"
            />
            <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33] cursor-pointer">
              <ImagePlus className="w-4 h-4" />
              Rasmni o‘zgartirish
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  void handleAvatarUpload(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
            </label>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Ism-familiya
              </label>
              <input
                type="text"
                value={form.masterName}
                onChange={(e) => setForm((s) => ({ ...s, masterName: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Telefon raqam
              </label>
              <input
                type="tel"
                value={form.masterPhone}
                onChange={(e) => setForm((s) => ({ ...s, masterPhone: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Mutaxassislik
            </label>
            <input
              type="text"
              value={form.specialization}
              onChange={(e) => setForm((s) => ({ ...s, specialization: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
        </section>

        {/* Business Info */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Biznes ma’lumotlari (Smeta hujjatlari uchun)
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Kompaniya / brend nomi
              </label>
              <input
                type="text"
                value={form.companyName}
                onChange={(e) => setForm((s) => ({ ...s, companyName: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                STIR (INN)
              </label>
              <input
                type="text"
                value={form.companyTin}
                onChange={(e) => setForm((s) => ({ ...s, companyTin: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Manzil
              </label>
              <input
                type="text"
                value={form.companyAddress}
                onChange={(e) => setForm((s) => ({ ...s, companyAddress: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Aloqa telefoni
              </label>
              <input
                type="tel"
                value={form.companyPhone}
                onChange={(e) => setForm((s) => ({ ...s, companyPhone: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Shior (tagline)
            </label>
            <input
              type="text"
              value={form.tagline}
              onChange={(e) => setForm((s) => ({ ...s, tagline: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>
        </section>

        {/* Global Localization & Appearance */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Global lokalizatsiya, birliklar va ko‘rinish
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Til, mamlakat, vaqt mintaqasi va o‘lchov tizimi. Eslatma: valyuta tanlovi faqat raqamlarni ko‘rsatish formatini o‘zgartiradi (soxta valyuta kurslari ishlatilmaydi).
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                {t.languageLabel} (UZ / EN / RU)
              </label>
              <select
                value={form.language || 'uz'}
                onChange={(e) => {
                  const language = e.target.value as SupportedLanguage;
                  setForm((s) => ({ ...s, language }));
                  updateSettings({ language });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                {SUPPORTED_LOCALES.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.nativeLabel} ({loc.shortCode})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Mamlakat / Hudud (ISO)
              </label>
              <select
                value={form.countryCode || 'UZ'}
                onChange={(e) => {
                  const code = e.target.value;
                  const profile = COUNTRY_PROFILES.find((c) => c.code === code);
                  setForm((s) => ({
                    ...s,
                    countryCode: code,
                    timezone: profile?.defaultTimezone ?? s.timezone,
                    measurementSystem: profile?.defaultMeasurement ?? s.measurementSystem,
                  }));
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                {COUNTRY_PROFILES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.name[lang]} ({c.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Valyuta formati (ISO 4217)
              </label>
              <select
                value={form.currency || 'UZS'}
                onChange={(e) => setForm((s) => ({ ...s, currency: e.target.value as CurrencyCode }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              >
                {Object.values(CURRENCY_CATALOG).map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                O‘lchov tizimi
              </label>
              <select
                value={form.measurementSystem || 'metric'}
                onChange={(e) =>
                  setForm((s) => ({ ...s, measurementSystem: e.target.value as MeasurementSystem }))
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="metric">Metrik (m, m², m³, kg, L)</option>
                <option value="imperial">Imperial (ft, ft², yd³, lb, gal)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Vaqt mintaqasi (IANA)
              </label>
              <select
                value={form.timezone || 'Asia/Tashkent'}
                onChange={(e) => setForm((s) => ({ ...s, timezone: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              >
                {COMMON_TIMEZONES.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Sana formati
              </label>
              <select
                value={form.dateFormat}
                onChange={(e) => setForm((s) => ({ ...s, dateFormat: e.target.value as UserSettings['dateFormat'] }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
              >
                <option value="DD.MM.YYYY">21.12.2026</option>
                <option value="DD MMM YYYY">21 Dek 2026</option>
                <option value="YYYY-MM-DD">2026-12-21</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Uzunlik birligi (kalkulyatorlar)
              </label>
              <select
                value={form.lengthUnit}
                onChange={(e) => setForm((s) => ({ ...s, lengthUnit: e.target.value as 'm' | 'sm' }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="m">Metr (m)</option>
                <option value="sm">Santimetr (sm)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Mavzu (Theme)
              </label>
              <select
                value={form.theme}
                onChange={(e) => {
                  const theme = e.target.value as 'dark' | 'light';
                  setForm((s) => ({ ...s, theme }));
                  updateSettings({ theme });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="dark">To‘q ko‘k (Dark Navy)</option>
                <option value="light">Yorug‘ (Light)</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Kalkulyatorlarda standart zaxira (%)
              </label>
              <input
                type="number"
                min="0"
                max="35"
                value={form.defaultWastePercent}
                onChange={(e) => setForm((s) => ({ ...s, defaultWastePercent: Number(e.target.value) || 0 }))}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
            >
              <Save className="w-4 h-4" />
              O‘zgarishlarni saqlash
            </button>
          </div>
        </section>
      </form>

      {/* Security & RBAC */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-cyan-500" />
              Xavfsizlik va rollar (Admin / Ishchi)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ishchi (Worker) rejimi mijoz kontaktlari, moliya, smeta va hujjatlarni yashiradi. Standart PIN: Admin — <span className="font-mono">1234</span>, Ishchi — <span className="font-mono">0000</span>.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => switchRole(currentRole === 'admin' ? 'worker' : 'admin')}
              className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
            >
              Joriy: {currentRole === 'admin' ? 'Admin' : 'Ishchi'}
            </button>
            <button
              type="button"
              onClick={lockWorkspace}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/15 text-amber-700 dark:text-amber-300 text-xs font-medium hover:bg-amber-500/25"
            >
              <Lock className="w-3.5 h-3.5" />
              Qulflash
            </button>
          </div>
        </div>

        <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-200 cursor-pointer">
          <input
            type="checkbox"
            checked={db.security.requireLock}
            onChange={(e) => {
              updateSecurity({ requireLock: e.target.checked });
              notify(e.target.checked ? 'Kirishda PIN qulf yoqildi' : 'Kirishda PIN qulf o‘chirildi', 'info');
            }}
            className="rounded border-slate-300 text-blue-600"
          />
          Ilova ochilganda PIN kod talab qilish
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Yangi Admin PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              value={adminPinInput}
              onChange={(e) => setAdminPinInput(e.target.value)}
              placeholder="Kamida 4 ta belgi"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Yangi Ishchi PIN
            </label>
            <input
              type="password"
              inputMode="numeric"
              value={workerPinInput}
              onChange={(e) => setWorkerPinInput(e.target.value)}
              placeholder="Kamida 4 ta belgi"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm font-mono"
            />
          </div>
          <button
            type="button"
            onClick={() => void handleSavePins()}
            className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium"
          >
            PIN kodlarni saqlash
          </button>
        </div>

        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Eslatma: Lokal PIN qulf bitta qurilmadagi UX himoyasi uchun mo‘ljallangan. Ko‘p foydalanuvchili bulut xavfsizligi uchun Firebase Auth va <span className="font-mono">firestore.rules</span> tayyorlab qo‘yilgan.
        </p>
      </section>

      {/* Honest Platform Integrations & Architecture Status */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Shield className="w-4 h-4 text-[#D4A843]" />
            Integratsiyalar va ekotizim holati
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Ulanmagan xizmatlar soxta muvaffaqiyat ko‘rsatmaydi — haqiqiy server va saqlash holati quyida aks etadi.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <IntegrationStatusBanner
            title="Ma’lumotlar bazasi (Firestore)"
            description="Firebase ulanishi rad etilgan / sozlanmagan. Hozirda barcha yozuvlar xavfsiz localStorage qatlamida saqlanadi."
            state={firebaseReadinessStatus.mode === 'firebase' ? 'connected' : 'local_fallback'}
            stateLabel={
              firebaseReadinessStatus.mode === 'firebase'
                ? t.integrationConnected
                : t.integrationLocalFallback
            }
          />
          <IntegrationStatusBanner
            title="Gemini AI server API"
            description="USTA AI va Foto tahlil Vision endpointlari server-side proxy orqali ishlaydi (kalit frontendga chiqmaydi)."
            state={aiStatus?.configured ? 'connected' : 'not_configured'}
            stateLabel={aiStatus?.configured ? t.integrationConnected : t.integrationNotConfigured}
            hint={aiStatus?.configured ? '/api/ai/chat · /api/ai/analyze-photo' : 'ENV: GEMINI_API_KEY'}
          />
          <IntegrationStatusBanner
            title="Telegram bildirishnomalari"
            description="Server-side Telegram Bot integratsiyasi (faqat backend muhit o‘zgaruvchilari bilan)."
            state={tgStatus?.configured ? 'connected' : 'not_configured'}
            stateLabel={tgStatus?.configured ? t.integrationConnected : t.integrationNotConfigured}
            hint="ENV: TELEGRAM_BOT_TOKEN · TELEGRAM_CHAT_ID"
          />
          <IntegrationStatusBanner
            title="Ko‘p foydalanuvchili Auth & RBAC"
            description={`${ALL_ECOSYSTEM_ROLES.length} ta rol va tashkilot izolyatsiyasi sxemasi tayyorlandi. Bulutli autentifikatsiya 2-bosqichda ulanadi.`}
            state="planned"
            stateLabel={t.integrationPlanned}
            hint={ECOSYSTEM_ROLE_LABELS[lang].org_owner}
          />
        </div>
      </section>

      {/* Telegram Integration (Server-Side Only) */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <Send className="w-4 h-4 text-blue-500" />
              Telegram bildirishnomalari
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Bot tokeni hech qachon frontend kodida saqlanmaydi — faqat server <span className="font-mono">.env</span> muhitida (<span className="font-mono">TELEGRAM_BOT_TOKEN</span> va <span className="font-mono">TELEGRAM_CHAT_ID</span>).
            </p>
          </div>
          <button
            type="button"
            disabled={!tgStatus?.configured || tgTesting}
            onClick={() => void handleTestTelegram()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-blue-500/40 bg-blue-500/10 hover:bg-blue-500/20 disabled:opacity-50 text-blue-600 dark:text-blue-400 text-xs font-medium"
          >
            <Send className="w-3.5 h-3.5" />
            {tgTesting ? 'Yuborilmoqda...' : 'Test xabar yuborish'}
          </button>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-[#0B1221] border border-slate-200 dark:border-[#1E2C47] rounded-lg px-4 py-3">
          Holat:{' '}
          <strong className={tgStatus?.configured ? 'text-emerald-500' : 'text-amber-500'}>
            {tgStatus === null
              ? 'Tekshirilmoqda...'
              : tgStatus.configured
                ? 'Ulangan (server muhiti faol)'
                : 'Ulanmagan — serverda TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID sozlang'}
          </strong>
        </div>
      </section>

      {/* PWA & Offline Sync */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              <RefreshCw className="w-4 h-4 text-cyan-500" />
              Oflayn rejim va ilova (PWA)
            </h3>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Tarmoq holati: <strong className={isOnline ? 'text-emerald-500' : 'text-amber-500'}>{isOnline ? 'Onlayn' : 'Oflayn'}</strong> · Navbatdagi o‘zgarishlar: <span className="font-mono">{db.syncQueue.length}</span>
            </p>
          </div>
          <div className="flex items-center gap-2">
            <PWAInstallButton />
            <button
              type="button"
              disabled={db.syncQueue.length === 0 || !isOnline}
              onClick={flushSyncQueue}
              className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] disabled:opacity-50 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
            >
              Sinxronlash
            </button>
          </div>
        </div>
      </section>

      {/* Data Backup & Firebase Readiness */}
      <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-5">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <Database className="w-4 h-4 text-[#C99B35] dark:text-[#D4A843]" />
            Ma’lumotlar bazasi va zaxira nusxa
          </h3>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Hozirgi saqlash rejimi: <strong className="text-slate-700 dark:text-slate-200">Lokal xotira (localStorage)</strong> · Sahifa yangilanganda ma’lumotlar saqlanib qoladi. Firebase ulanish interfeysi ({firebaseReadinessStatus.mode === 'local' ? 'ulanishga tayyor' : 'ulangan'}) — Authentication, Firestore va Storage uchun arxitektura ajratilgan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600/10 text-blue-600 dark:text-blue-400 hover:bg-blue-600/20 text-sm font-medium"
          >
            <Download className="w-4 h-4" />
            Zaxira faylini yuklab olish (JSON)
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
          >
            <Upload className="w-4 h-4" />
            Zaxiradan tiklash
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            className="hidden"
            onChange={(e) => {
              handleImport(e.target.files?.[0]);
              e.target.value = '';
            }}
          />

          <button
            type="button"
            onClick={() => setResetOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33]"
          >
            <RotateCcw className="w-4 h-4" />
            Demo ma’lumotlarini tiklash
          </button>

          <button
            type="button"
            onClick={() => setClearOpen(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-red-300 dark:border-red-900/60 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <Trash2 className="w-4 h-4" />
            Barcha yozuvlarni tozalash
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Demo ma’lumotlarini tiklash"
        description="Barcha joriy o‘zgarishlar o‘rniga boshlang‘ich o‘zbekcha demo ma’lumotlari yuklanadi. Davom etasizmi?"
        confirmLabel="Tiklash"
        destructive={false}
        onConfirm={resetDemoData}
      />

      <ConfirmDialog
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        title="Barcha ma’lumotlarni tozalash"
        description="Loyihalar, mijozlar, ombor, moliya, smeta va kalendar yozuvlari butunlay o‘chiriladi. Avval JSON zaxira nusxa olishingizni tavsiya qilamiz."
        confirmLabel="Hammasini o‘chirish"
        onConfirm={clearAllRecords}
      />
    </div>
  );
}
