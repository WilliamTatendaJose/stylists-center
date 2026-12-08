import 'dotenv/config';
import { randomUUID } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AdminAgentsService } from './admin-agents.service';
import { PrismaService } from '../prisma/prisma.service';
import { settingsFor } from '../settings/settings.service';
import type { Env } from '../../config/env';

/** Against real Postgres (sc_test), like the other admin specs. */
const TEST_DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://sc:sc@localhost:5433/sc_test';
const BASE_ENV: Env = {
  NODE_ENV: 'test',
  PORT: 4000,
  TRUST_PROXY_HOPS: 1,
  ADMIN_MFA_REQUIRED: false,
  DATABASE_URL: TEST_DATABASE_URL,
  REDIS_URL: 'redis://localhost:6380',
  STORAGE_DRIVER: 'local',
  UPLOAD_DIR: 'uploads',
  S3_REGION: 'auto',
  JWT_ACCESS_SECRET: 'test-access-secret-at-least-32-characters-long',
  JWT_REFRESH_PEPPER: 'test-refresh-pepper-at-least-32-characters-long',
  ADMIN_JWT_ACCESS_SECRET: 'test-admin-access-secret-at-least-32-characters-long',
  ADMIN_JWT_REFRESH_PEPPER: 'test-admin-refresh-pepper-at-least-32-characters-long',
  ADMIN_WEB_ORIGIN: 'http://localhost:5173',
  PAYMENT_PROVIDER: 'fake',
  PESEPAY_SANDBOX: false,
  PESEPAY_CURRENCY_CODE: 'USD',
  PESEPAY_MOBILE_METHOD_CODE: 'PZW211',
  COIN_USD_CENTS: 50,
  CASH_OUT_MIN_USD_CENTS: 500,
  OSRM_BASE_URL: 'https://router.project-osrm.org',
  EXPO_PUSH_API_URL: 'https://push.invalid/send',
  ANDROID_PLAY_STORE_URL: 'https://play.google.com/store/apps/details?id=zw.co.stylistscenter.app',
};

const DAY = 24 * 60 * 60 * 1000;
const page = { limit: 200, offset: 0 };
const tag = randomUUID().slice(0, 6).toUpperCase();

