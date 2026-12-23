import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

const ALLOWED_IMAGE_MIME = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_IMAGE_BASE64_LENGTH = 7_500_000; // ~5.5 MB decoded

function getAiClient() {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

function getTelegramConfig() {
  const token = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
  const chatId = process.env.TELEGRAM_CHAT_ID?.trim() || '';
  if (!token || !chatId) return null;
  return { token, chatId };
}

const USTA_SYSTEM_INSTRUCTION = `Siz — "USTA PRO AI" qurilish va ta'mirlash boshqaruv tizimining o'zbek tilidagi professional yordamchisi (USTA AI).

Vazifalaringiz:
1. Faqat ravon, tushunarli va professional o'zbek tilida (lotin yozuvida) javob bering.
2. Qurilish hisob-kitoblari (pol, devor, shift, kafel, bo'yoq, suvoq, oboy, laminat, beton hajmi) bo'yicha aniq formula, taxminiy sarf va zaxira (otxod %) bilan tushuntiring.
3. Smeta tayyorlash, ish bosqichlarini rejalashtirish, material ro'yxatini tuzish va qurilish atamalarini sodda izohlashda yordam bering.
4. Agar foydalanuvchi loyihalar, ombor yoki moliyaviy kontekst yuborgan bo'lsa, o'sha real raqamlarga tayangan holda tartibli tahlil va tavsiya bering.
5. Xavfsizlik qoidasi (MAJBURIY): Yuk ko'taruvchi konstruksiyalar (kolonna, rigel, poydevor, plita, tom fermalari), seysmik mustahkamlik, armatura kesimi va xavfsizlikka ta'sir qiluvchi muhandislik qarorlari bo'yicha javob berganingizda doimo malakali muhandis-konstruktor yoki litsenziyalangan mutaxassis tekshiruvi zarurligini aniq eslating.
6. Javobingizni aniq sarlavhalar, qisqa bandlar va o'lchov birliklari (m², m³, kg, l, dona, so'm) bilan tartibli yozing. Hisob-kitoblar taxminiy ekanligini va joyidagi o'lchov hamda material pasportiga qarab o'zgarishini qisqacha qayd eting.`;

const PHOTO_VISION_INSTRUCTION = `Siz — qurilish va ta'mirlash obyektlari suratlarini tahlil qiluvchi mutaxassis AI yordamchisiz.
MUHIM QOIDALAR:
1. Faqat o'zbek tilida (lotin yozuvida) javob bering.
2. Suratdan HECH QACHON aniq metr, sm, m² yoki hajm o'lchamlarini to'qib chiqarmang!
3. Ko'rinib turgan xususiyatlarni (visual observations) joyida o'lchash/tekshirish kerak bo'lgan jihatlardan (needs verification) aniq ajrating.
4. Ko'zga ko'rinadigan nuqsonlar, yuzalar, materiallar va xavfsizlik belgilari haqida ehtiyotkorona, obyektiv xulosa yozing.
5. Agar yoriqlar, namlik, konstruksiya yoki elektr tarmoqlariga oid muammolar ko'rinsa, malakali mutaxassis (muhandis-konstruktor yoki elektrik) tekshiruvini tavsiya qiling.`;

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/ai/status', (_req, res) => {
    const ai = getAiClient();
    res.json({ configured: Boolean(ai), visionSupported: Boolean(ai) });
  });

  app.post('/api/ai/chat', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Serverda GEMINI_API_KEY sozlanmagan. Demo rejimidan foydalanishingiz mumkin.',
      });
      return;
    }

    const body = req.body ?? {};
    const messages = Array.isArray(body.messages) ? body.messages : [];
    const contextText = typeof body.context === 'string' ? body.context.slice(0, 6000) : '';

    if (messages.length === 0) {
      res.status(400).json({ error: 'INVALID_REQUEST', message: 'Xabar matni bo‘sh bo‘lishi mumkin emas.' });
      return;
    }

    const recentMessages: Array<{ role?: string; content?: string }> = messages.slice(-12);
    const formattedHistory = recentMessages
      .map((m) => {
        const role = m && m.role === 'assistant' ? 'USTA AI' : 'Foydalanuvchi';
        const content = typeof m?.content === 'string' ? m.content.trim().slice(0, 4000) : '';
        return content ? `${role}: ${content}` : '';
      })
      .filter(Boolean)
      .join('\n\n');

    const promptParts: string[] = [];
    if (contextText) {
      promptParts.push(`Joriy platforma ma'lumotlari (kontekst):\n${contextText}`);
    }
    promptParts.push(`Suhbat tarixi va so'nggi savol:\n${formattedHistory}\n\nIltimos, oxirgi foydalanuvchi savoliga o'zbek tilida javob bering.`);

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: USTA_SYSTEM_INSTRUCTION,
        input: promptParts.join('\n\n---\n\n'),
        store: false,
      });

      const reply = interaction.output_text?.trim();
      if (!reply) {
        res.status(502).json({
          error: 'EMPTY_RESPONSE',
          message: 'Modeldan bo‘sh javob qaytdi. Iltimos, qayta urinib ko‘ring.',
        });
        return;
      }

      res.json({ reply, model: 'gemini-helium' });
    } catch (err) {
      const statusCode =
        typeof err === 'object' && err !== null && 'status' in err && typeof err.status === 'number'
          ? err.status
          : 500;
      const errMessage = err instanceof Error ? err.message : 'Kutilmagan server xatosi';
      console.error('[USTA AI] Gemini error:', errMessage);

      if (statusCode === 429 || errMessage.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'RESOURCE_EXHAUSTED',
          message: 'So‘rovlar limiti tugagan. Birozdan so‘ng qayta urinib ko‘ring.',
        });
        return;
      }

      if (statusCode === 400 || statusCode === 403 || errMessage.includes('API_KEY_INVALID') || errMessage.includes('PERMISSION_DENIED')) {
        res.status(statusCode).json({
          error: 'API_KEY_ERROR',
          message: 'Gemini API kaliti yaroqsiz yoki ruxsat berilmagan. Settings > Secrets bo‘limini tekshiring.',
        });
        return;
      }

      res.status(500).json({
        error: 'AI_REQUEST_FAILED',
        message: 'AI xizmati bilan bog‘lanishda xatolik yuz berdi.',
      });
    }
  });

  // Multimodal Gemini Vision endpoint for AI Photo Analysis
  app.post('/api/ai/analyze-photo', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        error: 'API_KEY_MISSING',
        message: 'Serverda GEMINI_API_KEY sozlanmagan. Demo tahlildan foydalanishingiz mumkin.',
      });
      return;
    }

    const body = req.body ?? {};
    const mimeType = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
    const rawBase64 = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const userNote = typeof body.note === 'string' ? body.note.trim().slice(0, 600) : '';

    if (!ALLOWED_IMAGE_MIME.has(mimeType)) {
      res.status(400).json({
        error: 'INVALID_MIME',
        message: 'Faqat JPEG, PNG yoki WebP rasmlar qabul qilinadi.',
      });
      return;
    }

    const base64Data = rawBase64.includes(',') ? rawBase64.split(',').pop() || '' : rawBase64;
    if (!base64Data || base64Data.length > MAX_IMAGE_BASE64_LENGTH) {
      res.status(400).json({
        error: 'INVALID_IMAGE_SIZE',
        message: 'Rasm bo‘sh yoki hajmi juda katta (maksimum 5 MB).',
      });
      return;
    }

    const promptText = [
      'Ushbu xona yoki qurilish obyekti suratini sinchiklab tahlil qiling.',
      userNote ? `Foydalanuvchi izohi: ${userNote}` : '',
      'Hech qanday aniq metr yoki m² o‘lchamlarini o‘zingizdan to‘qib yozmang!',
      'Quyidagi JSON formatida qat’iy javob qaytaring.',
    ]
      .filter(Boolean)
      .join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: PHOTO_VISION_INSTRUCTION,
        store: false,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: promptText,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              summary: {
                type: 'string',
                description: 'Surat bo‘yicha qisqa umumiy kuzatuv (o‘lchamlarsiz).',
              },
              roomType: {
                type: 'string',
                description: 'Taxminiy xona yoki obyekt turi (masalan: yashash xonasi, hammom, oshxona).',
              },
              visibleFeatures: {
                type: 'array',
                items: { type: 'string' },
                description: 'Suratda aniq ko‘rinib turgan sirtlar, materiallar, deraza/eshik va holatlar.',
              },
              suggestedTasks: {
                type: 'array',
                items: { type: 'string' },
                description: 'Tavsiya etiladigan ta’mirlash yoki tayyorgarlik ishlari ro‘yxati.',
              },
              verificationNeeded: {
                type: 'array',
                items: { type: 'string' },
                description: 'Joyida o‘lchash yoki mutaxassis tekshirishi shart bo‘lgan jihatlar (o‘lchamlar, namlik, simlar, konstruksiya).',
              },
              safetyNote: {
                type: 'string',
                description: 'Xavfsizlik yoki muhandislik tekshiruvi bo‘yicha eslatma.',
              },
            },
            required: ['summary', 'roomType', 'visibleFeatures', 'suggestedTasks', 'verificationNeeded', 'safetyNote'],
          },
        },
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({
          error: 'EMPTY_RESPONSE',
          message: 'Modeldan tahlil natijasi qaytmadi.',
        });
        return;
      }

      const parsed = JSON.parse(rawJson);
      res.json({ analysis: parsed, model: 'gemini-helium' });
    } catch (err) {
      const errMessage = err instanceof Error ? err.message : 'Vision tahlil xatosi';
      console.error('[USTA AI Vision] Error:', errMessage);
      res.status(500).json({
        error: 'VISION_ANALYSIS_FAILED',
        message: 'Rasmni tahlil qilishda xatolik yuz berdi. Qayta urinib ko‘ring.',
      });
    }
  });

  // Server-side Telegram notification status (never exposes token)
  app.get('/api/telegram/status', (_req, res) => {
    const cfg = getTelegramConfig();
    res.json({ configured: Boolean(cfg) });
  });

  // Server-side Telegram notification sender
  app.post('/api/telegram/notify', async (req, res) => {
    const cfg = getTelegramConfig();
    if (!cfg) {
      res.status(503).json({
        error: 'TELEGRAM_NOT_CONFIGURED',
        message: 'Serverda TELEGRAM_BOT_TOKEN va TELEGRAM_CHAT_ID sozlanmagan.',
      });
      return;
    }

    const body = req.body ?? {};
    const title = typeof body.title === 'string' ? body.title.trim().slice(0, 120) : 'USTA PRO AI xabari';
    const message = typeof body.message === 'string' ? body.message.trim().slice(0, 1500) : '';

    if (!message) {
      res.status(400).json({ error: 'INVALID_MESSAGE', message: 'Xabar matni bo‘sh.' });
      return;
    }

    const text = `${title}\n\n${message}`;
    try {
      const tgUrl = `https://api.telegram.org/bot${cfg.token}/sendMessage`;
      const tgRes = await fetch(tgUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cfg.chatId,
          text,
          disable_web_page_preview: true,
        }),
      });

      if (!tgRes.ok) {
        res.status(502).json({
          error: 'TELEGRAM_API_ERROR',
          message: 'Telegram API xabarni qabul qilmadi. Bot token va chat ID ni tekshiring.',
        });
        return;
      }

      res.json({ sent: true });
    } catch {
      res.status(502).json({
        error: 'TELEGRAM_NETWORK_ERROR',
        message: 'Telegram serveri bilan bog‘lanib bo‘lmadi.',
      });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build not found');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`USTA PRO AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
