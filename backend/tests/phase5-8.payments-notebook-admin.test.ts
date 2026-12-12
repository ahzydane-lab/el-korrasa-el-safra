import crypto from 'crypto';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import request from 'supertest';
import { env } from '../src/config/env';
import { signAccessToken } from '../src/utils/crypto';
import { signAdminToken } from '../src/modules/admin/admin.routes';

const store = {
  users: [
    { id: '00000000-0000-4000-8000-000000000001', status: 'ACTIVE' },
    { id: '00000000-0000-4000-8000-000000000002', status: 'ACTIVE' },
  ],
  sessions: [
    { id: 'sess-1', userId: '00000000-0000-4000-8000-000000000001', revokedAt: null, expiresAt: new Date(Date.now() + 86400000) },
    { id: 'sess-2', userId: '00000000-0000-4000-8000-000000000002', revokedAt: null, expiresAt: new Date(Date.now() + 86400000) },
  ],
  occasions: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      creatorId: '00000000-0000-4000-8000-000000000001',
      title: 'فرح محمد وسلمى',
      honoreeNames: 'محمد وسلمى',
      eventDate: new Date('2027-08-10'),
      status: 'UPCOMING',
      acceptsGifts: true,
      deletedAt: null,
      privacy: { level: 'PUBLIC_LINK' },
    },
  ],
  gifts: [] as any[],
  payments: [] as any[],
  transactions: [] as any[],
  webhooks: [] as any[],
  notifications: [] as any[],
  admins: [
    {
      id: '90000000-0000-4000-8000-000000000001',
      isActive: true,
      role: { name: 'SUPER_ADMIN', permissions: ['*'] },
    },
    {
      id: '90000000-0000-4000-8000-000000000002',
      isActive: true,
      role: { name: 'SUPPORT', permissions: ['users:read'] },
    },
  ],
  auditLogs: [] as any[],
  refunds: [] as any[],
};

let seq = 1;
const nextUuid = () => `40000000-0000-4000-8000-${(seq++).toString(16).padStart(12, '0')}`;

