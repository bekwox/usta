import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  Plus,
  Ruler,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { PhotoAnalysisResult } from '../types';
import { compressImageFile } from '../services/firebaseAdapter';
import { validateImageUpload } from '../utils/security';
import { formatUzDate, generateId, todayISO } from '../utils/format';
import { SafeImage } from './ui/SafeImage';

function buildDemoAnalysis(userNote: string): PhotoAnalysisResult {
  return {
    roomType: 'Yashash / ta’mir xonasi (Demo tahlil)',
    summary:
      'Serverda Gemini Vision API kaliti sozlanmagani sababli ushbu namuna offline demo rejimida ko‘rsatildi. Haqiqiy rasm tahlili uchun serverda GEMINI_API_KEY sozlanishi kerak.' +
      (userNote ? ` Sizning izohingiz: "${userNote}".` : ''),
    visibleFeatures: [
      'Ushbu ro‘yxat namuna sifatida keltirilgan — jonli Vision AI yoqilganda suratdagi real sirtlar va materiallar aniqlanadi.',
      'Devorlar, pol, shift va yoritish nuqtalarining umumiy holati ko‘zdan kechirilishi tavsiya etiladi.',
    ],
    suggestedTasks: [
      'Ta’mir oldidan barcha devor va pol yuzalarini lazer urven bilan tekshirish',
      'Elektr rozetkalari va yoritish nuqtalari rejasini tasdiqlash',
      'Sirtlarni tozalab, gruntovka va tekislash bosqichini rejalashtirish',
    ],
    verificationNeeded: [
      'Aniq uzunlik, eni va balandlik o‘lchamlari (fotosuratdan o‘lcham aniqlab bo‘lmaydi!)',
      'Devor ichidagi elektr kabel va suv quvurlari joylashuvi',
      'Pol qoplamasi ostidagi namlik va tekislik farqi',
    ],
    safetyNote:
      'Eslatma: Har qanday yoriqlar, yuk ko‘taruvchi devor o‘zgarishi yoki elektr xavfsizligi masalalari malakali mutaxassis tomonidan joyida tekshirilishi shart.',
  };
}

