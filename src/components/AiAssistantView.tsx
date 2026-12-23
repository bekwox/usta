import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  FilePlus2,
  Send,
  Trash2,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatUZS, generateId, todayISO } from '../utils/format';
import { BrandLogo } from './ui/BrandLogo';

const QUICK_PROMPTS = [
  'Loyiha hisobotini xulosa qilish: faol obyektlar va kunlik hisobotlar holati',
  '5×4 m, balandligi 2.8 m xonaga kafel va suvoq sarfini taxminan hisoblab bering',
  '3 xonali kvartira ta’miri uchun smeta bo‘limlari ro‘yxatini tuzib bering',
  'Gips suvoq va sement suvoq o‘rtasidagi asosiy farqlarni tushuntiring',
];

function buildDemoReply(question: string): string {
  const q = question.toLowerCase();
  if (q.includes('kafel') || q.includes('pol') || q.includes('hisob')) {
    return [
      '**Demo rejim javobi (serverda jonli AI ulanmagan)**',
      '',
      'Taxminiy hisoblash uchun asosiy formula:',
      '- **Pol yuzasi:** `Uzunlik × Eni` (masalan, `5 × 4 = 20 m²`).',
      '- **Zaxira (otxod):** To‘g‘ri terishda `+10%`, diagonalda `+15%`.',
      '- **Kafel kleyi:** O‘rtacha `5 kg/m²` (25 kg qopdan ~4–5 qop).',
      '',
      '*Aniqroq hisob uchun "Kalkulyatorlar" bo‘limidan foydalanishingiz mumkin. Poydevor va yuk ko‘taruvchi konstruksiyalar uchun doimo malakali muhandis-konstruktorga murojaat qiling.*',
    ].join('\n');
  }
  if (q.includes('smeta') || q.includes('bosqich') || q.includes('reja')) {
    return [
      '**Demo rejim javobi (serverda jonli AI ulanmagan)**',
      '',
      'Professional ta’mirlash smetasi odatda quyidagi tartibda tuziladi:',
      '1. Demontaj va tayyorgarlik ishlari',
      '2. Elektr va santexnika montaji (yashirin tarmoqlar)',
      '3. Suvoq, styajka va yuzalarni tekislash',
      '4. Kafel, gidroizolyatsiya va shift konstruksiyalari',
      '5. Yakuniy pardozlash (bo‘yoq, oboy, parket/laminat, plintus)',
      '6. Chiqindi olib chiqish va transport xarajatlari',
      '',
      '*Tayyor smetani PDF qilib chiqarish uchun "Smeta generatori" bo‘limini oching.*',
    ].join('\n');
  }
  return [
    '**Demo rejim javobi (serverda jonli AI ulanmagan)**',
    '',
    'Hozir serverda Gemini API kaliti sozlanmagani sababli ushbu javob namunaviy (offline) rejimda ko‘rsatildi.',
    '',
    'Jonli AI yoqilgach, USTA AI sizning loyihalaringiz, ombor qoldig‘i va smetalaringiz asosida shaxsiy tahlil va hisob-kitoblar taqdim etadi.',
    '',
    '*Eslatma: Yuk ko‘taruvchi konstruksiyalar va xavfsizlikka ta’sir qiluvchi qurilish qarorlari malakali muhandis-konstruktor tekshiruvini talab qiladi.*',
  ].join('\n');
}

