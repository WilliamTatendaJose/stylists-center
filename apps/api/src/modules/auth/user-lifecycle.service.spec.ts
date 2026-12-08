import 'dotenv/config';
import { ConfigService } from '@nestjs/config';
import { describe, expect, it, beforeAll, afterAll, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service';
import { UserLifecycleService } from './user-lifecycle.service';
import type { ImageStorageService } from '../provider/image-storage.service';
import type { Env } from '../../config/env';

/** Against real Postgres (sc_test), like the other database specs. */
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

describe('UserLifecycleService.tombstone', () => {
  let prisma: PrismaService;
  let lifecycle: UserLifecycleService;
  const remove = vi.fn(() => Promise.resolve());
  const suffix = String(Date.now());
  const city = { lat: -17.8252, lng: 31.0335, name: `lifecycle-test-${suffix}` };
  let cityId: string;
  let categoryId: string;

  beforeAll(async () => {
    prisma = new PrismaService(new ConfigService<Env, true>(BASE_ENV));
    await prisma.onModuleInit();
    lifecycle = new UserLifecycleService(prisma, { remove } as unknown as ImageStorageService);
    cityId = (
      await prisma.city.create({
        data: {
          name: city.name,
          timezone: 'Africa/Harare',
          centroidLat: city.lat,
          centroidLng: city.lng,
          bboxWest: 30.9,
          bboxSouth: -18.0,
          bboxEast: 31.2,
          bboxNorth: -17.6,
        },
      })
    ).id;
    categoryId = (await prisma.category.create({ data: { name: `LifecycleCat-${suffix}` } })).id;
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it("removes a shop owner's contact details, location, application and order addresses", async () => {
    const phone = (n: number) => `+263772${String(200000 + n + (Number(suffix) % 700000))}`;
    const ownerId = (
      await prisma.user.create({ data: { phone: phone(1), displayName: 'Shop Owner', cityId } })
    ).id;
    const otherId = (
      await prisma.user.create({ data: { phone: phone(2), displayName: 'Other Party', cityId } })
    ).id;
    const shop = await prisma.providerProfile.create({
      data: {
        userId: ownerId,
        displayName: 'Owner Hair',
        tint: '#111111',
        initials: 'OH',
        categoryId,
        areaName: 'Avondale',
        latitude: -17.79,
        longitude: 31.04,
        cityId,
        workingHoursLabel: 'Weekdays',
        paymentPhone: '+263772999999',
      },
    });
    await prisma.vendorApplication.create({
      data: {
        providerId: shop.id,
        businessName: 'Owner Hair Supplies',
        registrationNumber: 'REG-123',
        shopAddress: '12 Home Street, Avondale',
        shopLat: -17.79,
        shopLng: 31.04,
        premisesPhotoUrls: ['/uploads/premises-1.jpg'],
        contactName: 'Shop Owner',
        contactPhone: '+263772999999',
        collectionAddress: '12 Home Street',
        collectionHours: '9-5',
      },
    });
    const otherShop = await prisma.providerProfile.create({
      data: {
        userId: otherId,
        displayName: 'Other Shop',
        tint: '#222222',
        initials: 'OS',
        categoryId,
        areaName: 'CBD',
        latitude: -17.83,
        longitude: 31.05,
        cityId,
        workingHoursLabel: 'Weekdays',
      },
    });
    // One order the owner sold, one they bought (both finished).
    const sold = await prisma.order.create({
      data: {
        reference: `SOLD-${suffix}`,
        buyerId: otherId,
        providerId: shop.id,
        paymentMethod: 'cash',
        totalUsdCents: 1000,
        pickupAddress: '12 Home Street',
        pickupLat: -17.79,
        pickupLng: 31.04,
        pickupNote: 'Gate code 4321',
        deliveryAddress: '5 Buyer Road',
      },
    });
    const bought = await prisma.order.create({
      data: {
        reference: `BOUGHT-${suffix}`,
        buyerId: ownerId,
        providerId: otherShop.id,
        paymentMethod: 'cash',
        totalUsdCents: 2000,
        deliveryAddress: '12 Home Street, Avondale',
        deliveryLat: -17.79,
        deliveryLng: 31.04,
        pickupAddress: 'Other Shop, CBD',
      },
    });

    await lifecycle.tombstone(ownerId, true);

    const profile = await prisma.providerProfile.findUniqueOrThrow({ where: { id: shop.id } });
    expect(profile).toMatchObject({
      paymentPhone: null,
      areaName: city.name,
      latitude: city.lat,
      longitude: city.lng,
    });
    const vendor = await prisma.vendorApplication.findUniqueOrThrow({
      where: { providerId: shop.id },
    });
    expect(vendor).toMatchObject({
      businessName: 'Deleted shop',
      registrationNumber: null,
      shopAddress: 'Removed',
      shopLat: null,
      shopLng: null,
      premisesPhotoUrls: [],
      contactName: 'Removed',
      contactPhone: '',
      collectionAddress: null,
      collectionHours: null,
    });
    expect(remove).toHaveBeenCalledWith('/uploads/premises-1.jpg');

    // The shop's collection point goes from what it sold; the buyer's address stays.
    expect(await prisma.order.findUniqueOrThrow({ where: { id: sold.id } })).toMatchObject({
      pickupAddress: null,
      pickupLat: null,
      pickupLng: null,
      pickupNote: null,
      deliveryAddress: '5 Buyer Road',
    });
    // Their own delivery address goes from what they bought; the other shop's stays.
    expect(await prisma.order.findUniqueOrThrow({ where: { id: bought.id } })).toMatchObject({
      deliveryAddress: null,
      deliveryLat: null,
      deliveryLng: null,
      pickupAddress: 'Other Shop, CBD',
    });
  });
});
