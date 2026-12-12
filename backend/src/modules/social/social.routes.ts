import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { AppError } from '../../middlewares/errorHandler';
import { requireAuth } from '../../middlewares/auth';

export const socialRouter = Router();

socialRouter.use(requireAuth);

const friendRequestSchema = z.object({
  receiverId: z.string().uuid(),
});

const respondRequestSchema = z.object({
  action: z.enum(['ACCEPTED', 'REJECTED']),
});

const createGroupSchema = z.object({
  name: z.string().min(2).max(100),
  description: z.string().max(300).optional(),
  icon: z.string().max(50).optional(),
});

const addGroupMemberSchema = z.object({
  userId: z.string().uuid(),
});

function canonicalPair(a: string, b: string): [string, string] {
  return a < b ? [a, b] : [b, a];
}

socialRouter.post('/friends/request', async (req, res, next) => {
  try {
    const { receiverId } = friendRequestSchema.parse(req.body);
    const senderId = req.auth!.userId;

    if (senderId === receiverId) {
      throw new AppError('لا يمكنك إرسال طلب صداقة لنفسك', 400, 'SELF_FRIEND_REQUEST');
    }

    const receiver = await prisma.user.findUnique({ where: { id: receiverId } });
    if (!receiver || receiver.status !== 'ACTIVE') {
      throw new AppError('المستخدم غير موجود', 404, 'USER_NOT_FOUND');
    }

    const blocked = await prisma.userBlock.findFirst({
      where: {
        OR: [
          { blockerId: senderId, blockedId: receiverId },
          { blockerId: receiverId, blockedId: senderId },
        ],
      },
    });
    if (blocked) {
      throw new AppError('لا يمكن إرسال طلب صداقة لهذا المستخدم', 403, 'USER_BLOCKED');
    }

    const [userAId, userBId] = canonicalPair(senderId, receiverId);
    const existingFriendship = await prisma.friendship.findUnique({
      where: { userAId_userBId: { userAId, userBId } },
    });
    if (existingFriendship) {
      throw new AppError('أنتما أصدقاء بالفعل', 409, 'ALREADY_FRIENDS');
    }

    const existingReq = await prisma.friendRequest.findFirst({
      where: {
        OR: [
          { senderId, receiverId, status: 'PENDING' },
          { senderId: receiverId, receiverId: senderId, status: 'PENDING' },
        ],
      },
    });
    if (existingReq) {
      throw new AppError('يوجد طلب صداقة معلق بالفعل بينكما', 409, 'REQUEST_PENDING');
    }

    const request = await prisma.friendRequest.upsert({
      where: { senderId_receiverId: { senderId, receiverId } },
      update: { status: 'PENDING', respondedAt: null },
      create: { senderId, receiverId, status: 'PENDING' },
    });

    res.status(201).json({
      success: true,
      data: request,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/friends/requests', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const [incoming, outgoing] = await Promise.all([
      prisma.friendRequest.findMany({
        where: { receiverId: userId, status: 'PENDING' },
        include: {
          sender: {
            select: {
              id: true,
              username: true,
              profile: { select: { fullName: true, avatarUrl: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
      prisma.friendRequest.findMany({
        where: { senderId: userId, status: 'PENDING' },
        include: {
          receiver: {
            select: {
              id: true,
              username: true,
              profile: { select: { fullName: true, avatarUrl: true } },
            },
          },
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    res.status(200).json({
      success: true,
      data: { incoming, outgoing },
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/friends/requests/:requestId/respond', async (req, res, next) => {
  try {
    const { action } = respondRequestSchema.parse(req.body);
    const userId = req.auth!.userId;

    const friendRequest = await prisma.friendRequest.findUnique({
      where: { id: req.params.requestId },
    });

    if (!friendRequest || friendRequest.receiverId !== userId) {
      throw new AppError('طلب الصداقة غير موجود', 404, 'REQUEST_NOT_FOUND');
    }
    if (friendRequest.status !== 'PENDING') {
      throw new AppError('تم الرد على طلب الصداقة مسبقًا', 400, 'REQUEST_ALREADY_HANDLED');
    }

    const updated = await prisma.$transaction(async (tx) => {
      const reqUpdated = await tx.friendRequest.update({
        where: { id: friendRequest.id },
        data: { status: action, respondedAt: new Date() },
      });

      if (action === 'ACCEPTED') {
        const [userAId, userBId] = canonicalPair(friendRequest.senderId, friendRequest.receiverId);
        await tx.friendship.upsert({
          where: { userAId_userBId: { userAId, userBId } },
          update: {},
          create: { userAId, userBId },
        });
      }

      return reqUpdated;
    });

    res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/friends', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const friendships = await prisma.friendship.findMany({
      where: {
        OR: [{ userAId: userId }, { userBId: userId }],
      },
      include: {
        userA: {
          select: {
            id: true,
            username: true,
            profile: { select: { fullName: true, avatarUrl: true, city: true } },
          },
        },
        userB: {
          select: {
            id: true,
            username: true,
            profile: { select: { fullName: true, avatarUrl: true, city: true } },
          },
        },
      },
    });

    const friends = friendships.map((f) => {
      const other = f.userAId === userId ? f.userB : f.userA;
      return {
        friendshipId: f.id,
        id: other.id,
        username: other.username,
        fullName: other.profile?.fullName ?? '',
        avatarUrl: other.profile?.avatarUrl ?? null,
        city: other.profile?.city ?? null,
        since: f.createdAt,
      };
    });

    res.status(200).json({
      success: true,
      data: friends,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.delete('/friends/:friendId', async (req, res, next) => {
  try {
    const [userAId, userBId] = canonicalPair(req.auth!.userId, req.params.friendId);
    await prisma.friendship.deleteMany({ where: { userAId, userBId } });

    res.status(200).json({
      success: true,
      message: 'تم حذف الصديق بنجاح',
    });
  } catch (err) {
    next(err);
  }
});

// ==========================================
// GROUPS (العائلة، الأصدقاء، زملاء العمل...)
// ==========================================

socialRouter.post('/groups', async (req, res, next) => {
  try {
    const body = createGroupSchema.parse(req.body);
    const ownerId = req.auth!.userId;

    const group = await prisma.group.create({
      data: {
        ownerId,
        name: body.name,
        description: body.description,
        icon: body.icon,
        members: {
          create: {
            userId: ownerId,
            role: 'OWNER',
          },
        },
      },
      include: {
        members: true,
      },
    });

    res.status(201).json({
      success: true,
      data: group,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.get('/groups', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const groups = await prisma.group.findMany({
      where: {
        members: { some: { userId } },
      },
      include: {
        members: {
          include: {
            user: {
              select: {
                id: true,
                username: true,
                profile: { select: { fullName: true, avatarUrl: true } },
              },
            },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      success: true,
      data: groups,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.post('/groups/:groupId/members', async (req, res, next) => {
  try {
    const { userId: targetUserId } = addGroupMemberSchema.parse(req.body);
    const requesterId = req.auth!.userId;

    const group = await prisma.group.findUnique({ where: { id: req.params.groupId } });
    if (!group) {
      throw new AppError('المجموعة غير موجودة', 404, 'GROUP_NOT_FOUND');
    }
    if (group.ownerId !== requesterId) {
      throw new AppError('فقط منشئ المجموعة يمكنه إضافة أعضاء', 403, 'FORBIDDEN');
    }

    const member = await prisma.groupMember.upsert({
      where: { groupId_userId: { groupId: group.id, userId: targetUserId } },
      update: {},
      create: {
        groupId: group.id,
        userId: targetUserId,
        role: 'MEMBER',
      },
    });

    res.status(201).json({
      success: true,
      data: member,
    });
  } catch (err) {
    next(err);
  }
});

socialRouter.delete('/groups/:groupId/members/:memberId', async (req, res, next) => {
  try {
    const requesterId = req.auth!.userId;
    const group = await prisma.group.findUnique({ where: { id: req.params.groupId } });
    if (!group) {
      throw new AppError('المجموعة غير موجودة', 404, 'GROUP_NOT_FOUND');
    }
    if (group.ownerId !== requesterId && req.params.memberId !== requesterId) {
      throw new AppError('غير مصرح لك بإزالة هذا العضو', 403, 'FORBIDDEN');
    }

    await prisma.groupMember.deleteMany({
      where: { groupId: group.id, userId: req.params.memberId },
    });

    res.status(200).json({
      success: true,
      message: 'تمت إزالة العضو من المجموعة',
    });
  } catch (err) {
    next(err);
  }
});
