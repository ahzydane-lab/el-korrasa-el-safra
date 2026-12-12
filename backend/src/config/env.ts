import dotenv from 'dotenv';
import { z } from 'zod';

dotenv.config();

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  APP_BASE_URL: z.string().default('http://localhost:4000'),
  PUBLIC_WEB_URL: z.string().default('http://localhost:3000'),
  DATABASE_URL: z
    .string()
    .default('postgresql://postgres:postgres@localhost:5432/korrasa_safra?schema=public'),
  JWT_ACCESS_SECRET: z.string().min(16).default('dev-only-access-secret-key-32-chars'),
  JWT_REFRESH_SECRET: z.string().min(16).default('dev-only-refresh-secret-key-32-chars'),
  JWT_ACCESS_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('30d'),
  ADMIN_JWT_SECRET: z.string().min(16).default('dev-only-admin-secret-key-32-chars'),
  OTP_PROVIDER: z.enum(['mock', 'victorylink', 'twilio', 'infobip']).default('mock'),
  OTP_EXPIRY_SECONDS: z.coerce.number().int().positive().default(300),
  // مع OTP_PROVIDER=mock لا يُرسَل SMS حقيقي، والرمز يُطبع في سجل الخادم فقط.
  // هذا الخيار يُرجع الرمز في رد الـ API أيضًا حتى في الإنتاج، للتجربة قبل ربط مزوّد SMS.
  OTP_DEBUG_RETURN_CODE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  PAYMENT_PROVIDER: z.enum(['sandbox_mock', 'paymob', 'fawry']).default('sandbox_mock'),
  PAYMENT_DEFAULT_FEE_PERCENT: z.coerce.number().min(0).default(2.5),
  PAYMENT_DEFAULT_FEE_FIXED_EGP: z.coerce.number().min(0).default(3.0),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
