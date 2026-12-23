/**
 * Client-side security, input validation, and file upload guard utilities.
 * Note: Client-side role lock protects UX separation in local prototype mode;
 * full multi-user authentication must run through Firebase Auth + firestore.rules.
 */

export const ALLOWED_UPLOAD_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB

export function validateImageUpload(file: File): { valid: boolean; error?: string } {
  if (!ALLOWED_UPLOAD_MIMES.has(file.type.toLowerCase())) {
    return {
      valid: false,
      error: 'Faqat JPEG, PNG yoki WebP formatidagi rasmlar qabul qilinadi.',
    };
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    return {
      valid: false,
      error: 'Rasm hajmi 5 MB dan oshmasligi kerak.',
    };
  }
  return { valid: true };
}

export function isSafeImageUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (trimmed.startsWith('/')) return true;
  if (trimmed.startsWith('data:image/jpeg;base64,')) return true;
  if (trimmed.startsWith('data:image/png;base64,')) return true;
  if (trimmed.startsWith('data:image/webp;base64,')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function sanitizeText(value: string, maxLen = 500): string {
  return value.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

export function validatePhoneUz(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 9 && digits.length <= 15;
}

export async function hashPasscode(passcode: string, salt = 'usta_pro_ai_local_v2'): Promise<string> {
  const text = `${salt}:${passcode}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const bytes = new TextEncoder().encode(text);
    const digest = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  // Deterministic non-crypto fallback only for environments without Web Crypto
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
