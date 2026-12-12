import { AppError } from '../middlewares/errorHandler';

/**
 * Normalizes Egyptian mobile numbers to E.164 format (+201xxxxxxxxx).
 * Accepts: 01012345678, +201012345678, 00201012345678, 201012345678
 */
export function normalizeEgyptPhone(raw: string): string {
  const cleaned = raw.replace(/[\s\-()]/g, '');

  let local = cleaned;
  if (local.startsWith('+20')) {
    local = '0' + local.slice(3);
  } else if (local.startsWith('0020')) {
    local = '0' + local.slice(4);
  } else if (local.startsWith('20') && local.length === 12) {
    local = '0' + local.slice(2);
  }

  if (!/^01[0125][0-9]{8}$/.test(local)) {
    throw new AppError(
      'يرجى إدخال رقم هاتف مصري صحيح يبدأ بـ 010 أو 011 أو 012 أو 015',
      422,
      'INVALID_EGYPT_PHONE'
    );
  }

  return `+2${local}`;
}

export function maskPhoneNumber(phone: string): string {
  if (phone.length < 8) return '***';
  return `${phone.slice(0, 5)}****${phone.slice(-3)}`;
}
