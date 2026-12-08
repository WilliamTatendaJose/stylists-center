import { BadRequestException, Injectable, NotFoundException, Optional } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import {
  isSubscriptionActive,
  nextSubscriptionPaidUntil,
  type AdminAgentDetailDto,
  type AdminAgentFilter,
  type AdminAgentRowDto,
  type AdminStoreSubscriptionRowDto,
  type GrantAgentDaysInput,
  type Paged,
  type RecordAgentPaymentInput,
  type SetAgentStatusInput,
  type SetAgentVerificationInput,
} from '@sc/shared';
import type { Prisma } from '../../generated/prisma';
import { toPage, type PageRequest } from '../../common/paging';
import { PrismaService } from '../prisma/prisma.service';
import { PushService } from '../notifications/push.service';
import { settingsFor } from '../settings/settings.service';
import { awardRecruitmentReward } from '../rewards/recruitment';
import { notifyAgentEarning, type AgentEarning } from '../rewards/agent-earning';

const DAY_MS = 24 * 60 * 60 * 1000;
const DETAIL_LIMIT = 50;
const AUDIT_TARGET = 'Agent';

const AGENT_INCLUDE = { user: { select: { displayName: true, phone: true } } } as const;
type AgentWithUser = Prisma.AgentGetPayload<{ include: typeof AGENT_INCLUDE }>;

type StoreRow = Prisma.StoreSubscriptionGetPayload<object>;
/** Agent name and phone by agent id (StoreSubscription has no relation to Agent, only its id). */
type Names = Map<string, { displayName: string; phone: string | null }>;

function formatUsd(cents: number): string {
  return `$${(cents / 100).toFixed(2)}`;
}

function day(iso: string): string {
  return iso.slice(0, 10);
}

/**
 * The console's agent desk: who the agents are, what their subscription is
 * doing, and the few things staff may change. Every change is one transaction
 * with its own audit entry (on top of the global request log), so the agent's
 * detail page can show who did what and why.
 */
@Injectable()
export class AdminAgentsService {
  constructor(
    private readonly prisma: PrismaService,
    @Optional() private readonly push?: PushService,
  ) {}