vi.mock('../src/config/prisma', () => {
  const prismaMock: any = {
    $transaction: async (fn: any) => fn(prismaMock),
    userSession: {
      findUnique: async ({ where }: any) => {
        const s = store.sessions.find((x) => x.id === where.id);
        if (!s) return null;
        return { ...s, user: store.users.find((u) => u.id === s.userId) };
      },
    },
    user: {
      count: async () => store.users.length,
      update: async ({ where, data }: any) => {
        const u = store.users.find((x) => x.id === where.id);
        Object.assign(u, data);
        return u;
      },
    },
    occasion: {
      findUnique: async ({ where }: any) => store.occasions.find((o) => o.id === where.id) ?? null,
      count: async () => store.occasions.length,
    },
    gift: {
      create: async ({ data }: any) => {
        const g = { id: nextUuid(), createdAt: new Date(), ...data };
        store.gifts.push(g);
        return g;
      },
      findUnique: async ({ where }: any) => {
        const g = store.gifts.find((x) => x.receiptNumber === where.receiptNumber);
        if (!g) return null;
        return {
          ...g,
          occasion: store.occasions.find((o) => o.id === g.occasionId),
          recipient: { profile: { fullName: 'محمد' } },
          payment: store.payments.find((p) => p.giftId === g.id),
        };
      },
      findMany: async ({ where }: any) => {
        return store.gifts
          .filter((g) => {
            if (where.senderUserId && g.senderUserId !== where.senderUserId) return false;
            if (where.recipientUserId && g.recipientUserId !== where.recipientUserId) return false;
            if (where.payment?.status) {
              const p = store.payments.find((px) => px.giftId === g.id);
              if (!p || p.status !== where.payment.status) return false;
            }
            return true;
          })
          .map((g) => ({
            ...g,
            occasion: store.occasions.find((o) => o.id === g.occasionId),
            payment: store.payments.find((p) => p.giftId === g.id),
          }));
      },
    },
    payment: {
      findUnique: async ({ where }: any) => {
        const p = store.payments.find(
          (x) =>
            (where.idempotencyKey && x.idempotencyKey === where.idempotencyKey) ||
            (where.providerOrderId && x.providerOrderId === where.providerOrderId)
        );
        if (!p) return null;
        const g = store.gifts.find((gx) => gx.id === p.giftId);
        return {
          ...p,
          gift: {
            ...g,
            occasion: store.occasions.find((o) => o.id === g.occasionId),
          },
        };
      },
      create: async ({ data }: any) => {
        const p = { id: nextUuid(), paidAt: null, createdAt: new Date(), ...data };
        store.payments.push(p);
        return p;
      },
      update: async ({ where, data }: any) => {
        const p = store.payments.find((x) => x.id === where.id);
        Object.assign(p, data);
        return p;
      },
      count: async () => store.payments.length,
      findMany: async ({ where }: any) =>
        store.payments.filter((p) => !where?.status || p.status === where.status),
    },
    paymentTransaction: {
      create: async ({ data }: any) => {
        const t = { id: nextUuid(), ...data };
        store.transactions.push(t);
        return t;
      },
    },
    paymentWebhook: {
      findUnique: async ({ where }: any) =>
        store.webhooks.find((w) => w.providerEventId === where.providerEventId) ?? null,
      create: async ({ data }: any) => {
        const w = { id: nextUuid(), ...data };
        store.webhooks.push(w);
        return w;
      },
    },
    notification: {
      create: async ({ data }: any) => {
        const n = { id: nextUuid(), isRead: false, createdAt: new Date(), ...data };
        store.notifications.push(n);
        return n;
      },
      findMany: async ({ where }: any) =>
        store.notifications.filter((n) => n.userId === where.userId),
      count: async ({ where }: any) =>
        store.notifications.filter((n) => n.userId === where.userId).length,
    },
    adminUser: {
      findUnique: async ({ where }: any) => store.admins.find((a) => a.id === where.id) ?? null,
    },
    auditLog: {
      create: async ({ data }: any) => {
        const l = { id: nextUuid(), ...data };
        store.auditLogs.push(l);
        return l;
      },
    },
    refund: {
      create: async ({ data }: any) => {
        const r = { id: nextUuid(), ...data };
        store.refunds.push(r);
        return r;
      },
    },
  };
  return { prisma: prismaMock };
});

import { createApp } from '../src/app';

