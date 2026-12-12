import { env } from '../../config/env';

export interface OtpDispatchResult {
  delivered: boolean;
  provider: string;
  devCode?: string;
}

/**
 * هل نُعيد الرمز في رد الـ API ليظهر داخل التطبيق؟
 * مسموح تلقائيًا خارج الإنتاج، أو داخل الإنتاج عند تعيين OTP_DEBUG_RETURN_CODE=true صريحًا.
 */
const EXPOSE_DEV_CODE = env.NODE_ENV !== 'production' || env.OTP_DEBUG_RETURN_CODE;

export async function sendOtpSms(
  phoneNumber: string,
  code: string,
  purpose: string
): Promise<OtpDispatchResult> {
  if (env.OTP_PROVIDER === 'mock') {
    if (env.NODE_ENV !== 'test') {
      console.log(`[OTP MOCK] To: ${phoneNumber} | Purpose: ${purpose} | Code: ${code}`);
    }
    if (EXPOSE_DEV_CODE && env.NODE_ENV === 'production') {
      console.warn(
        '[OTP MOCK] OTP_DEBUG_RETURN_CODE=true: يتم إرجاع رمز التحقق في رد الـ API. أوقف هذا الخيار قبل الإطلاق.'
      );
    }
    return {
      delivered: true,
      provider: 'mock',
      devCode: EXPOSE_DEV_CODE ? code : undefined,
    };
  }

  // Future live providers (VictoryLink / Twilio / Infobip) plug in here using env.SMS_API_KEY
  throw new Error(`SMS provider ${env.OTP_PROVIDER} requires SMS_API_KEY configuration`);
}
