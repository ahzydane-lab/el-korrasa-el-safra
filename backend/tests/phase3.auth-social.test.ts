import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { normalizeEgyptPhone, maskPhoneNumber } from '../src/utils/egyptPhone';
import { generateOtpCode, sha256, signAccessToken, verifyAccessToken } from '../src/utils/crypto';

// In-memory mock store for Prisma integration tests
const store = {
  users: [] as any[],
  profiles: [] as any[],
  otps: [] as any[],
  sessions: [] as any[],
  devices: [] as any[],
  blocks: [] as any[],
  friendRequests: [] as any[],
  friendships: [] as any[],
  groups: [] as any[],
  groupMembers: [] as any[],
};

let seq = 1;
const nextUuid = () => {
  const hex = (seq++).toString(16).padStart(12, '0');
  return `00000000-0000-4000-8000-${hex}`;
};

vi.mock('../src/config/prisma', () => {
  const prismaMock: any = {
    $transaction: async (fn: any) => fn(prismaMock),
    user: {
      findUnique: async ({ where, include }: any) => {
        const u = store.users.find(
          (x) => (where.id && x.id === where.id) || (where.phoneNumber && x.phoneNumber === where.phoneNumber) || (where.username && x.username === where.username)
        );
        if (!u) return null;
        if (!include) return { ...u };
        return {
          ...u,
          profile: store.profiles.find((p) => p.userId === u.id) ?? null,
          notificationSettings: { pushEnabled: true },
        };
      },
      findFirst: async ({ where }: any) => {
        return store.users.find((x) => {
          if (where.username && x.username !== where.username) return false;
          if (where.NOT?.id && x.id === where.NOT.id) return false;
          return true;
        }) ?? null;
      },
      findMany: async ({ where }: any) => {
        const excluded = new Set(where.id?.notIn ?? []);
        return store.users
          .filter((u) => !excluded.has(u.id) && u.status === (where.status ?? 'ACTIVE'))
          .map((u) => ({
            ...u,
            profile: store.profiles.find((p) => p.userId === u.id) ?? null,
          }));
      },
      create: async ({ data }: any) => {
        const id = nextUuid();
        const user = {
          id,
          phoneNumber: data.phoneNumber,
          phoneVerifiedAt: data.phoneVerifiedAt ?? null,
          username: data.username ?? null,
          status: data.status ?? 'ACTIVE',
          createdAt: new Date(),
        };
        store.users.push(user);
        const profile = {
          id: nextUuid(),
          userId: id,
          fullName: data.profile?.create?.fullName ?? '',
          bio: null,
          avatarUrl: null,
          city: null,
          allowSearchByPhone: true,
          showOccasionsToFriends: true,
        };
        store.profiles.push(profile);
        return { ...user, profile };
      },
      update: async ({ where, data }: any) => {
        const u = store.users.find((x) => x.id === where.id);
        Object.assign(u, data);
        return {
          ...u,
          profile: store.profiles.find((p) => p.userId === u.id) ?? null,
        };
      },
    },
    userProfile: {
      update: async ({ where, data }: any) => {
        const p = store.profiles.find((x) => x.userId === where.userId);
        Object.assign(p, data);
        return p;
      },
    },
    otpVerification: {
      create: async ({ data }: any) => {
        const rec = { id: nextUuid(), attempts: 0, maxAttempts: 5, verifiedAt: null, createdAt: new Date(), ...data };
        store.otps.push(rec);
        return rec;
      },
      findFirst: async ({ where }: any) => {
        return [...store.otps]
          .reverse()
          .find(
            (o) =>
              o.phoneNumber === where.phoneNumber &&
              o.purpose === where.purpose &&
              o.verifiedAt === null
          ) ?? null;
      },
      update: async ({ where, data }: any) => {
        const o = store.otps.find((x) => x.id === where.id);
        if (data.attempts?.increment) {
          o.attempts += data.attempts.increment;
        } else {
          Object.assign(o, data);
        }
        return o;
      },
    },
    device: {
      upsert: async ({ where, create, update }: any) => {
        let d = store.devices.find(
          (x) =>
            x.userId === where.userId_deviceUuid.userId &&
            x.deviceUuid === where.userId_deviceUuid.deviceUuid
        );
        if (d) {
          Object.assign(d, update);
        } else {
          d = { id: nextUuid(), isActive: true, lastSeenAt: new Date(), ...create };
          store.devices.push(d);
        }
        return d;
      },
    },
    userSession: {
      create: async ({ data }: any) => {
        const s = { id: nextUuid(), revokedAt: null, createdAt: new Date(), ...data };
        store.sessions.push(s);
        return s;
      },
      findUnique: async ({ where, include }: any) => {
        const s = store.sessions.find((x) => x.id === where.id);
        if (!s) return null;
        if (!include) return s;
        return {
          ...s,
          user: store.users.find((u) => u.id === s.userId),
        };
      },
      findFirst: async ({ where }: any) => {
        return (
          store.sessions.find(
            (s) =>
              s.refreshTokenHash === where.refreshTokenHash &&
              s.revokedAt === null &&
              s.expiresAt > new Date()
          ) ?? null
        );
      },
      update: async ({ where, data }: any) => {
        const s = store.sessions.find((x) => x.id === where.id);
        Object.assign(s, data);
        return s;
      },
      updateMany: async ({ where, data }: any) => {
        for (const s of store.sessions) {
          if (s.userId === where.userId && s.revokedAt === null) {
            Object.assign(s, data);
          }
        }
      },
    },
    userBlock: {
      findMany: async ({ where }: any) => {
        const uid = where.OR[0].blockerId;
        return store.blocks.filter((b) => b.blockerId === uid || b.blockedId === uid);
      },
      findFirst: async ({ where }: any) => {
        return (
          store.blocks.find((b) =>
            where.OR.some((c: any) => c.blockerId === b.blockerId && c.blockedId === b.blockedId)
          ) ?? null
        );
      },
      upsert: async ({ create }: any) => {
        const exists = store.blocks.find(
          (b) => b.blockerId === create.blockerId && b.blockedId === create.blockedId
        );
        if (exists) return exists;
        const b = { id: nextUuid(), ...create };
        store.blocks.push(b);
        return b;
      },
    },
    friendRequest: {
      findFirst: async ({ where }: any) => {
        return (
          store.friendRequests.find((fr) =>
            where.OR.some(
              (c: any) =>
                c.senderId === fr.senderId &&
                c.receiverId === fr.receiverId &&
                fr.status === c.status
            )
          ) ?? null
        );
      },
      findUnique: async ({ where }: any) =>
        store.friendRequests.find((fr) => fr.id === where.id) ?? null,
      upsert: async ({ where, create }: any) => {
        const fr = {
          id: nextUuid(),
          senderId: where.senderId_receiverId.senderId,
          receiverId: where.senderId_receiverId.receiverId,
          status: create.status,
          createdAt: new Date(),
        };
        store.friendRequests.push(fr);
        return fr;
      },
      update: async ({ where, data }: any) => {
        const fr = store.friendRequests.find((x) => x.id === where.id);
        Object.assign(fr, data);
        return fr;
      },
      deleteMany: async () => {},
    },
    friendship: {
      findUnique: async ({ where }: any) =>
        store.friendships.find(
          (f) =>
            f.userAId === where.userAId_userBId.userAId &&
            f.userBId === where.userAId_userBId.userBId
        ) ?? null,
      upsert: async ({ create }: any) => {
        const f = { id: nextUuid(), createdAt: new Date(), ...create };
        store.friendships.push(f);
        return f;
      },
      findMany: async ({ where }: any) => {
        const uid = where.OR[0].userAId;
        return store.friendships
          .filter((f) => f.userAId === uid || f.userBId === uid)
          .map((f) => {
            const uA = store.users.find((u) => u.id === f.userAId);
            const uB = store.users.find((u) => u.id === f.userBId);
            return {
              ...f,
              userA: { ...uA, profile: store.profiles.find((p) => p.userId === uA.id) },
              userB: { ...uB, profile: store.profiles.find((p) => p.userId === uB.id) },
            };
          });
      },
      deleteMany: async ({ where }: any) => {
        store.friendships = store.friendships.filter(
          (f) => !(f.userAId === where.userAId && f.userBId === where.userBId)
        );
      },
    },
    group: {
      create: async ({ data }: any) => {
        const g = { id: nextUuid(), ownerId: data.ownerId, name: data.name, createdAt: new Date() };
        store.groups.push(g);
        const m = { id: nextUuid(), groupId: g.id, userId: data.ownerId, role: 'OWNER' };
        store.groupMembers.push(m);
        return { ...g, members: [m] };
      },
      findUnique: async ({ where }: any) => store.groups.find((g) => g.id === where.id) ?? null,
    },
    groupMember: {
      upsert: async ({ where, create }: any) => {
        const exists = store.groupMembers.find(
          (m) =>
            m.groupId === where.groupId_userId.groupId &&
            m.userId === where.groupId_userId.userId
        );
        if (exists) return exists;
        const m = { id: nextUuid(), ...create };
        store.groupMembers.push(m);
        return m;
      },
    },
  };
  return { prisma: prismaMock };
});

