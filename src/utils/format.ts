import type { UserSettings } from '../types';

export const UZ_MONTHS_SHORT = [
  'Yan',
  'Fev',
  'Mar',
  'Apr',
  'May',
  'Iyun',
  'Iyul',
  'Avg',
  'Sen',
  'Okt',
  'Noy',
  'Dek',
];

export const UZ_MONTHS_FULL = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

export const UZ_WEEKDAYS_SHORT = ['Du', 'Se', 'Ch', 'Pa', 'Ju', 'Sh', 'Ya'];

export function formatUZS(amount: number, compact = false): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (compact) {
    const abs = Math.abs(safe);
    const sign = safe < 0 ? '-' : '';
    if (abs >= 1_000_000_000) {
      return `${sign}${(abs / 1_000_000_000).toFixed(2).replace(/\.00$/, '')} mlrd so‘m`;
    }
    if (abs >= 1_000_000) {
      return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} mln so‘m`;
    }
    if (abs >= 1_000) {
      return `${sign}${Math.round(abs / 1_000)} ming so‘m`;
    }
  }
  const rounded = Math.round(safe);
  const formatted = rounded
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${formatted} so‘m`;
}

export function formatNumber(value: number, decimals = 2): string {
  const safe = Number.isFinite(value) ? value : 0;
  const fixed = Number(safe.toFixed(decimals));
  const [intPart, decPart] = fixed.toString().split('.');
  const formattedInt = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return decPart ? `${formattedInt}.${decPart}` : formattedInt;
}

export function formatUzDate(
  isoDate: string,
  format: UserSettings['dateFormat'] = 'DD.MM.YYYY'
): string {
  if (!isoDate) return '—';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate);
  if (!match) return isoDate;
  const [, y, m, d] = match;
  const monthIdx = Math.max(0, Math.min(11, parseInt(m, 10) - 1));
  if (format === 'YYYY-MM-DD') return `${y}-${m}-${d}`;
  if (format === 'DD MMM YYYY') return `${parseInt(d, 10)} ${UZ_MONTHS_SHORT[monthIdx]} ${y}`;
  return `${d}.${m}.${y}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysISO(baseISO: string, days: number): string {
  const dt = new Date(`${baseISO}T12:00:00`);
  dt.setDate(dt.getDate() + days);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateId(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

export function monthKeyFromISO(isoDate: string): string {
  return isoDate.slice(0, 7);
}

export function monthLabelUz(monthKey: string): string {
  const match = /^(\d{4})-(\d{2})$/.exec(monthKey);
  if (!match) return monthKey;
  const monthIdx = Math.max(0, Math.min(11, parseInt(match[2], 10) - 1));
  return `${UZ_MONTHS_SHORT[monthIdx]} ${match[1].slice(2)}`;
}