function renderFormattedText(content: string) {
  const lines = content.split('\n');
  return (
    <div className="space-y-1.5 text-sm leading-relaxed">
      {lines.map((line, i) => {
        if (!line.trim()) return <div key={i} className="h-1.5" />;
        const segments = line.split(/(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g);
        return (
          <p key={i}>
            {segments.map((seg, j) => {
              if (seg.startsWith('**') && seg.endsWith('**')) {
                return (
                  <strong key={j} className="font-semibold text-slate-900 dark:text-white">
                    {seg.slice(2, -2)}
                  </strong>
                );
              }
              if (seg.startsWith('`') && seg.endsWith('`')) {
                return (
                  <code
                    key={j}
                    className="px-1.5 py-0.5 rounded bg-slate-200/80 dark:bg-[#0B1221] font-mono text-xs text-blue-700 dark:text-blue-300"
                  >
                    {seg.slice(1, -1)}
                  </code>
                );
              }
              if (seg.startsWith('*') && seg.endsWith('*')) {
                return (
                  <em key={j} className="italic text-slate-600 dark:text-slate-300">
                    {seg.slice(1, -1)}
                  </em>
                );
              }
              return <React.Fragment key={j}>{seg}</React.Fragment>;
            })}
          </p>
        );
      })}
    </div>
  );
}

export function AiAssistantView() {
  const { db, addChatMessage, clearChatHistory, updateProject, notify } = useStore();
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [includeContext, setIncludeContext] = useState(true);
  const [serverConfigured, setServerConfigured] = useState<boolean | null>(null);
  const [demoModeEnabled, setDemoModeEnabled] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);
  const [targetProjectId, setTargetProjectId] = useState<string>(db.projects[0]?.id ?? '');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((res) => (res.ok ? res.json() : { configured: false }))
      .then((data: { configured?: boolean }) => {
        if (!active) return;
        const ok = Boolean(data.configured);
        setServerConfigured(ok);
        if (!ok) setDemoModeEnabled(true);
      })
      .catch(() => {
        if (!active) return;
        setServerConfigured(false);
        setDemoModeEnabled(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [db.chatHistory.length, loading]);

  const buildWorkspaceContext = () => {
    const activeProjects = db.projects
      .filter((p) => p.status !== 'Tugallandi')
      .map((p) => {
        const stages = p.stages ?? [];
        const pct =
          stages.length > 0
            ? Math.round(stages.reduce((s, st) => s + st.progress, 0) / stages.length)
            : 0;
        return `- ${p.title} (${p.status}, bajarilish: ${pct}%, shartnoma: ${formatUZS(p.contractAmount)}, muddat: ${p.expectedEndDate})`;
      })
      .join('\n');
    const recentReports = db.dailyReports
      .slice(0, 8)
      .map((r) => {
        const proj = db.projects.find((p) => p.id === r.projectId);
        return `- [${r.date}] ${proj?.title ?? 'Loyiha'} (${r.workerName}, ${r.hours} soat, ${r.status}): ${r.summary}${r.blockers ? ` | Muammo: ${r.blockers}` : ''}`;
      })
      .join('\n');
    const lowStock = db.materials
      .filter((m) => m.stock <= m.minStock)
      .map((m) => `- ${m.name}: ${m.stock} ${m.unit} (min: ${m.minStock})`)
      .join('\n');
    const income = db.transactions.filter((t) => t.type === 'tushum').reduce((a, b) => a + b.amount, 0);
    const expense = db.transactions.filter((t) => t.type === 'xarajat').reduce((a, b) => a + b.amount, 0);

    return [
      `Jami loyihalar: ${db.projects.length}, Mijozlar: ${db.customers.length}, Ishchilar: ${db.workers.length}`,
      `Moliyaviy xulosa: Tushum ${formatUZS(income)}, Xarajat ${formatUZS(expense)}, Foyda ${formatUZS(income - expense)}`,
      activeProjects ? `Faol loyihalar:\n${activeProjects}` : 'Faol loyihalar yo‘q.',
      recentReports ? `So‘nggi kunlik ish hisobotlari:\n${recentReports}` : 'Kunlik ish hisobotlari hali yo‘q.',
      lowStock ? `Kam qolgan materiallar:\n${lowStock}` : 'Kam qolgan materiallar yo‘q.',
    ].join('\n\n');
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || loading) return;

    setInput('');
    setErrorMsg('');
    addChatMessage({ role: 'user', content: text });

    if (serverConfigured === false && demoModeEnabled) {
      setLoading(true);
      window.setTimeout(() => {
        addChatMessage({
          role: 'assistant',
          content: buildDemoReply(text),
          isDemoMode: true,
        });
        setLoading(false);
      }, 450);
      return;
    }

    setLoading(true);
    try {
      const historyPayload = [
        ...db.chatHistory.slice(-10).map((m) => ({ role: m.role, content: m.content })),
        { role: 'user' as const, content: text },
      ];
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: historyPayload,
          context: includeContext ? buildWorkspaceContext() : '',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data?.error === 'API_KEY_MISSING') {
          setServerConfigured(false);
          setDemoModeEnabled(true);
          setErrorMsg(
            'Serverda jonli AI kaliti sozlanmagan. Quyidagi javob demo rejimida emas — qaytadan yuborish uchun Demo rejim faollashtirildi.'
          );
        } else {
          setErrorMsg(data?.message || 'USTA AI bilan bog‘lanishda xatolik yuz berdi.');
        }
        return;
      }

      addChatMessage({
        role: 'assistant',
        content: data.reply || 'Javob olinmadi.',
      });
    } catch {
      setErrorMsg('Tarmoq xatosi. Server ishlayotganini tekshiring.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5 flex flex-col h-[calc(100vh-8.5rem)] min-h-[540px]">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-3">
          <BrandLogo size="md" showText={false} />
          <div>
            <h2 className="text-xl font-semibold text-slate-900 dark:text-white flex items-center gap-2">
              USTA AI Yordamchi
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Qurilish hisob-kitoblari, smeta, rejalashtirish va atamalar bo‘yicha o‘zbek tilida yordamchi
            {serverConfigured === false && (
              <>
                {' · '}
                <span className="text-amber-600 dark:text-amber-400 font-medium">
                  Demo rejim (jonli API ulanmagan)
                </span>
              </>
            )}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={includeContext}
              onChange={(e) => setIncludeContext(e.target.checked)}
              className="rounded border-slate-300"
            />
            Loyiha ma’lumotlarini ulash
          </label>
          <button
            type="button"
            onClick={clearChatHistory}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-[#131E33]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Tozalash
          </button>
        </div>
      </div>

      {/* Structural Engineering Safety Notice */}
      <div className="shrink-0 flex items-start gap-2.5 px-4 py-3 rounded-lg border border-amber-500/30 bg-amber-500/5 text-xs text-slate-700 dark:text-amber-100/90 leading-relaxed">
        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
        <span>
          <strong>Muhim ogohlantirish:</strong> Yuk ko‘taruvchi konstruksiyalar (poydevor, kolonna, rigel, plita), seysmik mustahkamlik va xavfsizlikka ta’sir qiluvchi qurilish qarorlari uchun malakali muhandis-konstruktor maslahati majburiydir.
        </span>
      </div>

      {/* Messages Window */}
      <section className="flex-1 min-h-0 flex flex-col rounded-2xl border border-slate-200/80 dark:border-[#1E2C47] glass-panel overflow-hidden">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-5">
          {db.chatHistory.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex gap-2.5 ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                {!isUser && (
                  <div className="w-7 h-7 rounded-lg bg-cyan-500/12 border border-cyan-500/30 flex items-center justify-center shrink-0 mt-0.5">
                    <Bot className="w-3.5 h-3.5 text-cyan-500" />
                  </div>
                )}
                <div
                  className={`max-w-[88%] sm:max-w-[78%] rounded-2xl px-4 py-3 ${
                    isUser
                      ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-sm'
                      : 'bg-slate-100/90 dark:bg-[#111C31]/90 text-slate-800 dark:text-slate-100 border border-slate-200/80 dark:border-[#1E2C47]'
                  }`}
                >
                  {!isUser && (
                    <div className="mb-1.5 text-[11px] font-medium text-cyan-700 dark:text-[#D4A843]">
                      USTA AI {msg.isDemoMode ? '· Demo rejim javobi' : ''}
                    </div>
                  )}
                  {isUser ? (
                    <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.content}</p>
                  ) : (
                    <>
                      {renderFormattedText(msg.content)}
                      {db.projects.length > 0 && msg.id !== 'msg_welcome' && (
                        <div className="mt-2.5 pt-2 border-t border-slate-200/70 dark:border-[#1E2C47] flex justify-end">
                          <button
                            type="button"
                            onClick={() => {
                              setReviewMsg(msg.content);
                              if (!targetProjectId) setTargetProjectId(db.projects[0]?.id ?? '');
                            }}
                            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-cyan-600 dark:text-cyan-400 hover:underline"
                          >
                            <FilePlus2 className="w-3 h-3" />
                            Ko‘rib chiqib loyihaga qayd qilish
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-2.5 justify-start">
              <div className="w-7 h-7 rounded-lg bg-cyan-500/12 border border-cyan-500/30 flex items-center justify-center shrink-0">
                <Bot className="w-3.5 h-3.5 text-cyan-500" />
              </div>
              <div className="rounded-2xl px-4 py-3 bg-slate-100/90 dark:bg-[#111C31]/90 border border-slate-200/80 dark:border-[#1E2C47] flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4A843] typing-dot" />
                </span>
                <span>USTA AI javob tayyorlamoqda...</span>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-4 py-2.5 text-xs text-red-600 dark:text-red-300">
              {errorMsg}
            </div>
          )}

          {reviewMsg && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 space-y-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  AI tavsiyasini tasdiqlab loyiha qaydnomasiga saqlash
                </p>
                <button
                  type="button"
                  onClick={() => setReviewMsg(null)}
                  className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
                >
                  Bekor
                </button>
              </div>
              <p className="text-slate-600 dark:text-slate-300">
                Hech qanday moliyaviy yoki loyiha yozuvi avtomatik o‘zgarmaydi — faqat siz tasdiqlaganingizdan so‘ng qayd sifatida qo‘shiladi.
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={targetProjectId}
                  onChange={(e) => setTargetProjectId(e.target.value)}
                  className="flex-1 min-w-[200px] px-3 py-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-xs"
                >
                  {db.projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => {
                    const proj = db.projects.find((p) => p.id === targetProjectId);
                    if (!proj) return;
                    updateProject(proj.id, {
                      notes: [
                        {
                          id: generateId('note'),
                          text: `[AI xulosa] ${reviewMsg.replace(/\*\*/g, '').slice(0, 600)}`,
                          createdAt: todayISO(),
                        },
                        ...proj.notes,
                      ],
                    });
                    setReviewMsg(null);
                    notify(`AI xulosasi "${proj.title}" loyihasiga qayd qilindi`);
                  }}
                  className="px-4 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-medium shrink-0"
                >
                  Tasdiqlab saqlash
                </button>
              </div>
            </div>
          )}

          <div ref={endRef} />
        </div>

        {/* Quick Prompts */}
        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-[#1E2C47]/80 flex items-center gap-2 overflow-x-auto">
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => void sendMessage(q)}
              className="px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#131E33] hover:bg-blue-600/10 text-xs text-slate-700 dark:text-slate-300 whitespace-nowrap shrink-0 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {/* Input Composer */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage();
          }}
          className="p-3 sm:p-4 border-t border-slate-200 dark:border-[#1E2C47] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Savolingizni o‘zbek tilida yozing..."
            disabled={loading}
            className="flex-1 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100 focus:outline-2 focus:outline-blue-500"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium shrink-0 transition-colors"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Yuborish</span>
          </button>
        </form>
      </section>
    </div>
  );
}
