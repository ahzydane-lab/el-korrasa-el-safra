import { Router } from 'express';
import { prisma } from '../../config/prisma';
import { requireAuth } from '../../middlewares/auth';

export const notebookRouter = Router();

notebookRouter.use(requireAuth);

notebookRouter.get('/occasions', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const filter = String(req.query.filter ?? 'all'); // all | created | invited | attending | upcoming | past
    const now = new Date();

    const where: any = { deletedAt: null };
    if (filter === 'created') {
      where.creatorId = userId;
    } else if (filter === 'invited') {
      where.invitations = { some: { invitedUserId: userId } };
    } else if (filter === 'attending') {
      where.invitations = { some: { invitedUserId: userId, rsvpStatus: 'GOING' } };
    } else {
      where.OR = [
        { creatorId: userId },
        { invitations: { some: { invitedUserId: userId } } },
      ];
    }

    if (filter === 'upcoming') {
      where.eventDate = { gte: now };
    } else if (filter === 'past') {
      where.eventDate = { lt: now };
    }

    const occasions = await prisma.occasion.findMany({
      where,
      include: { occasionType: true },
      orderBy: { eventDate: 'desc' },
    });

    res.status(200).json({ success: true, data: occasions });
  } catch (err) {
    next(err);
  }
});

notebookRouter.get('/gifts/sent', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const status = req.query.status ? String(req.query.status) : undefined;

    const gifts = await prisma.gift.findMany({
      where: {
        senderUserId: userId,
        ...(status ? { payment: { status: status as any } } : {}),
      },
      include: {
        occasion: { select: { id: true, title: true, occasionType: true } },
        recipient: { select: { profile: { select: { fullName: true } } } },
        payment: { select: { status: true, paidAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({ success: true, data: gifts });
  } catch (err) {
    next(err);
  }
});

notebookRouter.get('/gifts/received', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const status = req.query.status ? String(req.query.status) : undefined;

    const gifts = await prisma.gift.findMany({
      where: {
        recipientUserId: userId,
        ...(status ? { payment: { status: status as any } } : {}),
      },
      include: {
        occasion: { select: { id: true, title: true, occasionType: true } },
        payment: { select: { status: true, paidAt: true } },
      },
      orderBy: { createdAt: 'desc' },
    });

    res.status(200).json({
      success: true,
      data: gifts.map((g) => ({
        id: g.id,
        occasion: g.occasion,
        senderDisplayName: g.isAnonymous ? 'فاعل خير' : g.senderDisplayName,
        isAnonymous: g.isAnonymous,
        amountEgp: Number(g.amountEgp),
        message: g.message,
        receiptNumber: g.receiptNumber,
        status: g.payment?.status ?? 'PENDING',
        receivedAt: g.payment?.paidAt ?? g.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

notebookRouter.get('/stats', async (req, res, next) => {
  try {
    const userId = req.auth!.userId;
    const now = new Date();

    const [sentGifts, receivedGifts, totalOccasions, upcomingOccasions] = await Promise.all([
      prisma.gift.findMany({
        where: { senderUserId: userId, payment: { status: 'SUCCESSFUL' } },
        select: { amountEgp: true },
      }),
      prisma.gift.findMany({
        where: { recipientUserId: userId, payment: { status: 'SUCCESSFUL' } },
        select: { amountEgp: true },
      }),
      prisma.occasion.count({ where: { creatorId: userId, deletedAt: null } }),
      prisma.occasion.count({
        where: {
          deletedAt: null,
          eventDate: { gte: now },
          OR: [{ creatorId: userId }, { invitations: { some: { invitedUserId: userId } } }],
        },
      }),
    ]);

    const totalSentEgp = sentGifts.reduce((sum, g) => sum + Number(g.amountEgp), 0);
    const totalReceivedEgp = receivedGifts.reduce((sum, g) => sum + Number(g.amountEgp), 0);

    res.status(200).json({
      success: true,
      data: {
        totalSentEgp,
        totalReceivedEgp,
        totalOccasions,
        upcomingOccasions,
        currency: 'EGP',
      },
    });
  } catch (err) {
    next(err);
  }
});