  async list(input: {
    q?: string | undefined;
    filter?: AdminAgentFilter | undefined;
    page: PageRequest;
  }): Promise<Paged<AdminAgentRowDto>> {
    const now = new Date();
    const where: Prisma.AgentWhereInput = {
      ...(input.q
        ? {
            OR: [
              { user: { displayName: { contains: input.q, mode: 'insensitive' } } },
              { user: { phone: { contains: input.q } } },
              { referralCode: { contains: input.q, mode: 'insensitive' } },
            ],
          }
        : {}),
      ...(input.filter === 'active'
        ? { subscriptionPaidUntil: { gt: now } }
        : input.filter === 'lapsed'
          ? { subscriptionPaidUntil: { lte: now } }
          : input.filter === 'never'
            ? { subscriptionPaidUntil: null }
            : input.filter === 'suspended'
              ? { status: 'suspended' }
              : {}),
    };
    const [agents, total] = await this.prisma.$transaction([
      this.prisma.agent.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        include: AGENT_INCLUDE,
        take: input.page.limit,
        skip: input.page.offset,
      }),
      this.prisma.agent.count({ where }),
    ]);
    const [coins, store] = await Promise.all([
      this.coinsByUser(agents.map((a) => a.userId)),
      this.latestStoreStatus(agents.map((a) => a.id)),
    ]);
    return toPage(
      agents.map((agent) => toRow(agent, now, coins, store)),
      total,
      input.page,
    );
  }

  async detail(agentId: string): Promise<AdminAgentDetailDto> {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      include: AGENT_INCLUDE,
    });
    if (!agent) throw new NotFoundException('Agent not found');
    const now = new Date();
    const [coins, storeRows, payments, referrals, referralGroups, actions, settings] =
      await Promise.all([
        this.coinsByUser([agent.userId]),
        this.prisma.storeSubscription.findMany({
          where: { agentId },
          orderBy: { updatedAt: 'desc' },
        }),
        this.prisma.payment.findMany({
          where: { agentId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: DETAIL_LIMIT,
        }),
        this.prisma.referral.findMany({
          where: { agentId },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: DETAIL_LIMIT,
        }),
        this.prisma.referral.groupBy({ by: ['status'], where: { agentId }, _count: true }),
        this.prisma.auditLog.findMany({
          where: { targetType: AUDIT_TARGET, targetId: agentId },
          include: { adminActor: { select: { displayName: true } } },
          orderBy: { at: 'desc' },
          take: DETAIL_LIMIT,
        }),
        settingsFor(this.prisma).all(),
      ]);
    const latest = storeRows[0];
    const store = new Map(latest ? [[agentId, latest.status]] : []);
    const count = (status: string) => referralGroups.find((g) => g.status === status)?._count ?? 0;
    return {
      agent: { ...toRow(agent, now, coins, store), joinedAt: agent.createdAt.toISOString() },
      storeSubscriptions: storeRows.map((row) => toStoreRow(row, new Map([[agentId, agent.user]]))),
      payments: payments.map((p) => ({
        id: p.id,
        provider: p.provider,
        channel: p.channel,
        status: p.status,
        amountUsdCents: p.amountUsdCents,
        reference: p.reference,
        createdAt: p.createdAt.toISOString(),
      })),
      referrals: referrals.map((r) => ({
        id: r.id,
        referredName: r.referredName,
        status: r.status,
        coinsAwarded: r.coinsAwarded,
        createdAt: r.createdAt.toISOString(),
      })),
      referralCounts: { pending: count('pending'), paid: count('paid') },
      actions: actions.map((a) => ({
        at: a.at.toISOString(),
        adminName: a.adminActor?.displayName ?? null,
        action: a.action,
      })),
      subscriptionPriceUsdCents: settings.subscriptionPriceUsdCents,
      subscriptionCycleDays: settings.subscriptionCycleDays,
    };
  }

  async listStoreSubscriptions(input: {
    q?: string | undefined;
    status?: string | undefined;
    page: PageRequest;
  }): Promise<Paged<AdminStoreSubscriptionRowDto>> {
    let agentIds: string[] | undefined;
    if (input.q) {
      const matches = await this.prisma.agent.findMany({
        where: {
          OR: [
            { user: { displayName: { contains: input.q, mode: 'insensitive' } } },
            { user: { phone: { contains: input.q } } },
          ],
        },
        select: { id: true },
        take: 500,
      });
      agentIds = matches.map((a) => a.id);
    }
    const where: Prisma.StoreSubscriptionWhereInput = {
      ...(input.status ? { status: input.status } : {}),
      ...(input.q
        ? { OR: [{ agentId: { in: agentIds ?? [] } }, { latestOrderId: { contains: input.q } }] }
        : {}),
    };
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.storeSubscription.findMany({
        where,
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
        take: input.page.limit,
        skip: input.page.offset,
      }),
      this.prisma.storeSubscription.count({ where }),
    ]);
    const names = await this.names(rows.map((r) => r.agentId));
    return toPage(
      rows.map((row) => toStoreRow(row, names)),
      total,
      input.page,
    );
  }

  /** Suspend (fraud, abuse) or reinstate. A suspended agent can't earn, cash out or subscribe. */
  async setStatus(
    adminId: string,
    agentId: string,
    input: SetAgentStatusInput,
  ): Promise<AdminAgentDetailDto> {
    const agent = await this.requireAgent(agentId);
    if (agent.status === input.status) return this.detail(agentId);
    await this.prisma.$transaction(async (tx) => {
      await tx.agent.update({ where: { id: agentId }, data: { status: input.status } });
      await audit(
        tx,
        adminId,
        agentId,
        `AGENTS ${input.status === 'suspended' ? 'suspend' : 'reinstate'}: ${input.note}`,
      );
    });
    void this.push?.sendToUser(
      agent.userId,
      input.status === 'suspended'
        ? {
            title: 'Your agent account is paused',
            body: "You can't earn or cash out rewards for now. Contact support to find out more.",
            data: { type: 'agent.status', status: input.status },
          }
        : {
            title: 'Your agent account is active again',
            body: 'You can earn and cash out rewards again.',
            data: { type: 'agent.status', status: input.status },
          },
    );
    return this.detail(agentId);
  }

  /**
   * A subscription paid to staff outside the app (cash, bank transfer). It is
   * a real payment: it goes on the ledger, extends cover by whole cycles from
   * the later of now and the current paid-until date (never shortening it),
   * and, like a mobile-money payment, can complete a recruit and pay the
   * recruiter.
   */
  async recordPayment(
    adminId: string,
    agentId: string,
    input: RecordAgentPaymentInput,
  ): Promise<AdminAgentDetailDto> {
    await this.requireAgent(agentId);
    const settings = await settingsFor(this.prisma).all();
    const reference = `MANUAL-${randomUUID().slice(0, 8).toUpperCase()}`;
    let earning: AgentEarning | null = null;
    await this.prisma.$transaction(async (tx) => {
      const agent = await lockAgent(tx, agentId);
      const paidUntil = nextSubscriptionPaidUntil(
        agent.subscriptionPaidUntil?.toISOString() ?? null,
        Date.now(),
        settings.subscriptionCycleDays * input.cycles,
      );
      await tx.payment.create({
        data: {
          agentId,
          provider: 'manual',
          channel: input.method,
          status: 'paid',
          amountUsdCents: input.amountUsdCents,
          feeUsdCents: 0,
          reference,
        },
      });
      await tx.agent.update({
        where: { id: agentId },
        data: { subscriptionPaidUntil: paidUntil },
      });
      earning = await awardRecruitmentReward(tx, agent.userId, settings.coinUsdCents);
      await audit(
        tx,
        adminId,
        agentId,
        `AGENTS payment ${formatUsd(input.amountUsdCents)} (${input.method}) ${reference}, ${String(input.cycles)} × ${String(settings.subscriptionCycleDays)} days, paid until ${day(paidUntil)}: ${input.note}`,
      );
    });
    notifyAgentEarning(this.push, earning);
    return this.detail(agentId);
  }

  /**
   * Cover given away (goodwill, compensation). No payment row. It does not pay
   * a recruiter by itself, but the reward rule only asks whether the recruit has
   * ever had cover, so a later verification can still complete them.
   */
  async grantDays(
    adminId: string,
    agentId: string,
    input: GrantAgentDaysInput,
  ): Promise<AdminAgentDetailDto> {
    await this.requireAgent(agentId);
    await this.prisma.$transaction(async (tx) => {
      const agent = await lockAgent(tx, agentId);
      const current = agent.subscriptionPaidUntil?.getTime() ?? 0;
      const paidUntil = new Date(Math.max(current, Date.now()) + input.days * DAY_MS);
      await tx.agent.update({
        where: { id: agentId },
        data: { subscriptionPaidUntil: paidUntil },
      });
      await audit(
        tx,
        adminId,
        agentId,
        `AGENTS grant ${String(input.days)} days, paid until ${day(paidUntil.toISOString())}: ${input.note}`,
      );
    });
    return this.detail(agentId);
  }

  /**
   * Mark verified or unverified without a document review: for agents checked
   * in person. Someone with documents waiting is reviewed on the Verifications
   * page instead, which also deletes the documents once decided.
   */
  async setVerification(
    adminId: string,
    agentId: string,
    input: SetAgentVerificationInput,
  ): Promise<AdminAgentDetailDto> {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      include: {
        user: {
          select: { verificationSubmittedAt: true, providerProfile: { select: { id: true } } },
        },
      },
    });
    if (!agent) throw new NotFoundException('Agent not found');
    if (agent.user.verificationSubmittedAt) {
      throw new BadRequestException(
        'This agent has documents waiting. Review them on the Verifications page.',
      );
    }
    if (agent.verificationStatus === input.verificationStatus) return this.detail(agentId);
    const coinUsdCents = await settingsFor(this.prisma).get('coinUsdCents');
    let earning: AgentEarning | null = null;
    await this.prisma.$transaction(async (tx) => {
      // Verification belongs to the person, so it moves on all their profiles, as on the Verifications page.
      await tx.user.update({
        where: { id: agent.userId },
        data: { verificationStatus: input.verificationStatus },
      });
      await tx.agent.update({
        where: { id: agentId },
        data: { verificationStatus: input.verificationStatus },
      });
      if (agent.user.providerProfile) {
        await tx.providerProfile.update({
          where: { id: agent.user.providerProfile.id },
          data: { verified: input.verificationStatus === 'verified' },
        });
      }
      if (input.verificationStatus === 'verified') {
        earning = await awardRecruitmentReward(tx, agent.userId, coinUsdCents);
      }
      await audit(
        tx,
        adminId,
        agentId,
        `AGENTS verification ${input.verificationStatus}: ${input.note}`,
      );
    });
    notifyAgentEarning(this.push, earning);
    return this.detail(agentId);
  }

  private async requireAgent(agentId: string) {
    const agent = await this.prisma.agent.findUnique({
      where: { id: agentId },
      select: { id: true, userId: true, status: true },
    });
    if (!agent) throw new NotFoundException('Agent not found');
    return agent;
  }

  private async names(agentIds: string[]): Promise<Names> {
    const agents = await this.prisma.agent.findMany({
      where: { id: { in: [...new Set(agentIds)] } },
      select: { id: true, user: { select: { displayName: true, phone: true } } },
    });
    return new Map(agents.map((a) => [a.id, a.user]));
  }

  private async coinsByUser(userIds: string[]): Promise<Map<string, number>> {
    if (userIds.length === 0) return new Map();
    const sums = await this.prisma.walletTransaction.groupBy({
      by: ['userId'],
      where: { pool: 'agent', userId: { in: userIds } },
      _sum: { coins: true },
    });
    return new Map(sums.map((s) => [s.userId, s._sum.coins ?? 0]));
  }

  private async latestStoreStatus(agentIds: string[]): Promise<Map<string, string>> {
    if (agentIds.length === 0) return new Map();
    const rows = await this.prisma.storeSubscription.findMany({
      where: { agentId: { in: agentIds } },
      orderBy: { updatedAt: 'desc' },
      select: { agentId: true, status: true },
    });
    const out = new Map<string, string>();
    for (const row of rows) if (!out.has(row.agentId)) out.set(row.agentId, row.status);
    return out;
  }
}

