import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middlewares/errorHandler';
import { requireAuth } from '../../middlewares/auth';
import { normalizeEgyptPhone } from '../../utils/egyptPhone';

export const usersRouter = Router();

usersRouter.use(requireAuth);

const updateProfileSchema = z.object({
  fullName: z.string().min(2).max(120).optional(),
  username: z
    .string()
    .min(3)
    .max(50)
    .regex(/^[a-zA-Z0-9_]+$/)
    .optional(),
  bio: z.string().max(500).nullable().optional(),
  avatarUrl: z.string().url().nullable().optional(),
  city: z.string().max(80).nullable().optional(),
  allowSearchByPhone: z.boolean().optional(),
  showOccasionsToFriends: z.boolean().optional(),
});

const reportSchema = z.object({
  targetType: z.enum(['USER', 'OCCASION', 'GIFT_MESSAGE']),
  reportedUserId: z.string().uuid().optional(),
  occasionId: z.string().uuid().optional(),
  giftId: z.string().uuid().optional(),
  reason: z.string().min(3).max(120),
  details: z.string().max(1000).optional(),
});

usersRouter.get('/me', async (req, res, next) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.auth!.userId },
      include: { profile: true, notificationSettings: true },
    });
    if (!user) {
      throw new AppError('المستخدم غير موجود', 404, 'USER_NOT_FOUND');
    }

    res.status(200).json({
      success: true,
      data: {
        id: user.id,
        username: user.username,
        phoneNumber: user.phoneNumber,
        status: user.status,
        profile: user.profile,
        notificationSettings: user.notificationSettings,
      },
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch('/me', async (req, res, next) => {
  try {
    const body = updateProfileSchema.parse(req.body);
    const userId = req.auth!.userId;

    if (body.username) {
      const existing = await prisma.user.findFirst({
        where: { username: body.username, NOT: { id: userId } },
      });
      if (existing) {
        throw new AppError('اسم المستخدم مستخدم بالفعل', 409, 'USERNAME_TAKEN');
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      if (body.username !== undefined) {
        await tx.user.update({
          where: { id: userId },
          data: { username: body.username },
        });
      }

      const profile = await tx.userProfile.update({
        where: { userId },
        data: {
          ...(body.fullName !== undefined ? { fullName: body.fullName } : {}),
          ...(body.bio !== undefined ? { bio: body.bio } : {}),
          ...(body.avatarUrl !== undefined ? { avatarUrl: body.avatarUrl } : {}),
          ...(body.city !== undefined ? { city: body.city } : {}),
          ...(body.allowSearchByPhone !== undefined
            ? { allowSearchByPhone: body.allowSearchByPhone }
            : {}),
          ...(body.showOccasionsToFriends !== undefined
            ? { showOccasionsToFriends: body.showOccasionsToFriends }
            : {}),
        },
      });
      return profile;
    });

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.get('/search', async (req, res, next) => {
  try {
    const q = String(req.query.q ?? '').trim();
    if (q.length < 2) {
      throw new AppError('يرجى إدخال كلمتين أو حرفين على الأقل للبحث', 422, 'QUERY_TOO_SHORT');
    }

    const userId = req.auth!.userId;

    // Exclude users blocked by or blocking the requester
    const blocks = await prisma.userBlock.findMany({
      where: {
        OR: [{ blockerId: userId }, { blockedId: userId }],
      },
      select: { blockerId: true, blockedId: true },
    });
    const blockedIds = new Set<string>([userId]);
    for (const b of blocks) {
      blockedIds.add(b.blockerId);
      blockedIds.add(b.blockedId);
    }

    let normalizedPhone: string | null = null;
    try {
      if (/^[+0-9\s\-()]+$/.test(q)) {
        normalizedPhone = normalizeEgyptPhone(q);
      }
    } catch {
      normalizedPhone = null;
    }

    const users = await prisma.user.findMany({
      where: {
        id: { notIn: Array.from(blockedIds) },
        status: 'ACTIVE',
        OR: [
          { username: { contains: q, mode: 'insensitive' } },
          { profile: { fullName: { contains: q, mode: 'insensitive' } } },
          ...(normalizedPhone
            ? [
                {
                  AND: [
                    { phoneNumber: normalizedPhone },
                    { profile: { allowSearchByPhone: true } },
                  ],
                },
              ]
            : []),
        ],
      },
      take: 20,
      select: {
        id: true,
        username: true,
        profile: {
          select: {
            fullName: true,
            avatarUrl: true,
            bio: true,
            city: true,
          },
        },
      },
    });

    // Never expose phone numbers in search results
    res.status(200).json({
      success: true,
      data: users.map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.profile?.fullName ?? '',
        avatarUrl: u.profile?.avatarUrl ?? null,
        bio: u.profile?.bio ?? null,
        city: u.profile?.city ?? null,
      })),
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/:userId/block', async (req, res, next) => {
  try {
    const blockerId = req.auth!.userId;
    const blockedId = req.params.userId;
    if (blockerId === blockedId) {
      throw new AppError('لا يمكنك حظر نفسك', 400, 'CANNOT_BLOCK_SELF');
    }

    const [userAId, userBId] = blockerId < blockedId ? [blockerId, blockedId] : [blockedId, blockerId];

    await prisma.$transaction(async (tx) => {
      await tx.userBlock.upsert({
        where: { blockerId_blockedId: { blockerId, blockedId } },
        update: {},
        create: { blockerId, blockedId },
      });

      // Remove existing friendship and pending friend requests
      await tx.friendship.deleteMany({ where: { userAId, userBId } });
      await tx.friendRequest.deleteMany({
        where: {
          OR: [
            { senderId: blockerId, receiverId: blockedId },
            { senderId: blockedId, receiverId: blockerId },
          ],
        },
      });
    });

    res.status(200).json({
      success: true,
      message: 'تم حظر المستخدم وإزالة أي صداقة مرتبطة',
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/:userId/block', async (req, res, next) => {
  try {
    await prisma.userBlock.deleteMany({
      where: {
        blockerId: req.auth!.userId,
        blockedId: req.params.userId,
      },
    });

    res.status(200).json({
      success: true,
      message: 'تم إلغاء حظر المستخدم',
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.post('/reports', async (req, res, next) => {
  try {
    const body = reportSchema.parse(req.body);
    const report = await prisma.report.create({
      data: {
        reporterUserId: req.auth!.userId,
        targetType: body.targetType,
        reportedUserId: body.reportedUserId,
        occasionId: body.occasionId,
        giftId: body.giftId,
        reason: body.reason,
        details: body.details,
      },
    });

    res.status(201).json({
      success: true,
      message: 'تم استلام البلاغ وسيتم مراجعته من فريق الإدارة',
      data: { id: report.id, status: report.status },
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.delete('/me', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const now = new Date();

    await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          status: 'DELETED',
          deletionRequestedAt: now,
          deletedAt: now,
        },
      });
      await tx.userSession.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now },
      });
    });

    res.status(200).json({
      success: true,
      message: 'تم حذف الحساب وإنهاء جميع الجلسات النشطة وفق سياسة الخصوصية',
    });
  } catch (err) {
    next(err);
  }
});
