import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export function generateOtpCode(): string {
  return crypto.randomInt(100000, 999999).toString();
}

export function sha256(value: string): string {
  return crypto.createHash('sha256').update(value).digest('hex');
}

export function generateRandomToken(bytes = 40): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export interface AccessTokenPayload {
  sub: string;
  sid: string;
  type: 'access';
}

export function signAccessToken(userId: string, sessionId: string): string {
  return jwt.sign(
    { sub: userId, sid: sessionId, type: 'access' } satisfies AccessTokenPayload,
    env.JWT_ACCESS_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'] }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  const decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
  if (decoded.type !== 'access' || !decoded.sub || !decoded.sid) {
    throw new Error('Invalid access token payload');
  }
  return decoded;
}
