import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { signAccessToken } from '../src/utils/crypto';

const store = {
  users: [
    { id: '00000000-0000-4000-8000-000000000001', status: 'ACTIVE', username: 'owner' },
    { id: '00000000-0000-4000-8000-000000000002', status: 'ACTIVE', username: 'stranger' },
    { id: '00000000-0000-4000-8000-000000000003', status: 'ACTIVE', username: 'invited_friend' },
  ],
  sessions: [
    { id: 'sess-1', userId: '00000000-0000-4000-8000-000000000001', revokedAt: null, expiresAt: new Date(Date.now() + 86400000) },
    { id: 'sess-2', userId: '00000000-0000-4000-8000-000000000002', revokedAt: null, expiresAt: new Date(Date.now() + 86400000) },
    { id: 'sess-3', userId: '00000000-0000-4000-8000-000000000003', revokedAt: null, expiresAt: new Date(Date.now() + 86400000) },
  ],
  occasionTypes: [
    { id: '10000000-0000-4000-8000-000000000001', slug: 'wedding', nameAr: 'الأفراح والزواج', isActive: true },
  ],
  occasions: [] as any[],
  invitations: [] as any[],
  friendships: [] as any[],
};

let seq = 10;
const nextUuid = () => `20000000-0000-4000-8000-${(seq++).toString(16).padStart(12, '0')}`;

vi.mock('../src/config/prisma', () => {
  const prismaMock: any = {
    userSession: {
      findUnique: async ({ where }: any) => {
        const s = store.sessions.find((x) => x.id === where.id);
        if (!s) return null;
        return { ...s, user: store.users.find((u) => u.id === s.userId) };
      },
    },
    occasionType: {
      findMany: async () => store.occasionTypes,
      findUnique: async ({ where }: any) => store.occasionTypes.find((t) => t.id === where.id) ?? null,
    },
    friendship: {
      findUnique: async () => null,
      findMany: async () => [],
    },
    occasion: {
      create: async ({ data }: any) => {
        const id = nextUuid();
        const occ = {
          id,
          creatorId: data.creatorId,
          occasionTypeId: data.occasionTypeId,
          title: data.title,
          honoreeNames: data.honoreeNames,
          eventDate: data.eventDate,
          startTime: data.startTime,
          venueAddress: data.venueAddress,
          shareSlug: data.shareSlug,
          status: 'UPCOMING',
          acceptsGifts: data.acceptsGifts,
          deletedAt: null,
          privacy: {
            level: data.privacy.create.level,
            allowGuestListView: data.privacy.create.allowGuestListView,
            allowPublicGifts: data.privacy.create.allowPublicGifts,
            allowedGroups: [],
          },
          guests: [],
          invitations: [],
        };
        if (data.invitations?.create) {
          for (const inv of data.invitations.create) {
            const rec = {
              id: nextUuid(),
              occasionId: id,
              invitedUserId: inv.invitedUserId,
              rsvpStatus: 'PENDING',
            };
            store.invitations.push(rec);
            occ.invitations.push(rec);
          }
        }
        store.occasions.push(occ);
        return occ;
      },
      findUnique: async ({ where }: any) => {
        const occ = store.occasions.find(
          (o) => (where.id && o.id === where.id) || (where.shareSlug && o.shareSlug === where.shareSlug)
        );
        if (!occ) return null;
        return {
          ...occ,
          occasionType: store.occasionTypes[0],
          creator: { id: occ.creatorId, username: 'owner', profile: { fullName: 'صاحب المناسبة', avatarUrl: null } },
          invitations: store.invitations.filter((i) => i.occasionId === occ.id),
        };
      },
      update: async ({ where, data }: any) => {
        const occ = store.occasions.find((o) => o.id === where.id);
        Object.assign(occ, data);
        return occ;
      },
    },
    occasionInvitation: {
      findUnique: async ({ where }: any) => {
        const k = where.occasionId_invitedUserId;
        return store.invitations.find((i) => i.occasionId === k.occasionId && i.invitedUserId === k.invitedUserId) ?? null;
      },
      update: async ({ where, data }: any) => {
        const inv = store.invitations.find((i) => i.id === where.id);
        Object.assign(inv, data);
        return inv;
      },
    },
  };
  return { prisma: prismaMock };
});

