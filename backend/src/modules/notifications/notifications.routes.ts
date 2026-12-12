import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';

export const notificationsRouter = Router();

notificationsRouter.use(requireAuth);

const settingsSchema = z.object({
  pushEnabled: z.boolean().optional(),
  friendRequests: z.boolean().optional(),
  occasionInvitations: z.boolean().optional(),
  occasionReminders: z.boolean().optional(),
  giftsAndPayments: z.boolean().optional(),
  adminAnnouncements: z.boolean().optional(),
});

notificationsRouter.get('/', async (req, res, next) => {
  try {
    const page = Math.max(1, Number(req.query.page ?? 1));
    const limit = Math.min(50, Math.max(1, Number(req.query.limit ?? 20)));

    const [items, total] = await Promise.all([
      prisma.notification.findMany({
        where: { userId: req.auth!.userId },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.notification.count({ where: { userId: req.auth!.userId } }),
    ]);

    res.status(200).json({
      success: true,
      data: items,
      pagination: { page, limit, total },
    });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/:id/read', async (req, res, next) => {
  try {
    await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.auth!.userId },
      data: { isRead: true, readAt: new Date() },
    });
    res.status(200).json({ success: true });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.get('/settings', async (req, res, next) => {
  try {
    const settings = await prisma.userNotificationSetting.upsert({
      where: { userId: req.auth!.userId },
      update: {},
      create: { userId: req.auth!.userId },
    });
    res.status(200).json({ success: true, data: settings });
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch('/settings', async (req, res, next) => {
  try {
    const body = settingsSchema.parse(req.body);
    const updated = await prisma.userNotificationSetting.upsert({
      where: { userId: req.auth!.userId },
      update: body,
      create: { userId: req.auth!.userId, ...body },
    });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});
