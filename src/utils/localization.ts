import type {
  CurrencyCode,
  MeasurementSystem,
  SupportedLanguage,
} from '../models/ecosystem';

export interface LocaleDefinition {
  code: SupportedLanguage;
  nativeLabel: string;
  shortCode: string;
  intlLocale: string;
  dir: 'ltr' | 'rtl';
}

export const SUPPORTED_LOCALES: readonly LocaleDefinition[] = [
  { code: 'uz', nativeLabel: 'O‘zbekcha', shortCode: 'UZ', intlLocale: 'uz-UZ', dir: 'ltr' },
  { code: 'en', nativeLabel: 'English', shortCode: 'EN', intlLocale: 'en-US', dir: 'ltr' },
  { code: 'ru', nativeLabel: 'Русский', shortCode: 'RU', intlLocale: 'ru-RU', dir: 'ltr' },
];

export interface CountryProfile {
  code: string; // ISO 3166-1 alpha-2
  name: Record<SupportedLanguage, string>;
  defaultCurrency: CurrencyCode;
  defaultTimezone: string;
  defaultMeasurement: MeasurementSystem;
  addressLabels: {
    region: Record<SupportedLanguage, string>;
    postalCode: Record<SupportedLanguage, string>;
  };
}

export const COUNTRY_PROFILES: readonly CountryProfile[] = [
  {
    code: 'UZ',
    name: { uz: 'O‘zbekiston', en: 'Uzbekistan', ru: 'Узбекистан' },
    defaultCurrency: 'UZS',
    defaultTimezone: 'Asia/Tashkent',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Viloyat / shahar', en: 'Region / City', ru: 'Область / город' },
      postalCode: { uz: 'Pochta indeksi', en: 'Postal code', ru: 'Почтовый индекс' },
    },
  },
  {
    code: 'US',
    name: { uz: 'AQSh', en: 'United States', ru: 'США' },
    defaultCurrency: 'USD',
    defaultTimezone: 'America/New_York',
    defaultMeasurement: 'imperial',
    addressLabels: {
      region: { uz: 'Shtat', en: 'State', ru: 'Штат' },
      postalCode: { uz: 'ZIP kod', en: 'ZIP code', ru: 'ZIP-код' },
    },
  },
  {
    code: 'GB',
    name: { uz: 'Buyuk Britaniya', en: 'United Kingdom', ru: 'Великобритания' },
    defaultCurrency: 'GBP',
    defaultTimezone: 'Europe/London',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Graflik / hudud', en: 'County', ru: 'Графство' },
      postalCode: { uz: 'Postcode', en: 'Postcode', ru: 'Почтовый индекс' },
    },
  },
  {
    code: 'DE',
    name: { uz: 'Germaniya', en: 'Germany', ru: 'Германия' },
    defaultCurrency: 'EUR',
    defaultTimezone: 'Europe/Berlin',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Federal yer', en: 'State (Bundesland)', ru: 'Федеральная земля' },
      postalCode: { uz: 'PLZ', en: 'Postal code (PLZ)', ru: 'Индекс (PLZ)' },
    },
  },
  {
    code: 'KZ',
    name: { uz: 'Qozog‘iston', en: 'Kazakhstan', ru: 'Казахстан' },
    defaultCurrency: 'KZT',
    defaultTimezone: 'Asia/Almaty',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Viloyat', en: 'Region', ru: 'Область' },
      postalCode: { uz: 'Pochta indeksi', en: 'Postal code', ru: 'Почтовый индекс' },
    },
  },
  {
    code: 'RU',
    name: { uz: 'Rossiya', en: 'Russia', ru: 'Россия' },
    defaultCurrency: 'RUB',
    defaultTimezone: 'Europe/Moscow',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Subyekt / viloyat', en: 'Region / Oblast', ru: 'Область / край' },
      postalCode: { uz: 'Pochta indeksi', en: 'Postal code', ru: 'Индекс' },
    },
  },
  {
    code: 'TR',
    name: { uz: 'Turkiya', en: 'Turkey', ru: 'Турция' },
    defaultCurrency: 'TRY',
    defaultTimezone: 'Europe/Istanbul',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Viloyat (Il)', en: 'Province (Il)', ru: 'Провинция (Ил)' },
      postalCode: { uz: 'Pochta indeksi', en: 'Postal code', ru: 'Почтовый индекс' },
    },
  },
  {
    code: 'AE',
    name: { uz: 'BAA', en: 'United Arab Emirates', ru: 'ОАЭ' },
    defaultCurrency: 'AED',
    defaultTimezone: 'Asia/Dubai',
    defaultMeasurement: 'metric',
    addressLabels: {
      region: { uz: 'Amirlik', en: 'Emirate', ru: 'Эмират' },
      postalCode: { uz: 'P.O. Box', en: 'P.O. Box', ru: 'P.O. Box' },
    },
  },
];

export interface CurrencyMeta {
  code: CurrencyCode;
  symbol: string;
  decimals: number;
  label: string;
}

