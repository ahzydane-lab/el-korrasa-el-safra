import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction, Router } from 'express';
import { z } from 'zod';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { AppError } from '../../middlewares/errorHandler';

export const adminRouter = Router();

interface AdminAuthContext {
  adminId: string;
  roleName: string;
  permissions: string[];
}

declare global {
  namespace Express {
    interface Request {
      adminAuth?: AdminAuthContext;
    }
  }
}

export function signAdminToken(adminId: string, roleName: string): string {
  return jwt.sign({ sub: adminId, role: roleName, type: 'admin' }, env.ADMIN_JWT_SECRET, {
    expiresIn: '8h',
  });
}

async function requireAdmin(req: Request, _res: Response, next: NextFunction): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
      throw new AppError('يرجى تسجيل الدخول كمشرف', 401, 'ADMIN_UNAUTHORIZED');
    }
    const token = authHeader.slice(7).trim();
    const decoded = jwt.verify(token, env.ADMIN_JWT_SECRET) as {
      sub: string;
      role: string;
      type: string;
    };
    if (decoded.type !== 'admin') {
      throw new AppError('رمز المشرف غير صالح', 401, 'ADMIN_INVALID_TOKEN');
    }

    const admin = await prisma.adminUser.findUnique({
      where: { id: decoded.sub },
      include: { role: true },
    });
    if (!admin || !admin.isActive) {
      throw new AppError('حساب المشرف غير نشط', 403, 'ADMIN_INACTIVE');
    }

    req.adminAuth = {
      adminId: admin.id,
      roleName: admin.role.name,
      permissions: Array.isArray(admin.role.permissions)
        ? (admin.role.permissions as string[])
        : [],
    };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('غير مصرح بالوصول إلى لوحة الإدارة', 401, 'ADMIN_UNAUTHORIZED'));
  }
}

function requirePermission(permission: string) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const perms = req.adminAuth?.permissions ?? [];
    if (!perms.includes('*') && !perms.includes(permission)) {
      next(new AppError('ليس لديك صلاحية تنفيذ هذا الإجراء', 403, 'ADMIN_FORBIDDEN'));
      return;
    }
    next();
  };
}

adminRouter.post('/login', async (req, res, next) => {
  try {
    const { email, password } = z
      .object({ email: z.string().email(), password: z.string().min(6) })
      .parse(req.body);

    const admin = await prisma.adminUser.findUnique({
      where: { email },
      include: { role: true },
    });
    if (!admin || !admin.isActive) {
      throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
    }

    const hash = crypto.createHash('sha256').update(password).digest('hex');
    if (admin.passwordHash !== hash) {
      throw new AppError('بيانات الدخول غير صحيحة', 401, 'INVALID_CREDENTIALS');
    }

    const token = signAdminToken(admin.id, admin.role.name);
    res.status(200).json({
      success: true,
      data: {
        token,
        admin: {
          id: admin.id,
          email: admin.email,
          fullName: admin.fullName,
          role: admin.role.name,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.use(requireAdmin);

adminRouter.get('/dashboard', async (_req, res, next) => {
  try {
    const [totalUsers, activeUsers, totalOccasions, totalPayments, successfulPayments, failedPayments] =
      await Promise.all([
        prisma.user.count(),
        prisma.user.count({ where: { status: 'ACTIVE' } }),
        prisma.occasion.count({ where: { deletedAt: null } }),
        prisma.payment.count(),
        prisma.payment.findMany({
          where: { status: 'SUCCESSFUL' },
          select: { totalAmountEgp: true },
        }),
        prisma.payment.count({ where: { status: 'FAILED' } }),
      ]);

    const totalVolumeEgp = successfulPayments.reduce((s, p) => s + Number(p.totalAmountEgp), 0);

    res.status(200).json({
      success: true,
      data: {
        totalUsers,
        activeUsers,
        totalOccasions,
        totalPayments,
        successfulCount: successfulPayments.length,
        failedCount: failedPayments,
        totalVolumeEgp,
        currency: 'EGP',
      },
    });
  } catch (err) {
    next(err);
  }
});

adminRouter.patch('/users/:userId/status', requirePermission('users:suspend'), async (req, res, next) => {
  try {
    const { status } = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED', 'BANNED']) }).parse(req.body);
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: req.params.userId },
        data: { status },
      });
      await tx.auditLog.create({
        data: {
          adminUserId: req.adminAuth!.adminId,
          actorType: 'ADMIN',
          actorId: req.adminAuth!.adminId,
          action: 'USER_STATUS_CHANGED',
          entityType: 'USER',
          entityId: u.id,
          afterState: { status },
        },
      });
      return u;
    });
    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/occasion-types', requirePermission('occasions:moderate'), async (req, res, next) => {
  try {
    const body = z
      .object({
        slug: z.string().min(2).max(50),
        nameAr: z.string().min(2).max(80),
        nameEn: z.string().min(2).max(80),
        icon: z.string().max(50).optional(),
        colorHex: z.string().max(10).optional(),
      })
      .parse(req.body);

    const created = await prisma.occasionType.create({
      data: { ...body, isSystem: false, isActive: true },
    });
    res.status(201).json({ success: true, data: created });
  } catch (err) {
    next(err);
  }
});

adminRouter.post('/payments/:paymentId/refund', requirePermission('payments:refund'), async (req, res, next) => {
  try {
    const { reason, amountEgp } = z
      .object({ reason: z.string().min(3).max(300), amountEgp: z.number().positive() })
      .parse(req.body);

    const refund = await prisma.$transaction(async (tx) => {
      const r = await tx.refund.create({
        data: {
          paymentId: req.params.paymentId,
          requestedByAdmin: req.adminAuth!.adminId,
          amountEgp,
          reason,
          status: 'REQUESTED',
        },
      });
      await tx.auditLog.create({
        data: {
          adminUserId: req.adminAuth!.adminId,
          actorType: 'ADMIN',
          actorId: req.adminAuth!.adminId,
          action: 'REFUND_REQUESTED',
          entityType: 'PAYMENT',
          entityId: req.params.paymentId,
          afterState: { amountEgp, reason },
        },
      });
      return r;
    });

    res.status(201).json({ success: true, data: refund });
  } catch (err) {
    next(err);
  }
});
