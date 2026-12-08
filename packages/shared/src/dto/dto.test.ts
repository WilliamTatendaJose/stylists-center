import { describe, expect, it } from 'vitest';
import { createMatchRequestSchema } from './matching.js';
import { createBookingSchema } from './bookings.js';
import { firebaseExchangeSchema, meSchema, selectAccountTypeSchema } from './auth.js';
import { conversationSchema } from './chat.js';
import { imageUrlSchema } from './uploads.js';
import { createOrderSchema } from './market.js';
import { paymentActionSchema, submitPaymentOtpSchema } from './payments.js';
import {
  adminLoginSchema,
  createAdminUserSchema,
  updateAdminUserSchema,
  createManualBanSchema,
  resolveAppealSchema,
  updateProviderAdminSchema,
  updateReportStatusSchema,
} from './admin.js';

/**
 * These schemas are the actual API contract — a thin smoke test that they
 * accept the shape the client sends and reject the shapes the domain rules
 * forbid, so a schema typo fails here instead of as a confusing 400 on device.
 *
 * Fixture IDs below use the RFC 4122 variant nibble (8/9/a/b in the third
 * group) deliberately — zod v4's `.uuid()` enforces it, and an all-'1's
 * placeholder like `1111-1111-1111-1111` is correctly rejected as not a real
 * UUID rather than being a schema bug.
 */
const PROVIDER_ID = '11111111-1111-4111-8111-111111111111';
const SERVICE_ID = '22222222-2222-4222-8222-222222222222';

describe('imageUrlSchema', () => {
  it('accepts API uploads and HTTPS-hosted images', () => {
    expect(
      imageUrlSchema.safeParse('/uploads/3a6f010d-1d13-4a06-a747-0ae1b4be35d0.jpg').success,
    ).toBe(true);
    expect(imageUrlSchema.safeParse('https://cdn.example.com/work.webp').success).toBe(true);
  });

  it('rejects scripts, local files, and arbitrary relative paths', () => {
    expect(imageUrlSchema.safeParse('javascript:alert(1)').success).toBe(false);
    expect(imageUrlSchema.safeParse('file:///private/photo.jpg').success).toBe(false);
    expect(imageUrlSchema.safeParse('../photo.jpg').success).toBe(false);
  });
});

describe('createMatchRequestSchema', () => {
  const valid = {
    categoryId: PROVIDER_ID,
    budget: { mode: 'flex' as const },
    radiusKm: 3,
    location: { lat: -17.7955, lng: 31.033 },
  };

  it('accepts a flexible-budget request at a valid starting radius', () => {
    expect(createMatchRequestSchema.safeParse(valid).success).toBe(true);
  });

  it('accepts a valid fixed budget', () => {
    const result = createMatchRequestSchema.safeParse({
      ...valid,
      budget: { mode: 'fixed', amountUsd: 30 },
    });
    expect(result.success).toBe(true);
  });

  it('accepts any radius in the free-range window, not just fixed rungs', () => {
    expect(createMatchRequestSchema.safeParse({ ...valid, radiusKm: 5 }).success).toBe(true);
    expect(createMatchRequestSchema.safeParse({ ...valid, radiusKm: 50 }).success).toBe(true);
  });

  it('rejects a radius outside the allowed window', () => {
    expect(createMatchRequestSchema.safeParse({ ...valid, radiusKm: 0 }).success).toBe(false);
    expect(createMatchRequestSchema.safeParse({ ...valid, radiusKm: 51 }).success).toBe(false);
  });

  // The allowed range and step are console settings, checked by the API
  // against the values in effect (isBudgetAmountAllowed, settings.test.ts);
  // the schema itself only insists on a whole, positive number of dollars.
  it('rejects a fixed budget that is not a whole positive number of dollars', () => {
    for (const amountUsd of [31.5, 0, -5]) {
      const result = createMatchRequestSchema.safeParse({
        ...valid,
        budget: { mode: 'fixed', amountUsd },
      });
      expect(result.success, String(amountUsd)).toBe(false);
    }
  });

  it('rejects an out-of-range latitude', () => {
    const result = createMatchRequestSchema.safeParse({
      ...valid,
      location: { lat: 200, lng: 31.033 },
    });
    expect(result.success).toBe(false);
  });
});

