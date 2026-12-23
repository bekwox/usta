import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bot,
  Send,
  ShieldAlert,
} from 'lucide-react';
import type {
  MarketplaceProduct,
  ShoppingListItem,
  SupplierRecord,
} from '../../types';
import { formatUZS } from '../../utils/format';
import { isPriceOutdated } from '../../utils/smartEstimatorEngine';

interface AssistantMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
}

const QUICK_PROMPTS = [
  'Katalogdagi eng arzon tasdiqlangan sement qaysi?',
  'Suvoq uchun qaysi mahsulotlar orasidan tanlaganim ma’qul?',
  'Qaysi materiallarning narxi eskirgan yoki tekshirilmagan?',
  'Xarid ro‘yxatimdagi qoldiq va reja holatini izohla',
  'Kafel va keramogranit uchun qanday kley mos keladi?',
];

interface MaterialAssistantTabProps {
  products: MarketplaceProduct[];
  suppliers: SupplierRecord[];
  shoppingList: ShoppingListItem[];
}

export function MaterialAssistantTab({
  products,
  suppliers,
  shoppingList,
}: MaterialAssistantTabProps) {
  const [aiConfigured, setAiConfigured] = useState<boolean | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      content:
        'Assalomu alaykum! Men **Materiallar bozori AI yordamchisi**man. Sizning katalogingizdagi mahsulotlar, narxlar, yetkazib beruvchilar va xarid ro‘yxati asosida savollaringizga javob beraman.\n\n*Muhim: Men faqat tizimdagi real ma’lumotlarga tayanaman va mavjud bo‘lmagan narx, qoldiq yoki do‘konlarni to‘qib chiqarmayman.*',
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

  const buildMarketplaceContext = () => {
    const productLines = products
      .slice(0, 30)
      .map((p) => {
        const outdated = isPriceOutdated(p.updatedAt, 30) ? 'ESKIRGAN' : 'dolzarb';
        return `- ${p.name} | brend: ${p.brand} | spets: ${p.specification} | narx: ${formatUZS(p.price)} / ${p.packageUnitLabel} | yetkazish: ${formatUZS(p.deliveryCost)} | yetkazuvchi: ${p.supplierName} | holat: ${p.availability} | ${p.verificationStatus} (${outdated}, ${p.updatedAt})`;
      })
      .join('\n');

    const supplierLines = suppliers
      .slice(0, 15)
      .map(
        (s) =>
          `- ${s.name} (${s.region}, ${s.verified ? 'tasdiqlangan' : 'tasdiqlanmagan'}) · tel: ${s.phone}`
      )
      .join('\n');

    const shopLines =
      shoppingList.length === 0
        ? 'Xarid ro‘yxati bo‘sh.'
        : shoppingList
            .slice(0, 20)
            .map(
              (i) =>
                `- ${i.materialName}: reja ${i.plannedQuantity} ${i.unit}, olingan ${i.purchasedQuantity} ${i.unit}, holat: ${i.deliveryStatus}, reja narx: ${formatUZS(i.plannedUnitPrice)}, haqiqiy: ${formatUZS(i.purchasePrice)}`
            )
            .join('\n');

    return [
      'QAT’IY QOIDA: Quyidagi katalog, yetkazib beruvchilar va xarid ro‘yxatidagi ma’lumotlardan tashqarida hech qanday narx, mavjudlik, chegirma yoki do‘kon nomini o‘ylab topma. Agar so‘ralgan ma’lumot ro‘yxatda yo‘q bo‘lsa, ochiqcha "katalogda bu ma’lumot yo‘q" deb yoz. O‘zbek tilida qisqa va aniq javob ber.',
      `MAHSULOTLAR KATALOGI (${products.length} ta):\n${productLines}`,
      `YETKAZIB BERUVCHILAR (${suppliers.length} ta):\n${supplierLines}`,
      `XARID RO‘YXATI (${shoppingList.length} ta):\n${shopLines}`,
    ].join('\n\n');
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
          context: buildMarketplaceContext(),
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
      {/* Safety notice */}
      <div className="rounded-xl border border-cyan-500/35 bg-cyan-500/10 p-4 flex items-start gap-3 text-xs text-cyan-800 dark:text-cyan-200">
        <ShieldAlert className="w-4 h-4 text-cyan-500 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Real katalogga tayangan AI yordamchi</p>
          <p>
            Yordamchi faqat tizimingizdagi mahsulotlar, yetkazib beruvchilar va xarid ro‘yxatiga asoslanib javob beradi. Jonli bozor narxlarini sotuvchidan xarid oldidan qayta tasdiqlang.
          </p>
        </div>
      </div>

      {aiConfigured === false && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 flex items-center gap-2.5 text-xs text-amber-800 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
          <span>
            AI xizmati sozlanmagan (GEMINI_API_KEY topilmadi). Kalit kiritilgach, bu yordamchi real rejimda ishlaydi.
          </span>
        </div>
      )}

      {/* Chat panel */}
      <div className="rounded-xl border border-slate-200 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] overflow-hidden flex flex-col min-h-[420px]">
        <div className="flex-1 p-5 space-y-4 overflow-y-auto max-h-[520px]">
          {messages.map((m) => (
            <div
              key={m.id}
              className={`flex gap-3 ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {m.role === 'assistant' && (
                <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
                  <Bot className="w-4 h-4 text-cyan-400" />
                </div>
              )}
              <div
                className={`max-w-[85%] rounded-xl px-4 py-3 text-sm whitespace-pre-wrap leading-relaxed ${
                  m.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 dark:bg-[#131E33] text-slate-800 dark:text-slate-100 border border-slate-200 dark:border-[#1E2C47]'
                }`}
              >
                {m.content}
              </div>
            </div>
          ))}
          {loading && (
            <div className="flex items-center gap-2.5 text-xs text-slate-500 dark:text-slate-400">
              <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0">
                <Bot className="w-4 h-4 text-cyan-400" />
              </div>
              <div className="rounded-xl px-4 py-2.5 bg-slate-100 dark:bg-[#111C31] border border-slate-200 dark:border-[#1E2C47] flex items-center gap-2">
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 typing-dot" />
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D4A843] typing-dot" />
                </span>
                <span>Katalog tahlil qilinmoqda...</span>
              </div>
            </div>
          )}
        </div>

        {/* Quick prompts */}
        <div className="px-4 py-2.5 border-t border-slate-100 dark:border-[#1E2C47] bg-slate-50/70 dark:bg-[#0B1221]/60 flex flex-wrap gap-1.5">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={loading}
              onClick={() => void askAssistant(prompt)}
              className="px-2.5 py-1 rounded-md border border-slate-300 dark:border-[#1E2C47] bg-white dark:bg-[#0F172A] text-[11px] text-slate-700 dark:text-slate-300 hover:border-cyan-500/50 hover:text-cyan-500 transition-colors disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void askAssistant(input);
          }}
          className="p-3 border-t border-slate-200 dark:border-[#1E2C47] flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Material, narx, qadoq yoki yetkazuvchi haqida so‘rang..."
            className="flex-1 px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] bg-slate-50 dark:bg-[#0B1221] text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-cyan-500/40"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-medium shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">Yuborish</span>
          </button>
        </form>
      </div>
    </div>
  );
}
