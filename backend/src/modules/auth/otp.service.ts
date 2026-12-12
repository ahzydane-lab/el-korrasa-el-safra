import { env } from '../../config/env';

export interface OtpDispatchResult {
  delivered: boolean;
  provider: string;
  devCode?: string;
}

export async function sendOtpSms(
  phoneNumber: string,
  code: string,
  purpose: string
): Promise<OtpDispatchResult> {
  if (env.OTP_PROVIDER === 'mock') {
    if (env.NODE_ENV !== 'test') {
      console.log(`[OTP MOCK] To: ${phoneNumber} | Purpose: ${purpose} | Code: ${code}`);
    }
    return {
      delivered: true,
      provider: 'mock',
      devCode: env.NODE_ENV === 'production' ? undefined : code,
    };
  }

  // Future live providers (VictoryLink / Twilio / Infobip) plug in here using env.SMS_API_KEY
  throw new Error(`SMS provider ${env.OTP_PROVIDER} requires SMS_API_KEY configuration`);
}