describe('createBookingSchema', () => {
  it('accepts a minimal booking', () => {
    const result = createBookingSchema.safeParse({
      providerId: PROVIDER_ID,
      serviceId: SERVICE_ID,
      startsAt: '2026-07-30T14:30:00.000Z',
    });
    expect(result.success).toBe(true);
  });

  it('rejects a non-ISO startsAt', () => {
    const result = createBookingSchema.safeParse({
      providerId: PROVIDER_ID,
      serviceId: SERVICE_ID,
      startsAt: '30 July 2026',
    });
    expect(result.success).toBe(false);
  });
});

describe('auth schemas', () => {
  it('requires a Firebase ID token for session exchange', () => {
    expect(firebaseExchangeSchema.safeParse({ idToken: 'firebase-token' }).success).toBe(true);
    expect(
      firebaseExchangeSchema.safeParse({ idToken: 'firebase-token', accountType: 'provider' })
        .success,
    ).toBe(true);
    expect(
      firebaseExchangeSchema.safeParse({ idToken: 'firebase-token', accountType: 'admin' }).success,
    ).toBe(false);
    expect(firebaseExchangeSchema.safeParse({ idToken: '' }).success).toBe(false);
  });

  it('validates the post-auth account selection and onboarding state', () => {
    expect(selectAccountTypeSchema.safeParse({ accountType: 'provider' }).success).toBe(true);
    expect(selectAccountTypeSchema.safeParse({ accountType: 'admin' }).success).toBe(false);
    expect(
      meSchema.safeParse({
        id: PROVIDER_ID,
        email: 'new@example.com',
        phone: null,
        displayName: 'New User',
        avatarImageUrl: null,
        activeRole: 'client',
        selectedAccountType: null,
        onboardingComplete: false,
        hasProviderProfile: false,
        providerProfileId: null,
        verificationStatus: 'unverified',
        profileComplete: true,
        bookingRemindersEnabled: true,
        pickupRemindersEnabled: true,
        ageConfirmed: false,
      }).success,
    ).toBe(true);
  });
});

describe('chat schemas', () => {
  it('carries the provider destination and sent-message state used by the inbox', () => {
    expect(
      conversationSchema.safeParse({
        id: '00000000-0000-4000-8000-000000000001',
        counterpartyName: 'Stylist',
        counterpartyProviderId: '00000000-0000-4000-8000-000000000002',
        tint: '#222222',
        initials: 'ST',
        lastMessagePreview: 'See you soon',
        lastMessageMine: true,
        lastMessageAt: '2026-08-30T12:00:00.000Z',
        unreadCount: 0,
      }).success,
    ).toBe(true);
  });
});

describe('admin schemas', () => {
  it('rejects an admin login with a malformed email or an empty password', () => {
    expect(adminLoginSchema.safeParse({ email: 'not-an-email', password: 'x' }).success).toBe(
      false,
    );
    expect(adminLoginSchema.safeParse({ email: 'staff@example.com', password: '' }).success).toBe(
      false,
    );
    expect(adminLoginSchema.safeParse({ email: 'staff@example.com', password: 'x' }).success).toBe(
      true,
    );
  });

  it('validates app-user management writes', () => {
    expect(
      createAdminUserSchema.safeParse({
        email: 'client@example.com',
        displayName: 'New Client',
        password: 'temporary-password',
      }).success,
    ).toBe(true);
    expect(updateAdminUserSchema.safeParse({}).success).toBe(false);
    expect(updateAdminUserSchema.safeParse({ disabled: true }).success).toBe(true);
    expect(updateAdminUserSchema.safeParse({ activeRole: 'admin' }).success).toBe(false);
  });

  it('rejects a manual ban with no reason', () => {
    expect(createManualBanSchema.safeParse({ userId: PROVIDER_ID, reason: '' }).success).toBe(
      false,
    );
    expect(
      createManualBanSchema.safeParse({ userId: PROVIDER_ID, reason: 'Repeated harassment' })
        .success,
    ).toBe(true);
  });

  it('rejects resolving an appeal back to "none" — that is not a resolution', () => {
    expect(resolveAppealSchema.safeParse({ appealStatus: 'none' }).success).toBe(false);
    expect(resolveAppealSchema.safeParse({ appealStatus: 'overturned' }).success).toBe(true);
  });

  it('accepts a report status transition with an optional note', () => {
    expect(updateReportStatusSchema.safeParse({ status: 'reviewing' }).success).toBe(true);
    expect(
      updateReportStatusSchema.safeParse({ status: 'resolved', resolutionNote: 'Warned user' })
        .success,
    ).toBe(true);
  });

  it('rejects a provider update with neither field set', () => {
    expect(updateProviderAdminSchema.safeParse({}).success).toBe(false);
    expect(updateProviderAdminSchema.safeParse({ verified: true }).success).toBe(true);
    expect(updateProviderAdminSchema.safeParse({ verificationNote: 'Checked ID' }).success).toBe(
      true,
    );
  });
});

