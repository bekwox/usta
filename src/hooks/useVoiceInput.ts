import { useCallback, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
}

interface SpeechRecognitionResultLike {
  0: SpeechRecognitionAlternativeLike;
  isFinal: boolean;
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error?: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechCtor = new () => SpeechRecognitionLike;

function getSpeechCtor(): SpeechCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: SpeechCtor;
    webkitSpeechRecognition?: SpeechCtor;
  };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

export function useVoiceInput(onTranscript: (text: string) => void) {
  const [listening, setListening] = useState(false);
  const [error, setError] = useState('');
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const supported = getSpeechCtor() !== null;

  const stop = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  const start = useCallback(() => {
    setError('');
    const Ctor = getSpeechCtor();
    if (!Ctor) {
      setError('Ushbu brauzer ovozli kiritishni qo‘llab-quvvatlamaydi. Matn orqali yozing.');
      return;
    }

    try {
      const rec = new Ctor();
      rec.lang = 'uz-UZ';
      rec.continuous = false;
      rec.interimResults = false;

      rec.onresult = (event) => {
        const lastIdx = event.results.length - 1;
        const transcript = event.results[lastIdx]?.[0]?.transcript?.trim();
        if (transcript) {
          onTranscript(transcript);
        }
      };

      rec.onerror = (ev) => {
        if (ev.error === 'not-allowed') {
          setError('Mikrofondan foydalanishga ruxsat berilmagan.');
        } else if (ev.error === 'no-speech') {
          setError('Ovoz eshitilmadi. Qayta urinib ko‘ring.');
        } else {
          setError('Ovozni aniqlab bo‘lmadi. Matn orqali kiriting.');
        }
        setListening(false);
      };

      rec.onend = () => {
        setListening(false);
      };

      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setError('Ovozli yordamchini ishga tushirib bo‘lmadi.');
      setListening(false);
    }
  }, [onTranscript]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  return { supported, listening, error, toggle, stop, clearError: () => setError('') };
}
