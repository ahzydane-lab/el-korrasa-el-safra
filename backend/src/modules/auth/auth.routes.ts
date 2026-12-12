import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middlewares/errorHandler';
import { requireAuth } from '../../middlewares/auth';
import { normalizeEgyptPhone } from '../../utils/egyptPhone';
import {
  generateOtpCode,
  generateRandomToken,
  sha256,
  signAccessToken,
} from '../../utils/crypto';
import { sendOtpSms } from './otp.service';

export const authRouter = Router();

const requestOtpSchema = z.object({
  phoneNumber: z.string().min(10).max(20),
  purpose: z.enum(['REGISTER', 'LOGIN', 'ACCOUNT_RECOVERY']).default('LOGIN'),
});

const verifyOtpSchema = z.object({
  phoneNumber: z.string().min(10).max(20),
  code: z.string().length(6),
  purpose: z.enum(['REGISTER', 'LOGIN', 'ACCOUNT_RECOVERY']).default('LOGIN'),
  fullName: z.string().min(2).max(120).optional(),
  username: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/, 'اسم المستخدم يجب أن يحتوي على حروف وأرقام إنجليزية و_ فقط')
    .optional(),
  device: z
    .object({
      deviceUuid: z.string().min(4).max(128),
      platform: z.enum(['ios', 'android', 'web']).default('android'),
      deviceName: z.string().max(120).optional(),
      pushToken: z.string().max(500).optional(),
    })
    .optional(),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(20),
});

