import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { PaymentStatus } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middlewares/errorHandler';
import { optionalAuth } from '../../middlewares/optionalAuth';
import { getPaymentProvider } from './payment.provider';

export const paymentsRouter = Router();

const initiateGiftSchema = z.object({
  occasionId: z.string().uuid(),
  amountEgp: z.number().min(20).max(50000),
  senderDisplayName: z.string().min(2).max(120).optional(),
  isAnonymous: z.boolean().default(false),
  message: z.string().max(500).optional(),
  idempotencyKey: z.string().min(8).max(128).optional(),
  provider: z.enum(['sandbox_mock', 'paymob', 'fawry']).optional(),
});

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

paymentsRouter.post('/gifts/initiate', optionalAuth, async (req, res, next) => {
  try {
    const body = initiateGiftSchema.parse(req.body);
    const idempotencyKey =
      body.idempotencyKey ??
      (typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : undefined);

    if (!idempotencyKey) {
      throw new AppError('مفتاح منع التكرار (idempotencyKey) مطلوب', 422, 'IDEMPOTENCY_KEY_REQUIRED');
    }

    // Check idempotency first
    const existingPayment = await prisma.payment.findUnique({
      where: { idempotencyKey },
      include: { gift: true },
    });
    if (existingPayment) {
      res.status(200).json({
        success: true,
        idempotentReplay: true,
        data: {
          paymentId: existingPayment.id,
          giftId: existingPayment.giftId,
          receiptNumber: existingPayment.gift.receiptNumber,
          amountEgp: Number(existingPayment.amountEgp),
          serviceFeeEgp: Number(existingPayment.serviceFeeEgp),
          totalAmountEgp: Number(existingPayment.totalAmountEgp),
          status: existingPayment.status,
          checkoutUrl: existingPayment.checkoutUrl,
        },
      });
      return;
    }

    const occasion = await prisma.occasion.findUnique({
      where: { id: body.occasionId },
      include: { privacy: true },
    });
    if (!occasion || occasion.deletedAt || occasion.status === 'CANCELLED') {
      throw new AppError('المناسبة غير متاحة لاستقبال النقوط حاليًا', 400, 'OCCASION_UNAVAILABLE');
    }
    if (!occasion.acceptsGifts) {
      throw new AppError('صاحب المناسبة أغلق استقبال النقوط لهذه المناسبة', 403, 'GIFTS_DISABLED');
    }

    const feePercent = env.PAYMENT_DEFAULT_FEE_PERCENT;
    const feeFixed = env.PAYMENT_DEFAULT_FEE_FIXED_EGP;
    const serviceFeeEgp = round2((body.amountEgp * feePercent) / 100 + feeFixed);
    const totalAmountEgp = round2(body.amountEgp + serviceFeeEgp);
    const receiptNumber = `KRS-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const senderDisplayName = body.isAnonymous
      ? 'فاعل خير'
      : body.senderDisplayName ?? 'ضيف كريم';

    const provider = getPaymentProvider(body.provider);

    const created = await prisma.$transaction(async (tx) => {
      const gift = await tx.gift.create({
        data: {
          occasionId: occasion.id,
          senderUserId: req.auth?.userId ?? null,
          recipientUserId: occasion.creatorId,
          senderDisplayName,
          isAnonymous: body.isAnonymous,
          amountEgp: body.amountEgp,
          serviceFeeEgp,
          totalAmountEgp,
          currency: 'EGP',
          message: body.message,
          receiptNumber,
        },
      });

      const payment = await tx.payment.create({
        data: {
          giftId: gift.id,
          payerUserId: req.auth?.userId ?? null,
          provider: provider.type,
          idempotencyKey,
          amountEgp: body.amountEgp,
          serviceFeeEgp,
          totalAmountEgp,
          currency: 'EGP',
          status: 'PENDING',
        },
      });

      return { gift, payment };
    });

    const checkout = await provider.createCheckout({
      paymentId: created.payment.id,
      amountEgp: body.amountEgp,
      serviceFeeEgp,
      totalAmountEgp,
      receiptNumber,
      occasionTitle: occasion.title,
      senderName: senderDisplayName,
    });

    const updatedPayment = await prisma.$transaction(async (tx) => {
      const p = await tx.payment.update({
        where: { id: created.payment.id },
        data: {
          providerOrderId: checkout.providerOrderId,
          checkoutUrl: checkout.checkoutUrl,
          status: 'PROCESSING',
        },
      });
      await tx.paymentTransaction.create({
        data: {
          paymentId: p.id,
          provider: provider.type,
          eventType: 'INIT',
          amountEgp: totalAmountEgp,
          status: 'PROCESSING',
          rawPayloadSanitized: checkout.rawSanitized as any,
        },
      });
      return p;
    });

    res.status(201).json({
      success: true,
      data: {
        paymentId: updatedPayment.id,
        giftId: created.gift.id,
        receiptNumber,
        amountEgp: body.amountEgp,
        serviceFeeEgp,
        totalAmountEgp,
        currency: 'EGP',
        status: updatedPayment.status,
        checkoutUrl: updatedPayment.checkoutUrl,
      },
    });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.post('/webhooks/:provider', async (req, res, next) => {
  try {
    const provider = getPaymentProvider(req.params.provider);
    const rawBody = JSON.stringify(req.body ?? {});
    const signatureValid = provider.verifyWebhookSignature(rawBody, req.headers);

    if (!signatureValid) {
      await prisma.paymentWebhook.create({
        data: {
          provider: provider.type,
          signatureValid: false,
          processed: false,
          processingError: 'INVALID_SIGNATURE',
          payload: req.body ?? {},
        },
      });
      throw new AppError('توقيع Webhook غير صالح', 401, 'INVALID_WEBHOOK_SIGNATURE');
    }

    const event = provider.parseWebhookEvent(req.body);

    // Prevent duplicate webhook processing
    const existingWebhook = await prisma.paymentWebhook.findUnique({
      where: { providerEventId: event.providerEventId },
    });
    if (existingWebhook && existingWebhook.processed) {
      res.status(200).json({ success: true, duplicate: true });
      return;
    }

    const payment = await prisma.payment.findUnique({
      where: { providerOrderId: event.providerOrderId },
      include: { gift: { include: { occasion: true } } },
    });

    if (!payment) {
      throw new AppError('عملية الدفع غير موجودة', 404, 'PAYMENT_NOT_FOUND');
    }

    await prisma.$transaction(async (tx) => {
      await tx.paymentWebhook.create({
        data: {
          paymentId: payment.id,
          provider: provider.type,
          providerEventId: event.providerEventId,
          signatureValid: true,
          processed: true,
          processedAt: new Date(),
          payload: req.body ?? {},
        },
      });

      // Only transition if not already in a terminal identical state
      const nextStatus: PaymentStatus = event.status;
      await tx.payment.update({
        where: { id: payment.id },
        data: {
          status: nextStatus,
          failureReason: event.failureReason ?? null,
          paidAt: nextStatus === 'SUCCESSFUL' ? new Date() : payment.paidAt,
        },
      });

      await tx.paymentTransaction.create({
        data: {
          paymentId: payment.id,
          provider: provider.type,
          providerTxId: event.providerTxId,
          eventType: 'VERIFY',
          amountEgp: event.amountEgp,
          status: nextStatus,
          rawPayloadSanitized: { providerEventId: event.providerEventId, status: nextStatus },
        },
      });

      if (nextStatus === 'SUCCESSFUL') {
        await tx.notification.create({
          data: {
            userId: payment.gift.recipientUserId,
            type: 'GIFT_RECEIVED',
            title: 'وصلتك نقوط جديدة!',
            body: `أرسل لك ${payment.gift.isAnonymous ? 'فاعل خير' : payment.gift.senderDisplayName} نقوط بقيمة ${payment.gift.amountEgp} ج.م لمناسبة "${payment.gift.occasion.title}"`,
            data: { giftId: payment.giftId, occasionId: payment.gift.occasionId },
          },
        });
      }
    });

    res.status(200).json({ success: true, status: event.status });
  } catch (err) {
    next(err);
  }
});

paymentsRouter.get('/receipts/:receiptNumber', optionalAuth, async (req, res, next) => {
  try {
    const gift = await prisma.gift.findUnique({
      where: { receiptNumber: req.params.receiptNumber },
      include: {
        occasion: { select: { id: true, title: true, honoreeNames: true, eventDate: true } },
        recipient: { select: { profile: { select: { fullName: true } } } },
        payment: { select: { status: true, paidAt: true, provider: true } },
      },
    });

    if (!gift) {
      throw new AppError('الإيصال غير موجود', 404, 'RECEIPT_NOT_FOUND');
    }

    res.status(200).json({
      success: true,
      data: {
        receiptNumber: gift.receiptNumber,
        occasionTitle: gift.occasion.title,
        recipientName: gift.recipient.profile?.fullName ?? gift.occasion.honoreeNames,
        senderName: gift.isAnonymous ? 'فاعل خير (مجهول)' : gift.senderDisplayName,
        amountEgp: Number(gift.amountEgp),
        serviceFeeEgp: Number(gift.serviceFeeEgp),
        totalAmountEgp: Number(gift.totalAmountEgp),
        currency: gift.currency,
        message: gift.message,
        paymentStatus: gift.payment?.status ?? 'PENDING',
        paidAt: gift.payment?.paidAt ?? null,
        createdAt: gift.createdAt,
      },
    });
  } catch (err) {
    next(err);
  }
});
