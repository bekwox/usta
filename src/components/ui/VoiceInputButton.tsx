import React from 'react';
import { Mic, MicOff } from 'lucide-react';
import { useVoiceInput } from '../../hooks/useVoiceInput';

interface VoiceInputButtonProps {
  onTranscript: (text: string) => void;
  title?: string;
}

export function VoiceInputButton({
  onTranscript,
  title = 'O‘zbek tilida ovoz bilan kiritish',
}: VoiceInputButtonProps) {
  const { supported, listening, error, toggle } = useVoiceInput(onTranscript);

  if (!supported) {
    return null;
  }

  return (
    <button
      type="button"
      onClick={toggle}
      title={error || title}
      aria-label={listening ? 'Ovoz yozishni to‘xtatish' : title}
      className={`p-2 rounded-lg border transition-colors shrink-0 ${
        listening
          ? 'bg-red-600 border-red-600 text-white'
          : 'border-slate-300 dark:border-[#1E2C47] text-slate-600 dark:text-cyan-400 hover:bg-slate-100 dark:hover:bg-[#131E33]'
      }`}
    >
      {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
    </button>
  );
}
