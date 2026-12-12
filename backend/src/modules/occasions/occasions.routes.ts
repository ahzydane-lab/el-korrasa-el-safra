import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middlewares/errorHandler';
import { requireAuth } from '../../middlewares/auth';
import { optionalAuth } from '../../middlewares/optionalAuth';

export const occasionsRouter = Router();

const createOccasionSchema = z.object({
  occasionTypeId: z.string().uuid(),
  customTypeName: z.string().max(80).optional(),
  title: z.string().min(3).max(160),
  honoreeNames: z.string().min(2).max(200),
  description: z.string().max(2000).optional(),
  coverImageUrl: z.string().url().optional(),
  eventDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'صيغة التاريخ يجب أن تكون YYYY-MM-DD'),
  startTime: z.string().regex(/^\d{2}:\d{2}$/, 'صيغة الوقت يجب أن تكون HH:mm'),
  endTime: z.string().regex(/^\d{2}:\d{2}$/).optional(),
  venueAddress: z.string().min(3).max(255),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
  mapsUrl: z.string().url().optional(),
  acceptsGifts: z.boolean().default(true),
  privacyLevel: z
    .enum(['PUBLIC_LINK', 'FRIENDS_ONLY', 'INVITED_ONLY', 'SPECIFIC_GROUPS'])
    .default('FRIENDS_ONLY'),
  allowGuestListView: z.boolean().default(false),
  allowPublicGifts: z.boolean().default(true),
  allowedGroupIds: z.array(z.string().uuid()).optional(),
  invitedUserIds: z.array(z.string().uuid()).optional(),
  guests: z
    .array(
      z.object({
        guestName: z.string().min(2).max(120),
        guestPhone: z.string().max(20).optional(),
      })
    )
    .optional(),
});

const updateOccasionSchema = createOccasionSchema.partial();

const rsvpSchema = z.object({
  status: z.enum(['GOING', 'MAYBE', 'DECLINED']),
});

const inviteUsersSchema = z.object({
  userIds: z.array(z.string().uuid()).min(1),
});

function generateShareSlug(): string {
  return crypto.randomBytes(6).toString('base64url');
}

function buildShareUrl(slug: string): string {
  return `${env.PUBLIC_WEB_URL}/o/${slug}`;
}