/** Serialises cover changes on one agent, so two staff actions can't both extend from the same date. */
async function lockAgent(tx: Prisma.TransactionClient, agentId: string) {
  await tx.$executeRaw`SELECT 1 FROM "Agent" WHERE id = ${agentId} FOR UPDATE`;
  return tx.agent.findUniqueOrThrow({
    where: { id: agentId },
    select: { userId: true, subscriptionPaidUntil: true },
  });
}

function audit(tx: Prisma.TransactionClient, adminId: string, agentId: string, action: string) {
  return tx.auditLog.create({
    data: { adminActorId: adminId, action, targetType: AUDIT_TARGET, targetId: agentId },
  });
}

function toRow(
  agent: AgentWithUser,
  now: Date,
  coins: Map<string, number>,
  store: Map<string, string>,
): AdminAgentRowDto {
  const paidUntil = agent.subscriptionPaidUntil?.toISOString() ?? null;
  return {
    agentId: agent.id,
    userId: agent.userId,
    displayName: agent.user.displayName,
    phone: agent.user.phone,
    referralCode: agent.referralCode,
    verificationStatus: agent.verificationStatus,
    status: agent.status,
    subscriptionPaidUntil: paidUntil,
    subscriptionActive: isSubscriptionActive(paidUntil, now.getTime()),
    agentCoins: Math.max(0, coins.get(agent.userId) ?? 0),
    storeStatus: store.get(agent.id) ?? null,
  };
}

function toStoreRow(row: StoreRow, names: Names): AdminStoreSubscriptionRowDto {
  const who = names.get(row.agentId);
  return {
    id: row.id,
    agentId: row.agentId,
    displayName: who?.displayName ?? 'Unknown agent',
    phone: who?.phone ?? null,
    platform: row.platform,
    productId: row.productId,
    status: row.status,
    expiresAt: row.expiresAt?.toISOString() ?? null,
    autoRenewing: row.autoRenewing,
    latestOrderId: row.latestOrderId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}