import { createApp } from '../src/app';

describe('Phase 3: Egyptian Phone, OTP Auth, Profiles, Friends & Groups', () => {
  const app = createApp();

  beforeEach(() => {
    store.users = [];
    store.profiles = [];
    store.otps = [];
    store.sessions = [];
    store.devices = [];
    store.blocks = [];
    store.friendRequests = [];
    store.friendships = [];
    store.groups = [];
    store.groupMembers = [];
  });

  it('normalizes valid Egyptian phone numbers and rejects invalid ones', () => {
    expect(normalizeEgyptPhone('01012345678')).toBe('+201012345678');
    expect(normalizeEgyptPhone('+20 11 2345 6789')).toBe('+201123456789');
    expect(normalizeEgyptPhone('00201555555555')).toBe('+201555555555');
    expect(maskPhoneNumber('+201012345678')).toBe('+2010****678');
    expect(() => normalizeEgyptPhone('01912345678')).toThrow();
    expect(() => normalizeEgyptPhone('+14155551234')).toThrow();
  });

  it('generates 6-digit OTPs and verifies JWT access tokens', () => {
    const code = generateOtpCode();
    expect(code).toMatch(/^\d{6}$/);
    expect(sha256(code)).toHaveLength(64);
    const token = signAccessToken('user-1', 'session-1');
    const decoded = verifyAccessToken(token);
    expect(decoded.sub).toBe('user-1');
    expect(decoded.sid).toBe('session-1');
  });

  it('completes full OTP registration, friend request acceptance, group creation, and account deletion', async () => {
    // 1. Register User A (Ahmed)
    const otpReqA = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '01011111111', purpose: 'REGISTER' });
    expect(otpReqA.status).toBe(200);
    expect(otpReqA.body.devCode).toMatch(/^\d{6}$/);

    // Invalid OTP check
    const badVerify = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({ phoneNumber: '01011111111', code: '000000', purpose: 'REGISTER', fullName: 'أحمد' });
    expect(badVerify.status).toBe(400);

    // Valid OTP verify
    const verifyA = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({
        phoneNumber: '01011111111',
        code: otpReqA.body.devCode,
        purpose: 'REGISTER',
        fullName: 'أحمد محمود',
        username: 'ahmed_eg',
        device: { deviceUuid: 'dev-a-1', platform: 'android', deviceName: 'Samsung A54' },
      });
    expect(verifyA.status).toBe(200);
    const tokenA = verifyA.body.data.accessToken;
    const userAId = verifyA.body.data.user.id;

    // 2. Register User B (Sara)
    const otpReqB = await request(app)
      .post('/api/v1/auth/otp/request')
      .send({ phoneNumber: '01222222222', purpose: 'REGISTER' });
    const verifyB = await request(app)
      .post('/api/v1/auth/otp/verify')
      .send({
        phoneNumber: '01222222222',
        code: otpReqB.body.devCode,
        purpose: 'REGISTER',
        fullName: 'سارة علي',
        username: 'sara_eg',
      });
    const tokenB = verifyB.body.data.accessToken;
    const userBId = verifyB.body.data.user.id;

    // 3. Search users without exposing phone numbers
    const searchRes = await request(app)
      .get('/api/v1/users/search?q=sara')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.data).toHaveLength(1);
    expect(searchRes.body.data[0].phoneNumber).toBeUndefined();

    // 4. Send & Accept Friend Request
    const reqFriend = await request(app)
      .post('/api/v1/social/friends/request')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ receiverId: userBId });
    expect(reqFriend.status).toBe(201);

    const acceptRes = await request(app)
      .post(`/api/v1/social/friends/requests/${reqFriend.body.data.id}/respond`)
      .set('Authorization', `Bearer ${tokenB}`)
      .send({ action: 'ACCEPTED' });
    expect(acceptRes.status).toBe(200);

    const friendsList = await request(app)
      .get('/api/v1/social/friends')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(friendsList.status).toBe(200);
    expect(friendsList.body.data).toHaveLength(1);
    expect(friendsList.body.data[0].id).toBe(userBId);

    // 5. Create Group & Add Friend
    const groupRes = await request(app)
      .post('/api/v1/social/groups')
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ name: 'العائلة' });
    expect(groupRes.status).toBe(201);

    const addMemRes = await request(app)
      .post(`/api/v1/social/groups/${groupRes.body.data.id}/members`)
      .set('Authorization', `Bearer ${tokenA}`)
      .send({ userId: userBId });
    expect(addMemRes.status).toBe(201);

    // 6. Delete Account & verify token is immediately invalidated
    const delRes = await request(app)
      .delete('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(delRes.status).toBe(200);

    const meAfterDelete = await request(app)
      .get('/api/v1/users/me')
      .set('Authorization', `Bearer ${tokenA}`);
    expect(meAfterDelete.status).toBe(401);
    expect(userAId).toBeTruthy();
  });
});