function computeCountdownDays(eventDate: Date): number {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const target = new Date(eventDate.getFullYear(), eventDate.getMonth(), eventDate.getDate());
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

async function assertOccasionAccess(occasion: any, viewerId?: string): Promise<void> {
  if (occasion.deletedAt || occasion.status === 'HIDDEN_BY_ADMIN') {
    throw new AppError('المناسبة غير متاحة', 404, 'OCCASION_NOT_FOUND');
  }

  if (viewerId && occasion.creatorId === viewerId) {
    return;
  }

  const level = occasion.privacy?.level ?? 'FRIENDS_ONLY';
  if (level === 'PUBLIC_LINK') {
    return;
  }

  if (!viewerId) {
    throw new AppError('هذه المناسبة خاصة، يرجى تسجيل الدخول للعرض', 401, 'AUTH_REQUIRED');
  }

  if (level === 'FRIENDS_ONLY') {
    const [userAId, userBId] =
      viewerId < occasion.creatorId
        ? [viewerId, occasion.creatorId]
        : [occasion.creatorId, viewerId];
    const friendship = await prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    if (!friendship) {
      throw new AppError('هذه المناسبة متاحة للأصدقاء المقبولين فقط', 403, 'FRIENDS_ONLY');
    }
    return;
  }

  if (level === 'INVITED_ONLY') {
    const invite = await prisma.occasionInvitation.findUnique({
      where: { occasionId_invitedUserId: { occasionId: occasion.id, invitedUserId: viewerId } },
    });
    if (!invite) {
      throw new AppError('هذه المناسبة متاحة للمدعوين فقط', 403, 'INVITED_ONLY');
    }
    return;
  }

  if (level === 'SPECIFIC_GROUPS') {
    const allowedGroupIds: string[] = (occasion.privacy?.allowedGroups ?? []).map(
      (g: any) => g.groupId
    );
    if (allowedGroupIds.length === 0) {
      throw new AppError('غير مصرح لك بعرض هذه المناسبة', 403, 'FORBIDDEN');
    }
    const membership = await prisma.groupMember.findFirst({
      where: { userId: viewerId, groupId: { in: allowedGroupIds } },
    });
    if (!membership) {
      throw new AppError('هذه المناسبة مخصصة لمجموعات محددة فقط', 403, 'GROUP_ONLY');
    }
  }
}

occasionsRouter.get('/types', async (_req, res, next) => {
  try {
    const types = await prisma.occasionType.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    res.status(200).json({ success: true, data: types });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.post('/', requireAuth, async (req, res, next) => {
  try {
    const body = createOccasionSchema.parse(req.body);
    const creatorId = req.auth!.userId;

    const occasionType = await prisma.occasionType.findUnique({
      where: { id: body.occasionTypeId },
    });
    if (!occasionType || !occasionType.isActive) {
      throw new AppError('نوع المناسبة غير صالح', 400, 'INVALID_OCCASION_TYPE');
    }

    const shareSlug = generateShareSlug();

    const occasion = await prisma.occasion.create({
      data: {
        creatorId,
        occasionTypeId: body.occasionTypeId,
        customTypeName: body.customTypeName,
        title: body.title,
        honoreeNames: body.honoreeNames,
        description: body.description,
        coverImageUrl: body.coverImageUrl,
        eventDate: new Date(`${body.eventDate}T00:00:00.000Z`),
        startTime: body.startTime,
        endTime: body.endTime,
        venueAddress: body.venueAddress,
        latitude: body.latitude,
        longitude: body.longitude,
        mapsUrl: body.mapsUrl,
        shareSlug,
        acceptsGifts: body.acceptsGifts,
        privacy: {
          create: {
            level: body.privacyLevel,
            allowGuestListView: body.allowGuestListView,
            allowPublicGifts: body.allowPublicGifts,
            ...(body.allowedGroupIds?.length
              ? {
                  allowedGroups: {
                    create: body.allowedGroupIds.map((groupId) => ({ groupId })),
                  },
                }
              : {}),
          },
        },
        ...(body.invitedUserIds?.length
          ? {
              invitations: {
                create: body.invitedUserIds.map((invitedUserId) => ({ invitedUserId })),
              },
            }
          : {}),
        ...(body.guests?.length
          ? {
              guests: {
                create: body.guests.map((g) => ({
                  guestName: g.guestName,
                  guestPhone: g.guestPhone,
                })),
              },
            }
          : {}),
      },
      include: {
        occasionType: true,
        privacy: { include: { allowedGroups: true } },
        invitations: true,
        guests: true,
      },
    });

    res.status(201).json({
      success: true,
      data: {
        ...occasion,
        shareUrl: buildShareUrl(occasion.shareSlug),
        countdownDays: computeCountdownDays(occasion.eventDate),
      },
    });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.get('/feed', requireAuth, async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const friendships = await prisma.friendship.findMany({
      where: { OR: [{ userAId: userId }, { userBId: userId }] },
      select: { userAId: true, userBId: true },
    });
    const friendIds = friendships.map((f) => (f.userAId === userId ? f.userBId : f.userAId));

    const occasions = await prisma.occasion.findMany({
      where: {
        deletedAt: null,
        status: { in: ['UPCOMING', 'ONGOING'] },
        OR: [
          { creatorId: userId },
          {
            creatorId: { in: friendIds },
            privacy: { level: { in: ['PUBLIC_LINK', 'FRIENDS_ONLY'] } },
          },
          {
            invitations: { some: { invitedUserId: userId } },
          },
        ],
      },
      include: {
        occasionType: true,
        creator: {
          select: {
            id: true,
            username: true,
            profile: { select: { fullName: true, avatarUrl: true } },
          },
        },
        invitations: {
          where: { invitedUserId: userId },
          select: { rsvpStatus: true },
        },
      },
      orderBy: { eventDate: 'asc' },
      take: 30,
    });

    res.status(200).json({
      success: true,
      data: occasions.map((o) => ({
        ...o,
        shareUrl: buildShareUrl(o.shareSlug),
        countdownDays: computeCountdownDays(o.eventDate),
      })),
    });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.get('/share/:slug', optionalAuth, async (req, res, next) => {
  try {
    const occasion = await prisma.occasion.findUnique({
      where: { shareSlug: req.params.slug },
      include: {
        occasionType: true,
        creator: {
          select: {
            id: true,
            username: true,
            profile: { select: { fullName: true, avatarUrl: true } },
          },
        },
        privacy: { include: { allowedGroups: true } },
        invitations: true,
        guests: true,
      },
    });

    if (!occasion) {
      throw new AppError('المناسبة غير موجودة', 404, 'OCCASION_NOT_FOUND');
    }

    await assertOccasionAccess(occasion, req.auth?.userId);

    const isOwner = req.auth?.userId === occasion.creatorId;
    const confirmedCount =
      occasion.invitations.filter((i) => i.rsvpStatus === 'GOING').length +
      occasion.guests.filter((g) => g.rsvpStatus === 'GOING').length;
    const totalInvited = occasion.invitations.length + occasion.guests.length;

    res.status(200).json({
      success: true,
      data: {
        id: occasion.id,
        title: occasion.title,
        honoreeNames: occasion.honoreeNames,
        description: occasion.description,
        coverImageUrl: occasion.coverImageUrl,
        eventDate: occasion.eventDate,
        startTime: occasion.startTime,
        endTime: occasion.endTime,
        venueAddress: occasion.venueAddress,
        latitude: occasion.latitude,
        longitude: occasion.longitude,
        mapsUrl: occasion.mapsUrl,
        shareSlug: occasion.shareSlug,
        shareUrl: buildShareUrl(occasion.shareSlug),
        status: occasion.status,
        acceptsGifts: occasion.acceptsGifts,
        countdownDays: computeCountdownDays(occasion.eventDate),
        occasionType: occasion.occasionType,
        creator: occasion.creator,
        stats: { totalInvited, confirmedCount },
        guests: isOwner || occasion.privacy?.allowGuestListView ? occasion.guests : undefined,
      },
    });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.patch('/:id', requireAuth, async (req, res, next) => {
  try {
    const body = updateOccasionSchema.parse(req.body);
    const existing = await prisma.occasion.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.deletedAt) {
      throw new AppError('المناسبة غير موجودة', 404, 'OCCASION_NOT_FOUND');
    }
    if (existing.creatorId !== req.auth!.userId) {
      throw new AppError('غير مصرح لك بتعديل هذه المناسبة', 403, 'FORBIDDEN');
    }

    const updated = await prisma.occasion.update({
      where: { id: existing.id },
      data: {
        ...(body.title !== undefined ? { title: body.title } : {}),
        ...(body.honoreeNames !== undefined ? { honoreeNames: body.honoreeNames } : {}),
        ...(body.description !== undefined ? { description: body.description } : {}),
        ...(body.coverImageUrl !== undefined ? { coverImageUrl: body.coverImageUrl } : {}),
        ...(body.eventDate !== undefined
          ? { eventDate: new Date(`${body.eventDate}T00:00:00.000Z`) }
          : {}),
        ...(body.startTime !== undefined ? { startTime: body.startTime } : {}),
        ...(body.endTime !== undefined ? { endTime: body.endTime } : {}),
        ...(body.venueAddress !== undefined ? { venueAddress: body.venueAddress } : {}),
        ...(body.mapsUrl !== undefined ? { mapsUrl: body.mapsUrl } : {}),
        ...(body.acceptsGifts !== undefined ? { acceptsGifts: body.acceptsGifts } : {}),
      },
    });

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.post('/:id/cancel', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.occasion.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.deletedAt) {
      throw new AppError('المناسبة غير موجودة', 404, 'OCCASION_NOT_FOUND');
    }
    if (existing.creatorId !== req.auth!.userId) {
      throw new AppError('غير مصرح لك بإلغاء هذه المناسبة', 403, 'FORBIDDEN');
    }

    const updated = await prisma.occasion.update({
      where: { id: existing.id },
      data: {
        status: 'CANCELLED',
        acceptsGifts: false,
        cancelledReason: typeof req.body?.reason === 'string' ? req.body.reason : null,
      },
    });

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const existing = await prisma.occasion.findUnique({ where: { id: req.params.id } });
    if (!existing || existing.deletedAt) {
      throw new AppError('المناسبة غير موجودة', 404, 'OCCASION_NOT_FOUND');
    }
    if (existing.creatorId !== req.auth!.userId) {
      throw new AppError('غير مصرح لك بحذف هذه المناسبة', 403, 'FORBIDDEN');
    }

    await prisma.occasion.update({
      where: { id: existing.id },
      data: { deletedAt: new Date() },
    });

    res.status(200).json({ success: true, message: 'تم حذف المناسبة بنجاح' });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.post('/:id/rsvp', requireAuth, async (req, res, next) => {
  try {
    const { status } = rsvpSchema.parse(req.body);
    const userId = req.auth!.userId;

    const invitation = await prisma.occasionInvitation.findUnique({
      where: {
        occasionId_invitedUserId: {
          occasionId: req.params.id,
          invitedUserId: userId,
        },
      },
    });
    if (!invitation) {
      throw new AppError('لم يتم العثور على دعوة لك في هذه المناسبة', 404, 'INVITATION_NOT_FOUND');
    }

    const updated = await prisma.occasionInvitation.update({
      where: { id: invitation.id },
      data: { rsvpStatus: status, respondedAt: new Date() },
    });

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

occasionsRouter.post('/:id/invitations', requireAuth, async (req, res, next) => {
  try {
    const { userIds } = inviteUsersSchema.parse(req.body);
    const occasion = await prisma.occasion.findUnique({ where: { id: req.params.id } });
    if (!occasion || occasion.deletedAt) {
      throw new AppError('المناسبة غير موجودة', 404, 'OCCASION_NOT_FOUND');
    }
    if (occasion.creatorId !== req.auth!.userId) {
      throw new AppError('غير مصرح لك بدعوة أشخاص لهذه المناسبة', 403, 'FORBIDDEN');
    }

    const created = await Promise.all(
      userIds.map((uid) =>
        prisma.occasionInvitation.upsert({
          where: {
            occasionId_invitedUserId: { occasionId: occasion.id, invitedUserId: uid },
          },
          update: {},
          create: { occasionId: occasion.id, invitedUserId: uid },
        })
      )
    );

    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});
