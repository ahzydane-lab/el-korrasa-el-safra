import { useAuthStore } from '../store/authStore';

/**
 * عنوان الخادم الخلفي (Backend).
 * يُقرأ من متغير البيئة EXPO_PUBLIC_API_URL وقت بناء الحزمة (Inline).
 * على هاتف أندرويد لا تشير localhost إلى جهاز الكمبيوتر بل إلى الهاتف نفسه،
 * لذلك يجب أن تكون القيمة رابطًا عامًا مثل https://korrasa-api.onrender.com
 */
const RAW_API_URL = (process.env.EXPO_PUBLIC_API_URL ?? '').trim().replace(/\/+$/, '');

/**
 * القيمة صالحة فقط إذا كانت رابطًا كاملًا يبدأ بـ http أو https.
 * اسم الخدمة وحده (مثل korrasa-api) ليس رابطًا، وكان يمرّ سابقًا فيصبح
 * fetch('korrasa-api/auth/...') ويفشل برسالة اتصال مضللة.
 */
const HAS_VALID_API_URL = /^https?:\/\/[^\s/]+/i.test(RAW_API_URL);

export const API_BASE_URL = HAS_VALID_API_URL ? RAW_API_URL : 'http://localhost:4000';

const IS_LOCALHOST = /(^https?:\/\/)?(localhost|127\.0\.0\.1)/i.test(API_BASE_URL);

function buildConnectionError(): string {
  if (RAW_API_URL && !HAS_VALID_API_URL) {
    return `قيمة EXPO_PUBLIC_API_URL غير صالحة (${RAW_API_URL}). يجب أن تكون رابطًا كاملًا يبدأ بـ https:// مثل https://korrasa-api.onrender.com ثم أعد بناء الـ APK.`;
  }

  return IS_LOCALHOST
    ? `التطبيق غير متصل بخادم حقيقي (${API_BASE_URL}). ارفع الخادم الخلفي واضبط EXPO_PUBLIC_API_URL ثم أعد بناء الـ APK.`
    : `تعذر الاتصال بالخادم (${API_BASE_URL}). تأكد من اتصال الإنترنت أو من أن الخادم يعمل.`;
}

export async function apiRequest<T>(
  path: string,
  options: RequestInit = {}
): Promise<T> {
  const token = useAuthStore.getState().accessToken;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string> | undefined),
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
    });
  } catch {
    throw new Error(buildConnectionError());
  }

  const rawBody = await response.text();
  let json: any = null;
  if (rawBody) {
    try {
      json = JSON.parse(rawBody);
    } catch {
      json = null;
    }
  }

  if (!response.ok || !json?.success) {
    throw new Error(
      json?.error?.message || `حدث خطأ أثناء الاتصال بالخادم (HTTP ${response.status})`
    );
  }

  // بعض المسارات (مثل /auth/otp/request) ترجع الحقول مباشرة بدون غلاف data
  return (json.data ?? json) as T;
}
