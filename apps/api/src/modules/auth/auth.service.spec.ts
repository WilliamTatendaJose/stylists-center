import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';
import type { FirebaseIdentityService } from './firebase-identity.service';
import { UserLifecycleService } from './user-lifecycle.service';
import { ImageStorageService } from '../provider/image-storage.service';
import { LocalDiskStorage } from '../storage/object-storage';
import { TrustService } from '../trust/trust.service';
import { PrismaService } from '../prisma/prisma.service';
import { UploadAccessService } from '../storage/upload-access.service';
import { VerificationSubmissionDto } from './dto';
import { randomUUID } from 'node:crypto';
import type { Env } from '../../config/env';

const TEST_DATABASE_URL = process.env.DATABASE_URL ?? 'postgresql://sc:sc@localhost:5433/sc_test';
const TEST_EMAIL = 'firebase-auth-spec@example.com';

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

const config = new ConfigService<Env, true>(BASE_ENV);

describe('AuthService Firebase exchange', () => {
  let prisma: PrismaService;
  let auth: AuthService;
  let cityId: string;
  let categoryId: string;
  const verifiedIdentity = {
    uid: 'firebase-auth-spec-uid',
    email: TEST_EMAIL,
    emailVerified: true,
    displayName: 'Firebase Auth Spec',
    photoUrl: null,
    phoneNumber: null,
  };
  const verifyIdToken = vi.fn(() => Promise.resolve(verifiedIdentity));
  const getAccountStatus = vi.fn(() =>
    Promise.resolve<'active' | 'disabled' | 'missing'>('active'),
  );
  const resolveAccount = vi.fn((uid: string | null) =>
    Promise.resolve(uid ? { uid, status: 'active' as const } : null),
  );
  const disableAccount = vi.fn(() => Promise.resolve());
  const deleteAccount = vi.fn(() => Promise.resolve());

  beforeAll(async () => {
    prisma = new PrismaService(config);
    await prisma.onModuleInit();
    const firebaseIdentity = {
      verifyIdToken,
      getAccountStatus,
      resolveAccount,
      disableAccount,
      deleteAccount,
    } as unknown as FirebaseIdentityService;
    auth = new AuthService(
      prisma,
      new JwtService(),
      config,
      new TrustService(prisma),
      firebaseIdentity,
      new UserLifecycleService(prisma, new ImageStorageService(new LocalDiskStorage('uploads'))),
    );

    const city = await prisma.city.create({
      data: {
        name: `auth-spec-${String(Date.now())}`,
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
    categoryId = (await prisma.category.create({ data: { name: 'auth-spec-category' } })).id;
  });

  async function cleanup() {
    const users = await prisma.user.findMany({
      where: {
        OR: [
          { email: TEST_EMAIL },
          { firebaseUid: { startsWith: 'firebase-auth-spec-uid' } },
          { displayName: { startsWith: 'Deleted user' }, cityId },
        ],
      },
      select: { id: true },
    });
    const userIds = users.map((user) => user.id);
    await prisma.service.deleteMany({ where: { provider: { userId: { in: userIds } } } });
    await prisma.providerProfile.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.refreshToken.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  }

  beforeEach(async () => {
    await cleanup();
    verifyIdToken.mockClear();
    getAccountStatus.mockClear();
  });

  afterAll(async () => {
    await cleanup();
    await prisma.category.delete({ where: { id: categoryId } });
    await prisma.city.delete({ where: { id: cityId } });
    await prisma.onModuleDestroy();
  });

  it('creates an app user from a verified Firebase identity and returns tokens', async () => {
    const tokens = await auth.exchangeFirebaseToken('firebase-id-token');
    expect(tokens.accessToken).toEqual(expect.any(String));
    expect(tokens.refreshToken).toEqual(expect.any(String));
    expect(verifyIdToken).toHaveBeenCalledWith('firebase-id-token');

    expect(
      await prisma.user.findUnique({ where: { firebaseUid: verifiedIdentity.uid } }),
    ).toMatchObject({
      email: TEST_EMAIL,
      displayName: verifiedIdentity.displayName,
      activeRole: 'client',
      selectedAccountType: null,
      onboardingCompletedAt: null,
    });
  });

  it('rejects an unverified email before creating an app user', async () => {
    verifyIdToken.mockResolvedValueOnce({ ...verifiedIdentity, emailVerified: false });
    await expect(auth.exchangeFirebaseToken('unverified-token')).rejects.toThrow(
      'Verify your email',
    );
    expect(await prisma.user.findUnique({ where: { email: TEST_EMAIL } })).toBeNull();
  });

  it('starts fresh when Firebase confirms the previous identity was deleted', async () => {
    await auth.exchangeFirebaseToken('firebase-id-token');
    const original = await prisma.user.findUnique({ where: { email: TEST_EMAIL } });
    expect(original).not.toBeNull();
    if (!original) throw new Error('Expected the original user to exist');

    verifyIdToken.mockResolvedValueOnce({ ...verifiedIdentity, uid: 'firebase-auth-spec-uid-2' });
    getAccountStatus.mockResolvedValueOnce('missing');
    const tokens = await auth.exchangeFirebaseToken('replacement-id-token');
    expect(tokens.accessToken).toEqual(expect.any(String));

    const replacement = await prisma.user.findUnique({ where: { email: TEST_EMAIL } });
    expect(replacement?.id).not.toBe(original.id);
    expect(replacement).toMatchObject({
      firebaseUid: 'firebase-auth-spec-uid-2',
      activeRole: 'client',
    });
    const tombstoned = await prisma.user.findUnique({ where: { id: original.id } });
    expect(tombstoned).toMatchObject({
      email: null,
      firebaseUid: null,
    });
    expect(tombstoned?.deletedAt).toBeInstanceOf(Date);
  });

  it('does not use email to adopt a different live Firebase identity', async () => {
    await auth.exchangeFirebaseToken('firebase-id-token');
    verifyIdToken.mockResolvedValueOnce({ ...verifiedIdentity, uid: 'firebase-auth-spec-uid-2' });
    await expect(auth.exchangeFirebaseToken('replacement-id-token')).rejects.toThrow(
      'An account already uses this email',
    );
  });

  it('refuses to adopt an existing row for an unverified address', async () => {
    await auth.exchangeFirebaseToken('firebase-id-token');
    verifyIdToken.mockResolvedValueOnce({
      ...verifiedIdentity,
      uid: 'firebase-auth-spec-uid-3',
      emailVerified: false,
    });
    await expect(auth.exchangeFirebaseToken('unverified-replacement')).rejects.toThrow(
      'Verify your email',
    );
    expect((await prisma.user.findUnique({ where: { email: TEST_EMAIL } }))?.firebaseUid).toBe(
      verifiedIdentity.uid,
    );
  });

  it('rotates refresh tokens and detects replay', async () => {
    const first = await auth.exchangeFirebaseToken('firebase-id-token');
    const second = await auth.refresh(first.refreshToken);
    expect(second.refreshToken).not.toBe(first.refreshToken);
    await expect(auth.refresh(first.refreshToken)).rejects.toThrow('reuse detected');
    await expect(auth.refresh(second.refreshToken)).rejects.toThrow('reuse detected');
  });

  it('refuses to refresh a banned user, even with a refresh token issued before the ban', async () => {
    const tokens = await auth.exchangeFirebaseToken('firebase-id-token');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    // Written directly (not via TrustService) so this covers refresh tokens
    // that a ban did not revoke, e.g. ones issued before this fix shipped.
    await prisma.ban.create({ data: { userId: user.id, trigger: 'manual', reason: 'spec' } });
    await prisma.user.update({
      where: { id: user.id },
      data: { tokenVersion: { increment: 1 } },
    });
    try {
      await expect(auth.verifyAccessToken(tokens.accessToken)).rejects.toThrow();
      await expect(auth.refresh(tokens.refreshToken)).rejects.toThrow('Session no longer valid');
    } finally {
      await prisma.ban.deleteMany({ where: { userId: user.id } });
    }
  });

  it('revokes refresh tokens when staff ban the user', async () => {
    const tokens = await auth.exchangeFirebaseToken('firebase-id-token');
    const user = await prisma.user.findUniqueOrThrow({ where: { email: TEST_EMAIL } });
    await new TrustService(prisma).banManually(user.id, 'spec');
    try {
      const live = await prisma.refreshToken.count({ where: { userId: user.id, revoked: false } });
      expect(live).toBe(0);
      await expect(auth.refresh(tokens.refreshToken)).rejects.toThrow();
    } finally {
      await prisma.ban.deleteMany({ where: { userId: user.id } });
    }
  });

  it('lets only one of two concurrent refreshes with the same token succeed', async () => {
    const first = await auth.exchangeFirebaseToken('firebase-id-token');
    const results = await Promise.allSettled([
      auth.refresh(first.refreshToken),
      auth.refresh(first.refreshToken),
    ]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
  });

  it('selects account type after authentication and does not let legacy exchange input change it', async () => {
    const tokens = await auth.exchangeFirebaseToken('firebase-id-token');
    const { id } = await auth.verifyAccessToken(tokens.accessToken);
    expect(await auth.me(id)).toMatchObject({
      email: TEST_EMAIL,
      hasProviderProfile: false,
      activeRole: 'client',
      selectedAccountType: null,
      onboardingComplete: false,
    });

    await expect(auth.setActiveRole(id, 'provider')).rejects.toThrow(
      'This account does not have a stylist page yet',
    );
    await prisma.providerProfile.create({
      data: {
        userId: id,
        displayName: 'Auth Spec Stylist',
        tint: '#ec3013',
        initials: 'AS',
        categoryId,
        areaName: 'Avondale',
        latitude: -17.8,
        longitude: 31.03,
        cityId,
        workingHoursLabel: 'Mon-Sat, 8am-6pm',
      },
    });
    expect(await auth.selectAccountType(id, 'provider')).toMatchObject({
      selectedAccountType: 'provider',
      activeRole: 'provider',
      onboardingComplete: true,
    });

    await auth.exchangeFirebaseToken('firebase-id-token', 'client');
    expect(await auth.me(id)).toMatchObject({
      selectedAccountType: 'provider',
      activeRole: 'provider',
    });
  });

  it('keeps a new provider selection on the client role until provider setup exists', async () => {
    const tokens = await auth.exchangeFirebaseToken('firebase-id-token');
    const { id } = await auth.verifyAccessToken(tokens.accessToken);
    expect(await auth.selectAccountType(id, 'provider')).toMatchObject({
      activeRole: 'client',
      selectedAccountType: 'provider',
      onboardingComplete: false,
      hasProviderProfile: false,
    });
  });

  describe('identity documents are private uploads', () => {
    it('makes submitted documents private and returns them only as signed links', async () => {
      const access = new UploadAccessService(prisma, config);
      const withAccess = new AuthService(
        prisma,
        new JwtService(),
        config,
        new TrustService(prisma),
        { verifyIdToken } as unknown as FirebaseIdentityService,
        new UserLifecycleService(prisma, new ImageStorageService(new LocalDiskStorage('uploads'))),
        access,
      );
      const tokens = await withAccess.exchangeFirebaseToken('firebase-id-token');
      const { id } = await withAccess.verifyAccessToken(tokens.accessToken);
      const idDoc = `${randomUUID()}.jpg`;
      const selfie = `${randomUUID()}.jpg`;
      const someoneElses = `${randomUUID()}.jpg`;
      await access.record(idDoc, id);
      await access.record(selfie, id);
      await access.record(someoneElses, randomUUID());
      try {
        const result = await withAccess.submitVerification(id, {
          idDocumentUrl: `/uploads/${idDoc}`,
          selfieImageUrl: `/uploads/${someoneElses}`,
        });
        expect(await access.isPrivate(idDoc)).toBe(true);
        // Another user's (public) upload cannot be hidden by submitting it.
        expect(await access.isPrivate(someoneElses)).toBe(false);
        expect(result.idDocumentUrl).toMatch(
          new RegExp(`^/uploads/${idDoc}\\?exp=\\d+&sig=[\\w-]+$`),
        );

        // The app pre-fills the form with those signed links; resubmitting must still validate.
        const parsed = VerificationSubmissionDto.schema.parse({
          idDocumentUrl: result.idDocumentUrl,
          selfieImageUrl: `/uploads/${selfie}`,
        });
        expect(parsed.idDocumentUrl).toBe(`/uploads/${idDoc}`);
      } finally {
        await prisma.upload.deleteMany({ where: { name: { in: [idDoc, selfie, someoneElses] } } });
      }
    });
  });

  it('records the 18+ confirmation once and reports it on /me', async () => {
    await auth.exchangeFirebaseToken('firebase-id-token');
    const userId = (
      await prisma.user.findUniqueOrThrow({ where: { firebaseUid: verifiedIdentity.uid } })
    ).id;
    expect((await auth.me(userId)).ageConfirmed).toBe(false);

    await expect(auth.confirmAge(userId)).resolves.toMatchObject({ ageConfirmed: true });
    const first = (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).ageConfirmedAt;
    expect(first).not.toBeNull();

    // Answering again keeps the time of the first answer.
    await auth.confirmAge(userId);
    const again = (await prisma.user.findUniqueOrThrow({ where: { id: userId } })).ageConfirmedAt;
    expect(again).toEqual(first);
  });

  describe('deleting your own account', () => {
    it('removes personal data and the sign-in, and keeps an anonymised row', async () => {
      await auth.exchangeFirebaseToken('firebase-id-token');
      const userId = (
        await prisma.user.findUniqueOrThrow({ where: { firebaseUid: verifiedIdentity.uid } })
      ).id;
      deleteAccount.mockClear();
      await expect(auth.deleteOwnAccount(userId)).resolves.toEqual({ ok: true });
      const row = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
      expect(row).toMatchObject({ email: null, phone: null, firebaseUid: null });
      expect(row.deletedAt).not.toBeNull();
      expect(row.displayName).toMatch(/^Deleted user/);
      expect(disableAccount).toHaveBeenCalledWith(verifiedIdentity.uid);
      expect(deleteAccount).toHaveBeenCalledWith(verifiedIdentity.uid);
      // Asking twice is harmless.
      await expect(auth.deleteOwnAccount(userId)).resolves.toEqual({ ok: true });
    });
  });
});
