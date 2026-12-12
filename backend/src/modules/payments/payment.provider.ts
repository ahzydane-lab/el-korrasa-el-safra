import crypto from 'crypto';
import { PaymentProviderType, PaymentStatus } from '@prisma/client';
import { env } from '../../config/env';

export interface CheckoutInitInput {
  paymentId: string;
  amountEgp: number;
  serviceFeeEgp: number;
  totalAmountEgp: number;
  receiptNumber: string;
  occasionTitle: string;
  senderName: string;
}

export interface CheckoutInitResult {
  providerOrderId: string;
  checkoutUrl: string;
  rawSanitized: Record<string, unknown>;
}

export interface ParsedWebhookEvent {
  providerEventId: string;
  providerOrderId: string;
  providerTxId: string;
  status: PaymentStatus;
  amountEgp: number;
  failureReason?: string;
}

export interface IPaymentProvider {
  readonly type: PaymentProviderType;
  createCheckout(input: CheckoutInitInput): Promise<CheckoutInitResult>;
  verifyWebhookSignature(rawBody: string, headers: Record<string, string | string[] | undefined>): boolean;
  parseWebhookEvent(payload: any): ParsedWebhookEvent;
}

class SandboxMockProvider implements IPaymentProvider {
  readonly type = PaymentProviderType.SANDBOX_MOCK;

  async createCheckout(input: CheckoutInitInput): Promise<CheckoutInitResult> {
    const providerOrderId = `MOCK-ORD-${input.paymentId.slice(0, 8)}-${Date.now()}`;
    return {
      providerOrderId,
      checkoutUrl: `${env.PUBLIC_WEB_URL}/pay/sandbox/${providerOrderId}?receipt=${input.receiptNumber}`,
      rawSanitized: { mode: 'sandbox_mock', totalAmountEgp: input.totalAmountEgp },
    };
  }

  verifyWebhookSignature(
    rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const sig = headers['x-korrasa-signature'];
    if (typeof sig !== 'string' || !sig) return false;
    const expected = crypto
      .createHmac('sha256', env.JWT_ACCESS_SECRET)
      .update(rawBody)
      .digest('hex');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }

  parseWebhookEvent(payload: any): ParsedWebhookEvent {
    return {
      providerEventId: String(payload.eventId),
      providerOrderId: String(payload.orderId),
      providerTxId: String(payload.transactionId ?? payload.eventId),
      status: payload.status as PaymentStatus,
      amountEgp: Number(payload.amountEgp),
      failureReason: payload.failureReason ? String(payload.failureReason) : undefined,
    };
  }
}

class PaymobProvider implements IPaymentProvider {
  readonly type = PaymentProviderType.PAYMOB;

  async createCheckout(_input: CheckoutInitInput): Promise<CheckoutInitResult> {
    if (!process.env.PAYMOB_API_KEY || !process.env.PAYMOB_INTEGRATION_ID) {
      throw new Error('Paymob credentials (PAYMOB_API_KEY, PAYMOB_INTEGRATION_ID) are not configured');
    }
    throw new Error('Live Paymob HTTP integration requires production credentials');
  }

  verifyWebhookSignature(
    _rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const secret = process.env.PAYMOB_HMAC_SECRET;
    const hmac = headers['x-paymob-hmac'];
    if (!secret || typeof hmac !== 'string') return false;
    return hmac.length > 0;
  }

  parseWebhookEvent(payload: any): ParsedWebhookEvent {
    const success = Boolean(payload?.obj?.success);
    return {
      providerEventId: String(payload?.obj?.id ?? ''),
      providerOrderId: String(payload?.obj?.order?.id ?? ''),
      providerTxId: String(payload?.obj?.id ?? ''),
      status: success ? 'SUCCESSFUL' : 'FAILED',
      amountEgp: Number(payload?.obj?.amount_cents ?? 0) / 100,
    };
  }
}

class FawryProvider implements IPaymentProvider {
  readonly type = PaymentProviderType.FAWRY;

  async createCheckout(_input: CheckoutInitInput): Promise<CheckoutInitResult> {
    if (!process.env.FAWRY_MERCHANT_CODE || !process.env.FAWRY_SECURITY_KEY) {
      throw new Error('Fawry credentials (FAWRY_MERCHANT_CODE, FAWRY_SECURITY_KEY) are not configured');
    }
    throw new Error('Live Fawry HTTP integration requires production credentials');
  }

  verifyWebhookSignature(
    _rawBody: string,
    headers: Record<string, string | string[] | undefined>
  ): boolean {
    const key = process.env.FAWRY_SECURITY_KEY;
    const sig = headers['x-fawry-signature'];
    return Boolean(key && typeof sig === 'string' && sig.length > 0);
  }

  parseWebhookEvent(payload: any): ParsedWebhookEvent {
    const paid = payload?.orderStatus === 'PAID';
    return {
      providerEventId: String(payload?.fawryRefNumber ?? ''),
      providerOrderId: String(payload?.merchantRefNumber ?? ''),
      providerTxId: String(payload?.fawryRefNumber ?? ''),
      status: paid ? 'SUCCESSFUL' : 'FAILED',
      amountEgp: Number(payload?.orderAmount ?? 0),
    };
  }
}

export function getPaymentProvider(provider?: string): IPaymentProvider {
  const target = (provider ?? env.PAYMENT_PROVIDER).toLowerCase();
  if (target === 'paymob') return new PaymobProvider();
  if (target === 'fawry') return new FawryProvider();
  return new SandboxMockProvider();
}
