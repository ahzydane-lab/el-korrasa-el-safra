import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { verifyAccessToken } from '../utils/crypto';
import { AppError } from './errorHandler';

export interface AuthContext {
  userId: string;
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export async function requireAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new AppError('يرجى تسجيل الدخول للمتابعة', 401, 'UNAUTHORIZED');
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);

    const session = await prisma.userSession.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { id: true, status: true } } },
    });

    if (
      !session ||
      session.revokedAt !== null ||
      session.expiresAt <= new Date() ||
      session.userId !== payload.sub ||
      session.user.status !== 'ACTIVE'
    ) {
      throw new AppError('انتهت صلاحية الجلسة، يرجى تسجيل الدخول مرة أخرى', 401, 'SESSION_INVALID');
    }

    req.auth = { userId: payload.sub, sessionId: payload.sid };
    next();
  } catch (err) {
    if (err instanceof AppError) {
      next(err);
      return;
    }
    next(new AppError('رمز المصادقة غير صالح', 401, 'INVALID_TOKEN'));
  }
}
