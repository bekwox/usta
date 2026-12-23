import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { Modal } from './Modal';

export function PWAInstallButton({ compact = false }: { compact?: boolean }) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [iosGuideOpen, setIosGuideOpen] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-700 dark:text-cyan-300 font-medium transition-colors whitespace-nowrap shrink-0 ${
          compact ? 'px-2.5 py-2 text-xs' : 'px-3.5 py-2 text-sm'
        }`}
      >
        <Download className="w-4 h-4 shrink-0" />
        <span className={compact ? 'hidden sm:inline' : ''}>Ilovani o‘rnatish</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setIosGuideOpen(true)}
          className={`inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 dark:border-[#1E2C47] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-[#131E33] font-medium transition-colors whitespace-nowrap shrink-0 ${
            compact ? 'px-2.5 py-2 text-xs' : 'px-3.5 py-2 text-sm'
          }`}
        >
          <Download className="w-4 h-4 shrink-0" />
          <span className={compact ? 'hidden sm:inline' : ''}>iPhone ga o‘rnatish</span>
        </button>

        <Modal
          open={iosGuideOpen}
          onClose={() => setIosGuideOpen(false)}
          title="iPhone / iPad ga o‘rnatish"
          maxWidthClass="max-w-sm"
        >
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>1. Safari pastki panelidagi <strong>Ulashish (Share)</strong> tugmasini bosing.</p>
            <p>2. Ro‘yxatdan <strong>Bosh ekranga qo‘shish (Add to Home Screen)</strong> bandini tanlang.</p>
            <p>3. Yuqori burchakdagi <strong>Qo‘shish (Add)</strong> tugmasini bosing.</p>
          </div>
          <button
            type="button"
            onClick={() => setIosGuideOpen(false)}
            className="mt-5 w-full py-2 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700"
          >
            Tushunarli
          </button>
        </Modal>
      </>
    );
  }

  return null;
}