export function PhotoAnalysisView() {
  const { db, addPhotoAnalysis, deletePhotoAnalysis, updateProject, notify } = useStore();

  const [serverVisionReady, setServerVisionReady] = useState<boolean | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string>('');
  const [mimeType, setMimeType] = useState<string>('image/jpeg');
  const [projectId, setProjectId] = useState<string>(db.projects[0]?.id ?? '');
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [currentResult, setCurrentResult] = useState<{ result: PhotoAnalysisResult; isDemoMode: boolean } | null>(null);

  useEffect(() => {
    fetch('/api/ai/status')
      .then((r) => (r.ok ? r.json() : { visionSupported: false }))
      .then((d: { visionSupported?: boolean }) => setServerVisionReady(Boolean(d.visionSupported)))
      .catch(() => setServerVisionReady(false));
  }, []);

  const handleFileChange = async (file: File | undefined) => {
    setError('');
    setCurrentResult(null);
    if (!file) return;
    const check = validateImageUpload(file);
    if (!check.valid) {
      setError(check.error || 'Fayl yaroqsiz');
      return;
    }
    try {
      const compressed = await compressImageFile(file, 1280, 0.82);
      setPreviewUrl(compressed);
      setMimeType('image/jpeg');
    } catch {
      setError('Rasmni tayyorlashda xatolik yuz berdi.');
    }
  };

  const handleAnalyze = async () => {
    if (!previewUrl) {
      setError('Avval xona yoki obyekt suratini yuklang.');
      return;
    }
    setError('');
    setLoading(true);

    if (serverVisionReady === false) {
      window.setTimeout(() => {
        const demo = buildDemoAnalysis(note.trim());
        setCurrentResult({ result: demo, isDemoMode: true });
        addPhotoAnalysis({
          projectId: projectId || undefined,
          imageUrl: previewUrl,
          userNote: note.trim(),
          result: demo,
          isDemoMode: true,
        });
        setLoading(false);
      }, 450);
      return;
    }

    try {
      const res = await fetch('/api/ai/analyze-photo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewUrl,
          mimeType,
          note: note.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.error === 'API_KEY_MISSING') {
          setServerVisionReady(false);
          const demo = buildDemoAnalysis(note.trim());
          setCurrentResult({ result: demo, isDemoMode: true });
          addPhotoAnalysis({
            projectId: projectId || undefined,
            imageUrl: previewUrl,
            userNote: note.trim(),
            result: demo,
            isDemoMode: true,
          });
        } else {
          setError(data?.message || 'Tahlil qilishda xatolik yuz berdi.');
        }
        return;
      }

      setCurrentResult({ result: data.analysis as PhotoAnalysisResult, isDemoMode: false });
      addPhotoAnalysis({
        projectId: projectId || undefined,
        imageUrl: previewUrl,
        userNote: note.trim(),
        result: data.analysis as PhotoAnalysisResult,
        isDemoMode: false,
      });
    } catch {
      setError('Server bilan bog‘lanib bo‘lmadi.');
    } finally {
      setLoading(false);
    }
  };

  const handleAddSuggestedTask = (taskTitle: string) => {
    if (!projectId) {
      notify('Vazifa qo‘shish uchun avval loyiha tanlang', 'warning');
      return;
    }
    const proj = db.projects.find((p) => p.id === projectId);
    if (!proj) return;
    updateProject(proj.id, {
      tasks: [
        {
          id: generateId('pt'),
          title: taskTitle,
          dueDate: todayISO(),
          completed: false,
          priority: 'O‘rta',
        },
        ...proj.tasks,
      ],
    });
    notify(`"${proj.title}" loyihasiga vazifa qo‘shildi`);
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
          <Camera className="w-5 h-5 text-cyan-500" />
          AI Foto Tahlil
        </h2>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Obyekt suratidan ko‘rinib turgan xususiyatlar va ehtimoliy ta’mir ishlarini aniqlash.
          {serverVisionReady === false && (
            <>
              {' · '}
              <span className="text-amber-600 dark:text-amber-400 font-medium">
                Demo rejim (jonli Vision API ulanmagan)
              </span>
            </>
          )}
        </p>
      </div>

      {/* Crucial measurement honesty notice */}
      <div className="flex items-start gap-2.5 px-4 py-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs text-slate-700 dark:text-amber-100/90 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <span>
          <strong>Muhim:</strong> AI faqat suratda <strong>ko‘rinib turgan</strong> jihatlarni tahlil qiladi va hech qachon fotosuratdan aniq metr yoki m² o‘lchamlarini o‘ylab topmaydi. Barcha o‘lchamlar joyida ruletka yoki lazer o‘lchagich bilan tasdiqlanishi shart.
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Upload & Controls */}
        <section className="lg:col-span-5 p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] space-y-4">
          <label className="block border-2 border-dashed border-slate-300 dark:border-[#1E2C47] hover:border-cyan-500 rounded-xl p-4 text-center cursor-pointer transition-colors">
            {previewUrl ? (
              <img
                src={previewUrl}
                alt="Yuklangan xona rasmi"
                className="w-full h-56 object-cover rounded-lg"
              />
            ) : (
              <div className="py-12 flex flex-col items-center gap-2 text-slate-500 dark:text-slate-400">
                <Camera className="w-8 h-8 text-cyan-500/80" />
                <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  Surat yuklash uchun bosing
                </p>
                <p className="text-xs">JPEG, PNG yoki WebP · Maks. 5 MB</p>
              </div>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                void handleFileChange(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
          </label>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Loyihaga biriktirish (vazifa qo‘shish uchun)
            </label>
            <select
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            >
              <option value="">Umumiy (loyihasiz)</option>
              {db.projects.map((p) => (
                <option key={p.id} value={p.id}>{p.title}</option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-400 mb-1.5">
              Qo‘shimcha izoh (ixtiyoriy)
            </label>
            <textarea
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Masalan: Hammom devorida namlik belgisi bormi yoki kafel oldidan nima qilish kerak?"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#131E33] text-sm"
            />
          </div>

          {error && <p className="text-xs text-red-500">{error}</p>}

          <button
            type="button"
            disabled={loading || !previewUrl}
            onClick={() => void handleAnalyze()}
            className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium transition-colors"
          >
            {loading ? 'Tahlil qilinmoqda...' : 'Suratni tahlil qilish'}
          </button>
        </section>

        {/* Analysis Result Panel */}
        <section className="lg:col-span-7 p-6 rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A]">
          {!currentResult ? (
            <div className="py-16 text-center text-sm text-slate-500 dark:text-slate-400">
              Chap tomondan xona yoki obyekt suratini yuklab, tahlil natijasini shu yerda ko‘rasiz.
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <p className="text-xs text-cyan-600 dark:text-cyan-400 font-medium">
                  {currentResult.result.roomType}
                  {currentResult.isDemoMode ? ' · Offline Demo namuna' : ' · Gemini Vision tahlili'}
                </p>
                <p className="mt-2 text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                  {currentResult.result.summary}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-[#1E2C47]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-2.5">
                  <Eye className="w-4 h-4 text-blue-500" />
                  Ko‘rinib turgan xususiyatlar (vizual kuzatuv)
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {currentResult.result.visibleFeatures.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-blue-500 mt-1">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-[#1E2C47]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-2.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                  Tavsiya etiladigan ta’mir ishlari
                </h3>
                <ul className="space-y-2">
                  {currentResult.result.suggestedTasks.map((task, i) => (
                    <li key={i} className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-50 dark:bg-[#131E33]">
                      <span className="text-sm text-slate-800 dark:text-slate-200">{task}</span>
                      <button
                        type="button"
                        onClick={() => handleAddSuggestedTask(task)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-xs font-medium text-blue-600 dark:text-cyan-400 hover:bg-blue-500/10 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Loyihaga qo‘shish
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-[#1E2C47]">
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2 mb-2.5">
                  <Ruler className="w-4 h-4 text-[#D4A843]" />
                  Joyida o‘lchash / tekshirish kerak
                </h3>
                <ul className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
                  {currentResult.result.verificationNeeded.map((item, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span className="text-[#D4A843] mt-1">•</span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <p className="text-xs text-amber-700 dark:text-amber-300/90 bg-amber-500/10 rounded-lg p-3 leading-relaxed">
                {currentResult.result.safetyNote}
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Saved Analysis History */}
      {db.photoAnalyses.length > 0 && (
        <section className="space-y-3">
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Saqlangan tahlillar tarixi ({db.photoAnalyses.length})
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {db.photoAnalyses.map((rec) => (
              <article
                key={rec.id}
                className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden"
              >
                <SafeImage src={rec.imageUrl} alt={rec.result.roomType} className="w-full h-36 object-cover" />
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="font-medium text-cyan-600 dark:text-cyan-400 truncate">
                      {rec.result.roomType}
                    </span>
                    <span className="font-mono text-slate-500 shrink-0">
                      {formatUzDate(rec.createdAt, db.settings.dateFormat)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {rec.result.summary}
                  </p>
                  <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-[#1E2C47]/70">
                    <button
                      type="button"
                      onClick={() => {
                        setPreviewUrl(rec.imageUrl);
                        setCurrentResult({ result: rec.result, isDemoMode: rec.isDemoMode });
                      }}
                      className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
                    >
                      Natijani ko‘rish
                    </button>
                    <button
                      type="button"
                      onClick={() => deletePhotoAnalysis(rec.id)}
                      className="p-1 text-slate-400 hover:text-red-500"
                      aria-label="O‘chirish"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