describe('payment channel schemas', () => {
  const booking = {
    providerId: '7f2f9d7e-1d2a-4f5b-9c3e-0a1b2c3d4e5f',
    serviceId: '8a3b0e8f-2e3b-4a6c-8d4f-1b2c3d4e5f6a',
    startsAt: '2026-12-01T08:00:00.000Z',
    paymentMethod: 'ecocash',
  } as const;

  // Bookings are paid to the stylist directly now. An older app build still
  // sends a method and channel; they must not fail the request, and must not
  // reach the service either.
  it('accepts a booking from an older app that still sends a payment method and channel', () => {
    expect(createBookingSchema.safeParse(booking).success).toBe(true);
    const parsed = createBookingSchema.safeParse({ ...booking, payChannel: 'innbucks' });
    expect(parsed.success).toBe(true);
    expect(parsed.data).toEqual({
      providerId: booking.providerId,
      serviceId: booking.serviceId,
      startsAt: booking.startsAt,
    });
  });

  it('takes whole, non-negative coins and nothing else', () => {
    expect(createBookingSchema.safeParse({ ...booking, coins: 5 }).success).toBe(true);
    expect(createBookingSchema.safeParse({ ...booking, coins: 0 }).success).toBe(true);
    expect(createBookingSchema.safeParse({ ...booking, coins: -1 }).success).toBe(false);
    expect(createBookingSchema.safeParse({ ...booking, coins: 1.5 }).success).toBe(false);
  });

  // Market orders are paid to the vendor on delivery or collection, so the
  // order carries no payment choice; it needs an address only for delivery.
  it('takes a market order with no payment choice and defaults to collection', () => {
    const parsed = createOrderSchema.parse({
      providerId: booking.providerId,
      checkoutKey: 'checkout-key-123',
      items: [{ productId: booking.serviceId, quantity: 1 }],
    });
    expect(parsed.fulfilment).toBe('collection');
  });

  it('asks for an address on a delivery order only', () => {
    const order = {
      providerId: booking.providerId,
      checkoutKey: 'checkout-key-123',
      items: [{ productId: booking.serviceId, quantity: 1 }],
    };
    expect(createOrderSchema.safeParse({ ...order, fulfilment: 'delivery' }).success).toBe(false);
    expect(
      createOrderSchema.safeParse({
        ...order,
        fulfilment: 'delivery',
        deliveryAddress: '12 Samora Machel Ave',
      }).success,
    ).toBe(true);
  });

  it('accepts only a 4-8 digit OTP', () => {
    expect(submitPaymentOtpSchema.safeParse({ reference: 'BK-1', otp: '012345' }).success).toBe(
      true,
    );
    expect(submitPaymentOtpSchema.safeParse({ reference: 'BK-1', otp: '12a456' }).success).toBe(
      false,
    );
    expect(submitPaymentOtpSchema.safeParse({ reference: 'BK-1', otp: '123' }).success).toBe(false);
  });

  it('parses both action kinds', () => {
    expect(
      paymentActionSchema.safeParse({ kind: 'innbucks', authorizationCode: '123456789' }).success,
    ).toBe(true);
    expect(paymentActionSchema.safeParse({ kind: 'otp' }).success).toBe(true);
    expect(paymentActionSchema.safeParse({ kind: 'qr' }).success).toBe(false);
  });
});
