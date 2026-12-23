import React, { useState } from 'react';

export const BRAND_LOGO_SRC = '/assets/aistudio/image_708d5278.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

const SIZE_MAP = {
  sm: 'w-8 h-8 rounded-lg',
  md: 'w-9 h-9 rounded-xl',
  lg: 'w-12 h-12 rounded-xl',
  xl: 'w-16 h-16 rounded-2xl',
};

export function BrandLogo({
  size = 'md',
  showText = true,
  subtitle,
  className = '',
}: BrandLogoProps) {
  const [imgError, setImgError] = useState(false);

  return (
    <div className={`inline-flex items-center gap-3 min-w-0 ${className}`}>
      <div
        className={`${SIZE_MAP[size]} shrink-0 overflow-hidden ring-1 ring-[#D4A843]/45 bg-[#081226] shadow-md shadow-black/25 flex items-center justify-center`}
      >
        {imgError ? (
          <svg
            viewBox="0 0 32 32"
            fill="none"
            className="w-full h-full p-1"
            aria-hidden="true"
          >
            <path
              d="M6 25V13L16 6.5L26 13V25"
              stroke="#D4A843"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M12.5 25V18H19.5V25"
              stroke="#94A3B8"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="16" cy="13.5" r="2" fill="#D4A843" />
          </svg>
        ) : (
          <img
            src={BRAND_LOGO_SRC}
            alt="USTA PRO AI logotipi"
            referrerPolicy="no-referrer"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover scale-[1.12]"
          />
        )}
      </div>

      {showText && (
        <div className="min-w-0 leading-tight">
          <span className="text-[15px] font-bold tracking-tight text-slate-900 dark:text-white whitespace-nowrap block">
            USTA PRO{' '}
            <span className="text-[#B88B28] dark:text-[#D4A843]">AI</span>
          </span>
          {subtitle && (
            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block mt-0.5">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