describe('Phases 5-8: Gifts, Payments, Webhooks, Idempotency, Notebook, Notifications & Admin', () => {
  const app = createApp();
  const recipientToken = signAccessToken('00000000-0000-4000-8000-000000000001', 'sess-1');
  const senderToken = signAccessToken('00000000-0000-4000-8000-000000000002', 'sess-2');
  const superAdminToken = signAdminToken('90000000-0000-4000-8000-000000000001', 'SUPER_ADMIN');
  const supportAdminToken = signAdminToken('90000000-0000-4000-8000-000000000002', 'SUPPORT');

  beforeEach(() => {
    store.gifts = [];
    store.payments = [];
    store.transactions = [];
    store.webhooks = [];
    store.notifications = [];
    store.auditLogs = [];
    store.refunds = [];
  });

  it('enforces idempotency, verifies HMAC webhooks, hides anonymous sender, updates notebook stats, and sends notification', async () => {
    const idempKey = 'gift-idem-123456789';

    // 1. Initiate gift payment (500 EGP, anonymous)
    const initRes = await request(app)
      .post('/api/v1/payments/gifts/initiate')
      .set('Authorization', `Bearer ${senderToken}`)
      .send({
        occasionId: '30000000-0000-4000-8000-000000000001',
        amountEgp: 500,
        isAnonymous: true,
        message: 'ألف مبروك يا عرسان!',
        idempotencyKey: idempKey,
      });

    expect(initRes.status).toBe(201);
    expect(initRes.body.data.status).toBe('PROCESSING'); // Never SUCCESSFUL before webhook
    expect(initRes.body.data.totalAmountEgp).toBe(515.5); // 500 + 2.5% (12.5) + 3 = 515.5
    const receiptNumber = initRes.body.data.receiptNumber;
    const providerOrderId = store.payments[0].providerOrderId;

    // 2. Idempotent replay returns same payment without creating duplicate
    const replayRes = await request(app)
      .post('/api/v1/payments/gifts/initiate')
      .set('Authorization', `Bearer ${senderToken}`)
      .send({
        occasionId: '30000000-0000-4000-8000-000000000001',
        amountEgp: 500,
        idempotencyKey: idempKey,
      });
    expect(replayRes.status).toBe(200);
    expect(replayRes.body.idempotentReplay).toBe(true);
    expect(store.payments).toHaveLength(1);

    // 3. Reject invalid webhook signature
    const webhookPayload = {
      eventId: 'evt-999',
      orderId: providerOrderId,
      transactionId: 'tx-999',
      status: 'SUCCESSFUL',
      amountEgp: 515.5,
    };
    const badSigRes = await request(app)
      .post('/api/v1/payments/webhooks/sandbox_mock')
      .set('x-korrasa-signature', 'invalid-signature')
      .send(webhookPayload);
    expect(badSigRes.status).toBe(401);

    // 4. Valid signed webhook confirms payment & notifies recipient
    const validSig = crypto
      .createHmac('sha256', env.JWT_ACCESS_SECRET)
      .update(JSON.stringify(webhookPayload))
      .digest('hex');

    const okWebhookRes = await request(app)
      .post('/api/v1/payments/webhooks/sandbox_mock')
      .set('x-korrasa-signature', validSig)
      .send(webhookPayload);
    expect(okWebhookRes.status).toBe(200);
    expect(okWebhookRes.body.status).toBe('SUCCESSFUL');

    // Duplicate webhook is safely ignored
    const dupWebhookRes = await request(app)
      .post('/api/v1/payments/webhooks/sandbox_mock')
      .set('x-korrasa-signature', validSig)
      .send(webhookPayload);
    expect(dupWebhookRes.status).toBe(200);
    expect(dupWebhookRes.body.duplicate).toBe(true);

    // 5. Receipt shows anonymous sender
    const receiptRes = await request(app).get(`/api/v1/payments/receipts/${receiptNumber}`);
    expect(receiptRes.status).toBe(200);
    expect(receiptRes.body.data.paymentStatus).toBe('SUCCESSFUL');
    expect(receiptRes.body.data.senderName).toContain('مجهول');

    // 6. Recipient Notebook (كراستي) shows 500 EGP received & notification
    const statsRes = await request(app)
      .get('/api/v1/notebook/stats')
      .set('Authorization', `Bearer ${recipientToken}`);
    expect(statsRes.status).toBe(200);
    expect(statsRes.body.data.totalReceivedEgp).toBe(500);

    const notifRes = await request(app)
      .get('/api/v1/notifications')
      .set('Authorization', `Bearer ${recipientToken}`);
    expect(notifRes.status).toBe(200);
    expect(notifRes.body.data).toHaveLength(1);
    expect(notifRes.body.data[0].type).toBe('GIFT_RECEIVED');
  });

  it('enforces Admin RBAC permissions and logs audit trail on refunds', async () => {
    // Support admin cannot request refund
    const deniedRes = await request(app)
      .post('/api/v1/admin/payments/40000000-0000-4000-8000-000000000001/refund')
      .set('Authorization', `Bearer ${supportAdminToken}`)
      .send({ reason: 'طلب استرداد من العميل', amountEgp: 200 });
    expect(deniedRes.status).toBe(403);

    // Super admin can request refund & creates audit log
    const allowedRes = await request(app)
      .post('/api/v1/admin/payments/40000000-0000-4000-8000-000000000001/refund')
      .set('Authorization', `Bearer ${superAdminToken}`)
      .send({ reason: 'طلب استرداد معتمد', amountEgp: 200 });
    expect(allowedRes.status).toBe(201);
    expect(store.auditLogs).toHaveLength(1);
    expect(store.auditLogs[0].action).toBe('REFUND_REQUESTED');
  });
});
