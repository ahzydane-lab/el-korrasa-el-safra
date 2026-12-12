import { Request, Response, NextFunction } from 'express';
import { prisma } from '../config/prisma';
import { verifyAccessToken } from '../utils/crypto';

export async function optionalAuth(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      next();
      return;
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyAccessToken(token);
    const session = await prisma.userSession.findUnique({
      where: { id: payload.sid },
      include: { user: { select: { id: true, status: true } } },
    });

    if (
      session &&
      session.revokedAt === null &&
      session.expiresAt > new Date() &&
      session.userId === payload.sub &&
      session.user.status === 'ACTIVE'
    ) {
      req.auth = { userId: payload.sub, sessionId: payload.sid };
    }
  } catch {
    // Ignore invalid optional token for public guest access
  }
  next();
}
