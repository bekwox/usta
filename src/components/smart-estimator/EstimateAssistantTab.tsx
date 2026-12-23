import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Loader2,
  NotebookPen,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type { SmartHouseEstimate } from '../../types';
import type { ComputedHouseReport } from '../../utils/smartEstimatorEngine';
import { formatNumber, formatUZS } from '../../utils/format';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'Material hisob-kitoblarini tushuntirib ber',
  'Qaysi miqdorlarni joyida qayta tekshirish kerak?',
  'Smetada qaysi ma’lumotlar yetishmayapti?',
  'Asosiy materiallar o‘rtasidagi farqlarni izohla',
  'Ta’mirlash ishlarini bosqichma-bosqich tartibla',
];

interface EstimateAssistantTabProps {
  draft: SmartHouseEstimate;
  report: ComputedHouseReport;
  onAppendNote: (noteText: string) => void;
}

export function EstimateAssistantTab({
  draft,
  report,
  onAppendNote,
}: EstimateAssistantTabProps) {
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Assalomu alaykum! Men smeta tahlilchiman. Joriy uy smetangizdagi formulalar, yetishmayotgan ma’lumotlar, tekshirish zarur bo‘lgan miqdorlar va materiallar farqini tushuntirib beraman.\n\nEslatma: Men hech qanday raqamni avtomatik o‘zgartirmayman — barcha tavsiyalar siz ko‘rib chiqishingiz uchun taqdim etiladi.',
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    fetch('/api/ai/status')
      .then((r) => r.json())
      .then((data) => {
        if (active) setAiConfigured(Boolean(data?.configured));
      })
      .catch(() => {
        if (active) setAiConfigured(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const buildEstimateContext = () => {
    const matLines = report.materials
      .slice(0, 25)
      .map(
        (m) =>
          `- ${m.name} (${m.brand}): sof ${formatNumber(m.netQuantity, 1)} ${m.unit}, zaxira ${m.wastePercent}%, jami ${formatNumber(m.totalQuantity, 1)} ${m.unit}, summa ${formatUZS(m.totalCost)}, formula: ${m.formula}`
      )
      .join('\n');

    return [
      `Loyiha: ${draft.property.projectName || 'Nomsiz'} (${draft.property.propertyType})`,
      `Manzil: ${draft.property.address || 'kiritilmagan'}`,
      `Xonalar soni: ${draft.rooms.length}, Pol maydoni: ${formatNumber(report.totals.floorArea, 1)} m², Devor (sof): ${formatNumber(report.totals.wallArea, 1)} m², Shift: ${formatNumber(report.totals.ceilingArea, 1)} m²`,
      `Tanlangan ishlar: ${draft.selectedWorks.join(', ') || 'yo‘q'}`,
      `Ogohlantirishlar: ${report.warnings.join('; ') || 'yo‘q'}`,
      `Materiallar jami: ${formatUZS(report.summary.totalMaterialCost)}, Usta haqi: ${formatUZS(report.summary.totalLaborCost)}, Umumiy summa: ${formatUZS(report.summary.grandTotal)}`,
      `Asosiy materiallar:\n${matLines}`,
    ].join('\n');
  };

  const askAssistant = async (text: string) => {
    const q = text.trim();
    if (!q || loading) return;

    const userMsg: AssistantMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: q,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          context: buildEstimateContext(),
          messages: nextHistory.map((m) => ({ role: m.role, content: m.content })),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { message?: string; reply?: string };
      if (!res.ok) {
        setMessages((prev) => [
          ...prev,
          {
            id: `e_${Date.now()}`,
            role: 'assistant',
            content:
              data?.message ||
              'AI xizmati bilan bog‘lanib bo‘lmadi. Serverdagi GEMINI_API_KEY sozlamasini tekshiring.',
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          {
            id: `a_${Date.now()}`,
            role: 'assistant',
            content: data.reply || 'Javob olinmadi.',
          },
        ]);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          content: 'Tarmoq xatosi yuz berdi. Qayta urinib ko‘ring.',
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Safety & Mode Notice */}
      <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 flex items-start gap-3 text-xs text-cyan-800 dark:text-cyan-200">
        <ShieldAlert className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">AI smeta maslahatchisi (ko‘rib chiqish rejimi)</p>
          <p>
            Gemini assistant hech qachon smeta miqdorlari yoki narxlarini yashirincha o‘zgartirmaydi. Konstruksiya, yuk ko‘taruvchi devor va elektr xavfsizligi bo‘yicha qarorlarni malakali mutaxassis tasdiqlashi shart.
          </p>
        </div>
      </div>

      {aiConfigured === false && (
        <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 p-3.5 text-xs text-amber-800 dark:text-amber-200 flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            Serverda <strong className="font-mono">GEMINI_API_KEY</strong> sozlanmagan. Jonli javob olish uchun AI Studio Secrets bo‘limida kalitni sozlang.
          </span>
        </div>
      )}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-2">
        {QUICK_PROMPTS.map((p) => (
          <button
            key={p}
            type="button"
            disabled={loading}
            onClick={() => void askAssistant(p)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-500/60 hover:text-cyan-600 dark:hover:text-cyan-300 disabled:opacity-50"
          >
            {p}
          </button>
        ))}
      </div>

      {/* Chat Area */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden flex flex-col">
        <div className="p-4 sm:p-5 space-y-4 max-h-[420px] overflow-y-auto">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed whitespace-pre-wrap ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#0B1221] border border-slate-200 dark:border-[#1E2C47] text-slate-900 dark:text-slate-100'
                }`}
              >
                {m.role === 'assistant' && (
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-cyan-600 dark:text-cyan-400">
                      <Bot className="w-3.5 h-3.5" />
                      USTA AI Tahlil
                    </span>
                    {m.id !== 'welcome' && (
                      <button
                        type="button"
                        onClick={() => onAppendNote(m.content.slice(0, 600))}
                        className="inline-flex items-center gap-1 text-[10px] font-medium text-slate-500 hover:text-blue-500"
                        title="Ko‘rib chiqqandan so‘ng smeta izohiga qo‘shish"
                      >
                        <NotebookPen className="w-3 h-3" />
                        Izohga qo‘shish
                      </button>
                    )}
                  </div>
                )}
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin text-cyan-500" />
              Smeta ma’lumotlari tahlil qilinmoqda...
            </div>
          )}
        </div>

        <form
          onSubmit={(e: React.FormEvent) => {
            e.preventDefault();
            void askAssistant(input);
          }}
          className="border-t border-slate-200 dark:border-[#1E2C47] p-3 flex gap-2 bg-slate-50/70 dark:bg-[#0B1221]"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Smeta, formula yoki material haqida savol bering..."
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-sm"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium shrink-0"
          >
            <Send className="w-4 h-4" />
            Yuborish
          </button>
        </form>
      </div>
    </div>
  );
}