authRouter.post('/otp/request', async (req, res, next) => {
  try {
    const body = requestOtpSchema.parse(req.body);
    const phone = normalizeEgyptPhone(body.phoneNumber);

    const existingUser = await prisma.user.findUnique({ where: { phoneNumber: phone } });
    if (body.purpose === 'REGISTER' && existingUser && existingUser.status !== 'DELETED') {
      throw new AppError('رقم الهاتف مسجل بالفعل، يمكنك تسجيل الدخول', 409, 'PHONE_EXISTS');
    }
    if (
      (body.purpose === 'LOGIN' || body.purpose === 'ACCOUNT_RECOVERY') &&
      (!existingUser || existingUser.status === 'DELETED')
    ) {
      throw new AppError('لا يوجد حساب مسجل بهذا الرقم', 404, 'USER_NOT_FOUND');
    }

    const code = generateOtpCode();
    const expiresAt = new Date(Date.now() + env.OTP_EXPIRY_SECONDS * 1000);

    await prisma.otpVerification.create({
      data: {
        userId: existingUser?.id,
        phoneNumber: phone,
        purpose: body.purpose,
        codeHash: sha256(code),
        expiresAt,
      },
    });

    const dispatch = await sendOtpSms(phone, code, body.purpose);

    res.status(200).json({
      success: true,
      message: 'تم إرسال رمز التحقق إلى هاتفك',
      expiresInSeconds: env.OTP_EXPIRY_SECONDS,
      ...(dispatch.devCode ? { devCode: dispatch.devCode } : {}),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/otp/verify', async (req, res, next) => {
  try {
    const body = verifyOtpSchema.parse(req.body);
    const phone = normalizeEgyptPhone(body.phoneNumber);

    const otpRecord = await prisma.otpVerification.findFirst({
      where: {
        phoneNumber: phone,
        purpose: body.purpose,
        verifiedAt: null,
      },
      orderBy: { createdAt: 'desc' },
    });

    if (!otpRecord) {
      throw new AppError('لا يوجد رمز تحقق صالح لهذا الرقم', 400, 'OTP_NOT_FOUND');
    }
    if (otpRecord.expiresAt <= new Date()) {
      throw new AppError('انتهت صلاحية رمز التحقق، يرجى طلب رمز جديد', 400, 'OTP_EXPIRED');
    }
    if (otpRecord.attempts >= otpRecord.maxAttempts) {
      throw new AppError('تم تجاوز عدد المحاولات المسموح به للرمز', 429, 'OTP_MAX_ATTEMPTS');
    }

    if (otpRecord.codeHash !== sha256(body.code)) {
      await prisma.otpVerification.update({
        where: { id: otpRecord.id },
        data: { attempts: { increment: 1 } },
      });
      throw new AppError('رمز التحقق غير صحيح', 400, 'OTP_INVALID');
    }

    const result = await prisma.$transaction(async (tx) => {
      await tx.otpVerification.update({
        where: { id: otpRecord.id },
        data: { verifiedAt: new Date() },
      });

      let user = await tx.user.findUnique({
        where: { phoneNumber: phone },
        include: { profile: true },
      });

      if (!user) {
        if (!body.fullName) {
          throw new AppError('الاسم الكامل مطلوب لإنشاء الحساب الجديد', 422, 'FULL_NAME_REQUIRED');
        }
        if (body.username) {
          const usernameTaken = await tx.user.findUnique({ where: { username: body.username } });
          if (usernameTaken) {
            throw new AppError('اسم المستخدم مستخدم بالفعل', 409, 'USERNAME_TAKEN');
          }
        }
        user = await tx.user.create({
          data: {
            phoneNumber: phone,
            phoneVerifiedAt: new Date(),
            username: body.username,
            status: 'ACTIVE',
            profile: {
              create: {
                fullName: body.fullName,
              },
            },
            notificationSettings: {
              create: {},
            },
          },
          include: { profile: true },
        });
      } else {
        if (user.status === 'BANNED' || user.status === 'SUSPENDED') {
          throw new AppError('هذا الحساب موقوف حاليًا، يرجى التواصل مع الدعم', 403, 'ACCOUNT_BLOCKED');
        }
        if (!user.phoneVerifiedAt) {
          user = await tx.user.update({
            where: { id: user.id },
            data: { phoneVerifiedAt: new Date() },
            include: { profile: true },
          });
        }
      }

      let deviceId: string | undefined;
      if (body.device) {
        const device = await tx.device.upsert({
          where: {
            userId_deviceUuid: {
              userId: user.id,
              deviceUuid: body.device.deviceUuid,
            },
          },
          update: {
            platform: body.device.platform,
            deviceName: body.device.deviceName,
            pushToken: body.device.pushToken,
            lastSeenAt: new Date(),
            isActive: true,
          },
          create: {
            userId: user.id,
            deviceUuid: body.device.deviceUuid,
            platform: body.device.platform,
            deviceName: body.device.deviceName,
            pushToken: body.device.pushToken,
          },
        });
        deviceId = device.id;
      }

      const rawRefreshToken = generateRandomToken(40);
      const refreshExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
      const session = await tx.userSession.create({
        data: {
          userId: user.id,
          deviceId,
          refreshTokenHash: sha256(rawRefreshToken),
          expiresAt: refreshExpiresAt,
        },
      });

      const accessToken = signAccessToken(user.id, session.id);

      return {
        accessToken,
        refreshToken: rawRefreshToken,
        sessionId: session.id,
        user: {
          id: user.id,
          username: user.username,
          phoneNumber: user.phoneNumber,
          fullName: user.profile?.fullName ?? '',
          avatarUrl: user.profile?.avatarUrl ?? null,
        },
      };
    });

    res.status(200).json({
      success: true,
      data: result,
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/refresh', async (req, res, next) => {
  try {
    const body = refreshSchema.parse(req.body);
    const tokenHash = sha256(body.refreshToken);

    const session = await prisma.userSession.findFirst({
      where: {
        refreshTokenHash: tokenHash,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: { user: { select: { id: true, status: true } } },
    });

    if (!session || session.user.status !== 'ACTIVE') {
      throw new AppError('جلسة التحديث غير صالحة أو منتهية', 401, 'INVALID_REFRESH_TOKEN');
    }

    const newRefreshToken = generateRandomToken(40);
    const newExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    await prisma.userSession.update({
      where: { id: session.id },
      data: {
        refreshTokenHash: sha256(newRefreshToken),
        expiresAt: newExpiresAt,
      },
    });

    const accessToken = signAccessToken(session.userId, session.id);

    res.status(200).json({
      success: true,
      data: {
        accessToken,
        refreshToken: newRefreshToken,
      },
    });
  } catch (err) {
    next(err);
  }
});

authRouter.post('/logout', requireAuth, async (req, res, next) => {
  try {
    await prisma.userSession.update({
      where: { id: req.auth!.sessionId },
      data: { revokedAt: new Date() },
    });

    res.status(200).json({
      success: true,
      message: 'تم تسجيل الخروج بنجاح',
    });
  } catch (err) {
    next(err);
  }
});

authRouter.get('/sessions', requireAuth, async (req, res, next) => {
  try {
    const sessions = await prisma.userSession.findMany({
      where: {
        userId: req.auth!.userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      include: {
        device: {
          select: {
            id: true,
            platform: true,
            deviceName: true,
            lastSeenAt: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      success: true,
      data: sessions.map((s) => ({
        id: s.id,
        isCurrent: s.id === req.auth!.sessionId,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
        device: s.device,
      })),
    });
  } catch (err) {
    next(err);
  }
});

authRouter.delete('/sessions/:sessionId', requireAuth, async (req, res, next) => {
  try {
    const session = await prisma.userSession.findUnique({
      where: { id: req.params.sessionId },
    });
    if (!session || session.userId !== req.auth!.userId) {
      throw new AppError('الجلسة غير موجودة', 404, 'SESSION_NOT_FOUND');
    }

    await prisma.userSession.update({
      where: { id: session.id },
      data: { revokedAt: new Date() },
    });

    res.status(200).json({
      success: true,
      message: 'تم إنهاء الجلسة بنجاح',
    });
  } catch (err) {
    next(err);
  }
});