describe('AdminAgentsService', () => {
  let prisma: PrismaService;
  let agents: AdminAgentsService;
  let cityId: string;
  let adminId: string;
  let cycleDays: number;
  const userIds: string[] = [];
  const agentIds: string[] = [];

  async function makeAgent(
    name: string,
    data: { paidUntil?: Date | null; status?: string; verified?: boolean } = {},
  ) {
    const user = await prisma.user.create({
      data: {
        phone: `+26377${String(Math.floor(Math.random() * 9_000_000) + 1_000_000)}`,
        displayName: `${name} ${tag}`,
        cityId,
        verificationStatus: data.verified ? 'verified' : 'unverified',
      },
    });
    userIds.push(user.id);
    const agent = await prisma.agent.create({
      data: {
        userId: user.id,
        referralCode: `T${tag}${String(agentIds.length)}`,
        verificationStatus: data.verified ? 'verified' : 'unverified',
        status: data.status ?? 'active',
        subscriptionPaidUntil: data.paidUntil ?? null,
      },
    });
    agentIds.push(agent.id);
    return agent;
  }

  /** A recruit linked to a recruiter with a pending reward of 7 coins. */
  async function recruitOf(recruiterAgentId: string, name: string, verified: boolean) {
    const recruit = await makeAgent(name, { verified });
    await prisma.referral.create({
      data: {
        agentId: recruiterAgentId,
        referredName: name,
        referredUserId: recruit.userId,
        coinsAwarded: 7,
      },
    });
    return recruit;
  }

  const referralOf = (recruitUserId: string) =>
    prisma.referral.findUniqueOrThrow({ where: { referredUserId: recruitUserId } });

  beforeAll(async () => {
    prisma = new PrismaService(new ConfigService<Env, true>(BASE_ENV));
    await prisma.onModuleInit();
    agents = new AdminAgentsService(prisma);
    cycleDays = await settingsFor(prisma).get('subscriptionCycleDays');
    const city = await prisma.city.create({
      data: {
        name: `admin-agents-test-${tag}`,
        timezone: 'Africa/Harare',
        centroidLat: -17.8252,
        centroidLng: 31.0335,
        bboxWest: 30.9,
        bboxSouth: -18.0,
        bboxEast: 31.2,
        bboxNorth: -17.6,
      },
    });
    cityId = city.id;
    const admin = await prisma.adminUser.create({
      data: {
        email: `agents-${tag.toLowerCase()}@example.com`,
        passwordHash: 'x',
        displayName: 'Agent Desk',
        role: 'owner',
      },
    });
    adminId = admin.id;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { adminActorId: adminId } });
    await prisma.walletTransaction.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.payment.deleteMany({ where: { agentId: { in: agentIds } } });
    await prisma.storeSubscription.deleteMany({ where: { agentId: { in: agentIds } } });
    await prisma.referral.deleteMany({ where: { agentId: { in: agentIds } } });
    await prisma.agent.deleteMany({ where: { id: { in: agentIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.adminUser.delete({ where: { id: adminId } });
    await prisma.city.delete({ where: { id: cityId } });
    await prisma.onModuleDestroy();
  });

  it('filters by subscription state and suspension, searches name and referral code, and shows the store state', async () => {
    const active = await makeAgent('Active', { paidUntil: new Date(Date.now() + DAY) });
    const lapsed = await makeAgent('Lapsed', { paidUntil: new Date(Date.now() - DAY) });
    const never = await makeAgent('Never');
    const suspended = await makeAgent('Suspended', { status: 'suspended' });
    await prisma.storeSubscription.create({
      data: {
        platform: 'google_play',
        externalId: `token-${tag}`,
        userId: active.userId,
        agentId: active.id,
        productId: 'agent_fee',
        status: 'active',
        expiresAt: new Date(Date.now() + DAY),
        autoRenewing: true,
      },
    });
    const ids = async (filter: 'active' | 'lapsed' | 'never' | 'suspended') =>
      (await agents.list({ q: tag, filter, page })).items.map((r) => r.agentId);

    expect(await ids('active')).toEqual([active.id]);
    expect(await ids('lapsed')).toEqual([lapsed.id]);
    expect((await ids('never')).sort()).toEqual([never.id, suspended.id].sort());
    expect(await ids('suspended')).toEqual([suspended.id]);

    const byCode = await agents.list({ q: lapsed.referralCode.toLowerCase(), page });
    expect(byCode.items.map((r) => r.agentId)).toEqual([lapsed.id]);
    const row = (await agents.list({ q: tag, page })).items.find((r) => r.agentId === active.id);
    expect(row).toMatchObject({ subscriptionActive: true, storeStatus: 'active' });

    const store = await agents.listStoreSubscriptions({ q: `Active ${tag}`, page });
    expect(store.items).toHaveLength(1);
    expect(store.items[0]).toMatchObject({
      agentId: active.id,
      displayName: `Active ${tag}`,
      productId: 'agent_fee',
      autoRenewing: true,
    });
    expect(
      (await agents.listStoreSubscriptions({ q: tag, status: 'expired', page })).items,
    ).toEqual([]);
  });

  it('suspends and reinstates, with a reason in the audit trail, and ignores a repeat', async () => {
    const agent = await makeAgent('Toggle');
    const suspended = await agents.setStatus(adminId, agent.id, {
      status: 'suspended',
      note: 'Fake recruits',
    });
    expect(suspended.agent.status).toBe('suspended');
    await agents.setStatus(adminId, agent.id, { status: 'suspended', note: 'Again' });
    const back = await agents.setStatus(adminId, agent.id, {
      status: 'active',
      note: 'Cleared',
    });
    expect(back.agent.status).toBe('active');
    expect(back.actions.map((a) => a.action)).toEqual([
      'AGENTS reinstate: Cleared',
      'AGENTS suspend: Fake recruits',
    ]);
    expect(back.actions[0]?.adminName).toBe('Agent Desk');
  });

  it('records a cash payment: a ledger row, whole cycles of cover, and the recruiter paid', async () => {
    const recruiter = await makeAgent('Recruiter');
    const recruit = await recruitOf(recruiter.id, 'Paying Recruit', true);
    const before = Date.now();
    const detail = await agents.recordPayment(adminId, recruit.id, {
      method: 'cash',
      cycles: 2,
      amountUsdCents: 1000,
      note: 'Paid at the office',
    });

    const paidUntil = new Date(detail.agent.subscriptionPaidUntil ?? 0).getTime();
    expect(paidUntil).toBeGreaterThanOrEqual(before + 2 * cycleDays * DAY);
    expect(paidUntil).toBeLessThan(Date.now() + 2 * cycleDays * DAY + 1000);
    expect(detail.payments).toHaveLength(1);
    expect(detail.payments[0]).toMatchObject({
      provider: 'manual',
      channel: 'cash',
      status: 'paid',
      amountUsdCents: 1000,
    });
    expect(detail.payments[0]?.reference).toMatch(/^MANUAL-/);
    expect(detail.actions[0]?.action).toMatch(
      /^AGENTS payment \$10\.00 \(cash\) MANUAL-\w+, 2 × \d+ days, paid until \d{4}-\d{2}-\d{2}: Paid at the office$/,
    );
    expect((await referralOf(recruit.userId)).status).toBe('paid');
    const reward = await prisma.walletTransaction.findMany({
      where: { userId: recruiter.userId, type: 'referral_coin' },
    });
    expect(reward.map((r) => r.coins)).toEqual([7]);
    expect((await agents.detail(recruiter.id)).referralCounts).toEqual({ pending: 0, paid: 1 });
  });

  it('extends from the current paid-until date, never from today, when cover is still running', async () => {
    const until = new Date(Date.now() + 10 * DAY);
    const agent = await makeAgent('Ahead', { paidUntil: until });
    const detail = await agents.recordPayment(adminId, agent.id, {
      method: 'bank',
      cycles: 1,
      amountUsdCents: 500,
      note: 'Transfer',
    });
    expect(detail.agent.subscriptionPaidUntil).toBe(
      new Date(until.getTime() + cycleDays * DAY).toISOString(),
    );
  });

  it('grants days without a payment, and a grant alone pays no recruiter', async () => {
    const recruiter = await makeAgent('Grant Recruiter');
    const recruit = await recruitOf(recruiter.id, 'Granted Recruit', true);
    const until = new Date(Date.now() + 3 * DAY);
    await prisma.agent.update({
      where: { id: recruit.id },
      data: { subscriptionPaidUntil: until },
    });
    const detail = await agents.grantDays(adminId, recruit.id, { days: 14, note: 'Outage' });
    expect(detail.agent.subscriptionPaidUntil).toBe(
      new Date(until.getTime() + 14 * DAY).toISOString(),
    );
    expect(detail.payments).toEqual([]);
    expect(detail.actions[0]?.action).toMatch(/^AGENTS grant 14 days, paid until .*: Outage$/);
    expect((await referralOf(recruit.userId)).status).toBe('pending');
  });

  it('verifies a recruit who has paid (paying the recruiter), and can take verification back', async () => {
    const recruiter = await makeAgent('Verify Recruiter');
    const recruit = await recruitOf(recruiter.id, 'Verify Recruit', false);
    await agents.recordPayment(adminId, recruit.id, {
      method: 'cash',
      cycles: 1,
      amountUsdCents: 500,
      note: 'Cash',
    });
    expect((await referralOf(recruit.userId)).status).toBe('pending');

    const verified = await agents.setVerification(adminId, recruit.id, {
      verificationStatus: 'verified',
      note: 'Checked ID in person',
    });
    expect(verified.agent.verificationStatus).toBe('verified');
    const user = await prisma.user.findUniqueOrThrow({ where: { id: recruit.userId } });
    expect(user.verificationStatus).toBe('verified');
    expect((await referralOf(recruit.userId)).status).toBe('paid');

    const undone = await agents.setVerification(adminId, recruit.id, {
      verificationStatus: 'unverified',
      note: 'ID was not theirs',
    });
    expect(undone.agent.verificationStatus).toBe('unverified');
  });

  it('sends someone with documents waiting to the Verifications page', async () => {
    const agent = await makeAgent('Docs Waiting');
    await prisma.user.update({
      where: { id: agent.userId },
      data: { verificationSubmittedAt: new Date(), verificationStatus: 'pending' },
    });
    await expect(
      agents.setVerification(adminId, agent.id, { verificationStatus: 'verified', note: 'x' }),
    ).rejects.toThrow(/Verifications page/);
  });

  it('answers not found for an unknown agent', async () => {
    await expect(agents.detail(randomUUID())).rejects.toThrow(/Agent not found/);
    await expect(agents.grantDays(adminId, randomUUID(), { days: 1, note: 'x' })).rejects.toThrow(
      /Agent not found/,
    );
  });
});
