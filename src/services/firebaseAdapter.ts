import type { AppDatabase } from '../types';

/**
 * Firebase Integration Readiness Layer
 *
 * USTA PRO AI hozircha ma'lumotlarni localStorage orqali ishonchli saqlaydi.
 * Kelajakda Firebase Authentication, Cloud Firestore va Firebase Storage
 * ulash uchun quyidagi interfeys va konfiguratsiya tayyorlangan.
 */

export interface FirebaseReadinessConfig {
  mode: 'local' | 'firebase';
  projectId: string;
  authEnabled: boolean;
  firestoreEnabled: boolean;
  storageEnabled: boolean;
}

export interface StorageRepository {
  readonly mode: 'local' | 'firebase';
  loadDatabase(): AppDatabase | null;
  saveDatabase(data: AppDatabase): void;
  clearDatabase(): void;
}

const STORAGE_KEY = 'usta_pro_ai_db_v1';

export const firebaseReadinessStatus: FirebaseReadinessConfig = {
  mode: 'local',
  projectId: '',
  authEnabled: false,
  firestoreEnabled: false,
  storageEnabled: false,
};

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function getSafeStorage(): Storage | null {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return null;
    return window.localStorage;
  } catch (err) {
    console.error('LocalStorage mavjud emas:', err);
    return null;
  }
}

export const localStorageRepository: StorageRepository = {
  mode: 'local',
  loadDatabase(): AppDatabase | null {
    const storage = getSafeStorage();
    if (!storage) return null;
    try {
      const raw = storage.getItem(STORAGE_KEY);
      if (!raw) return null;
      const parsed: unknown = JSON.parse(raw);
      if (!isPlainObject(parsed) || !Array.isArray(parsed.projects)) {
        console.warn('LocalStorage ma’lumot tuzilmasi eskirgan yoki noto‘g‘ri; standart ma’lumotlardan foydalaniladi.');
        return null;
      }
      return parsed as unknown as AppDatabase;
    } catch (err) {
      console.error('LocalStorage o‘qish yoki JSON tahlil xatosi:', err);
      return null;
    }
  },
  saveDatabase(data: AppDatabase): void {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (err) {
      console.error('LocalStorage saqlash xatosi:', err);
    }
  },
  clearDatabase(): void {
    const storage = getSafeStorage();
    if (!storage) return;
    try {
      storage.removeItem(STORAGE_KEY);
    } catch (err) {
      console.error('LocalStorage tozalash xatosi:', err);
    }
  },
};

export function compressImageFile(file: File, maxDimension = 1000, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Rasmni o‘qib bo‘lmadi'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Rasm formati qo‘llab-quvvatlanmaydi'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(reader.result as string);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = reader.result as string;
    };
    reader.readAsDataURL(file);
  });
}