export const CURRENCY_CATALOG: Record<CurrencyCode, CurrencyMeta> = {
  UZS: { code: 'UZS', symbol: 'so‘m', decimals: 0, label: 'UZS — O‘zbek so‘mi' },
  USD: { code: 'USD', symbol: '$', decimals: 2, label: 'USD — US Dollar' },
  EUR: { code: 'EUR', symbol: '€', decimals: 2, label: 'EUR — Euro' },
  GBP: { code: 'GBP', symbol: '£', decimals: 2, label: 'GBP — British Pound' },
  RUB: { code: 'RUB', symbol: '₽', decimals: 0, label: 'RUB — Russian Ruble' },
  KZT: { code: 'KZT', symbol: '₸', decimals: 0, label: 'KZT — Kazakhstani Tenge' },
  TRY: { code: 'TRY', symbol: '₺', decimals: 2, label: 'TRY — Turkish Lira' },
  AED: { code: 'AED', symbol: 'AED', decimals: 2, label: 'AED — UAE Dirham' },
};

export const COMMON_TIMEZONES: readonly string[] = [
  'Asia/Tashkent',
  'Asia/Almaty',
  'Asia/Dubai',
  'Europe/Istanbul',
  'Europe/Moscow',
  'Europe/Berlin',
  'Europe/London',
  'America/New_York',
  'America/Los_Angeles',
  'Asia/Singapore',
];

export function getLocaleMeta(lang: SupportedLanguage): LocaleDefinition {
  return SUPPORTED_LOCALES.find((l) => l.code === lang) ?? SUPPORTED_LOCALES[0];
}

export function getCountryProfile(countryCode?: string): CountryProfile {
  return COUNTRY_PROFILES.find((c) => c.code === countryCode) ?? COUNTRY_PROFILES[0];
}

/**
 * Formats an amount in the selected ISO currency WITHOUT inventing FX rates.
 * Raw numbers stored in records are formatted directly in the chosen currency display.
 */
export function formatCurrencyAmount(
  amount: number,
  currency: CurrencyCode = 'UZS',
  language: SupportedLanguage = 'uz',
  compact = false
): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const meta = CURRENCY_CATALOG[currency] ?? CURRENCY_CATALOG.UZS;

  if (currency === 'UZS') {
    if (compact) {
      const abs = Math.abs(safe);
      const sign = safe < 0 ? '-' : '';
      if (abs >= 1_000_000_000) {
        const unit = language === 'en' ? 'B' : language === 'ru' ? 'млрд' : 'mlrd';
        return `${sign}${(abs / 1_000_000_000).toFixed(2).replace(/\.00$/, '')} ${unit} ${language === 'ru' ? 'сум' : language === 'en' ? 'UZS' : 'so‘m'}`;
      }
      if (abs >= 1_000_000) {
        const unit = language === 'en' ? 'M' : language === 'ru' ? 'млн' : 'mln';
        return `${sign}${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '')} ${unit} ${language === 'ru' ? 'сум' : language === 'en' ? 'UZS' : 'so‘m'}`;
      }
      if (abs >= 1_000) {
        const unit = language === 'en' ? 'K' : language === 'ru' ? 'тыс.' : 'ming';
        return `${sign}${Math.round(abs / 1_000)} ${unit} ${language === 'ru' ? 'сум' : language === 'en' ? 'UZS' : 'so‘m'}`;
      }
    }
    const rounded = Math.round(safe).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    const suffix = language === 'ru' ? 'сум' : language === 'en' ? 'UZS' : 'so‘m';
    return `${rounded} ${suffix}`;
  }

  try {
    const intlLocale = getLocaleMeta(language).intlLocale;
    return new Intl.NumberFormat(intlLocale, {
      style: 'currency',
      currency: meta.code,
      notation: compact ? 'compact' : 'standard',
      maximumFractionDigits: compact ? 1 : meta.decimals,
      minimumFractionDigits: compact ? 0 : meta.decimals,
    }).format(safe);
  } catch {
    const fixed = safe.toFixed(meta.decimals);
    return `${fixed} ${meta.code}`;
  }
}

export function formatLocalizedDateTime(
  isoString: string,
  language: SupportedLanguage = 'uz',
  timezone?: string
): string {
  if (!isoString) return '—';
  const dt = new Date(isoString);
  if (Number.isNaN(dt.getTime())) return isoString;
  try {
    return new Intl.DateTimeFormat(getLocaleMeta(language).intlLocale, {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: timezone || undefined,
    }).format(dt);
  } catch {
    return dt.toISOString().slice(0, 16).replace('T', ' ');
  }
}

// Pure unit conversion helpers (Metric <-> Imperial)
export const UNIT_FACTORS = {
  mToFt: 3.280839895,
  m2ToFt2: 10.763910417,
  m3ToYd3: 1.307950619,
  kgToLb: 2.204622622,
  lToGal: 0.264172052,
} as const;

export function formatLength(meters: number, system: MeasurementSystem = 'metric'): string {
  const safe = Number.isFinite(meters) ? meters : 0;
  if (system === 'imperial') {
    return `${(safe * UNIT_FACTORS.mToFt).toFixed(2)} ft`;
  }
  return `${safe.toFixed(2)} m`;
}

export function formatArea(m2: number, system: MeasurementSystem = 'metric'): string {
  const safe = Number.isFinite(m2) ? m2 : 0;
  if (system === 'imperial') {
    return `${(safe * UNIT_FACTORS.m2ToFt2).toFixed(1)} ft²`;
  }
  return `${safe.toFixed(1)} m²`;
}

export function formatVolume(m3: number, system: MeasurementSystem = 'metric'): string {
  const safe = Number.isFinite(m3) ? m3 : 0;
  if (system === 'imperial') {
    return `${(safe * UNIT_FACTORS.m3ToYd3).toFixed(2)} yd³`;
  }
  return `${safe.toFixed(2)} m³`;
}