import { createApp } from '../src/app';

describe('Phase 4: Occasions, Privacy, Share Links, Ownership & RSVP', () => {
  const app = createApp();
  const ownerToken = signAccessToken('00000000-0000-4000-8000-000000000001', 'sess-1');
  const strangerToken = signAccessToken('00000000-0000-4000-8000-000000000002', 'sess-2');
  const invitedToken = signAccessToken('00000000-0000-4000-8000-000000000003', 'sess-3');

  beforeEach(() => {
    store.occasions = [];
    store.invitations = [];
  });

  it('creates an INVITED_ONLY occasion, blocks strangers, allows invited user RSVP, and enforces owner-only edits', async () => {
    const createRes = await request(app)
      .post('/api/v1/occasions')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        occasionTypeId: '10000000-0000-4000-8000-000000000001',
        title: 'فرح كريم ونور',
        honoreeNames: 'كريم ونور',
        eventDate: '2027-06-15',
        startTime: '20:00',
        venueAddress: 'قاعة اللؤلؤة، الإسكندرية',
        privacyLevel: 'INVITED_ONLY',
        invitedUserIds: ['00000000-0000-4000-8000-000000000003'],
      });

    expect(createRes.status).toBe(201);
    const { id, shareSlug, shareUrl } = createRes.body.data;
    expect(shareUrl).toContain(shareSlug);

    // Unauthenticated guest blocked on INVITED_ONLY
    const guestRes = await request(app).get(`/api/v1/occasions/share/${shareSlug}`);
    expect(guestRes.status).toBe(401);

    // Non-invited user blocked
    const strangerRes = await request(app)
      .get(`/api/v1/occasions/share/${shareSlug}`)
      .set('Authorization', `Bearer ${strangerToken}`);
    expect(strangerRes.status).toBe(403);

    // Invited user allowed & can RSVP
    const invitedRes = await request(app)
      .get(`/api/v1/occasions/share/${shareSlug}`)
      .set('Authorization', `Bearer ${invitedToken}`);
    expect(invitedRes.status).toBe(200);

    const rsvpRes = await request(app)
      .post(`/api/v1/occasions/${id}/rsvp`)
      .set('Authorization', `Bearer ${invitedToken}`)
      .send({ status: 'GOING' });
    expect(rsvpRes.status).toBe(200);
    expect(rsvpRes.body.data.rsvpStatus).toBe('GOING');

    // Stranger cannot edit occasion
    const editByStranger = await request(app)
      .patch(`/api/v1/occasions/${id}`)
      .set('Authorization', `Bearer ${strangerToken}`)
      .send({ title: 'تعديل غير مصرح' });
    expect(editByStranger.status).toBe(403);

    // Owner can edit occasion
    const editByOwner = await request(app)
      .patch(`/api/v1/occasions/${id}`)
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({ title: 'فرح كريم ونور - المحدث' });
    expect(editByOwner.status).toBe(200);
  });

  it('allows web guests without an account to view PUBLIC_LINK occasions', async () => {
    const createRes = await request(app)
      .post('/api/v1/occasions')
      .set('Authorization', `Bearer ${ownerToken}`)
      .send({
        occasionTypeId: '10000000-0000-4000-8000-000000000001',
        title: 'سبوع المولود آدم',
        honoreeNames: 'آدم',
        eventDate: '2027-01-20',
        startTime: '18:00',
        venueAddress: 'المعادي، القاهرة',
        privacyLevel: 'PUBLIC_LINK',
      });

    const { shareSlug } = createRes.body.data;
    const publicRes = await request(app).get(`/api/v1/occasions/share/${shareSlug}`);
    expect(publicRes.status).toBe(200);
    expect(publicRes.body.data.title).toBe('سبوع المولود آدم');
  });
});
