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
import { SafeImage } from './ui/SafeImage';
import { ConfirmDialog } from './ui/ConfirmDialog';
import { PWAInstallButton } from './ui/PWAInstallButton';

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

  // Telegram server-side integration state (no token exposed to frontend)
  const [tgStatus, setTgStatus] = useState<{ configured: boolean; message?: string } | null>(null);
  const [tgTesting, setTgTesting] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/telegram/status')
      .then((r) => r.json())
      .then((data) => {
        if (active) setTgStatus({ configured: Boolean(data.configured), message: data.message });
      })
      .catch(() => {
        if (active) setTgStatus({ configured: false });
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
          text: `USTA PRO AI test xabari — ${db.settings.companyName} (${new Date().toLocaleString('uz-UZ')})`,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        notify('Telegram ga test xabari yuborildi');
      } else {
        notify(data.error || 'Telegram sozlanmagan', 'warning');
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
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
          Sozlamalar va ma’lumotlar
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Profil, biznes rekvizitlari, ko‘rinish va zaxira nusxa boshqaruvi.
        </p>
      </div>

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

        {/* Localization & Appearance */}
        <section className="p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Valyuta, birliklar va ko‘rinish
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Valyuta
              </label>
              <input
                type="text"
                readOnly
                value="O‘zbek so‘mi (UZS)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-slate-100 dark:bg-[#0B1221] text-sm text-slate-600 dark:text-slate-400"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
                Uzunlik birligi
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
                Interfeys tili / Язык
              </label>
              <select
                value={form.language === 'ru' ? 'ru' : 'uz'}
                onChange={(e) => {
                  const language = e.target.value as 'uz' | 'ru';
                  setForm((s) => ({ ...s, language }));
                  updateSettings({ language });
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
              >
                <option value="uz">O‘zbekcha (asosiy)</option>
                <option value="ru">Русский</option>
              </select>
            </div>
          </div>
          <div className="max-w-xs">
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
