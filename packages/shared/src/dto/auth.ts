import { z } from 'zod';
import { imageUrlSchema } from './uploads.js';

/**
 * Auth DTOs (SRS auth flow, plan §6). Fed into NestJS via nestjs-zod on the
 * API side and used directly for client-side form validation — this is the
 * single source that keeps the two surfaces from drifting.
 */

export const activeRoleSchema = z.enum(['client', 'provider']);
export type ActiveRole = z.infer<typeof activeRoleSchema>;

export const firebaseExchangeSchema = z.object({
  idToken: z.string().min(1),
  /** @deprecated Accepted temporarily for older installed builds; selection now happens after exchange. */
  accountType: activeRoleSchema.optional(),
});
export type FirebaseExchangeInput = z.infer<typeof firebaseExchangeSchema>;

export const authTokensSchema = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
});
export type AuthTokens = z.infer<typeof authTokensSchema>;

export const refreshSchema = z.object({
  refreshToken: z.string(),
});
export type RefreshInput = z.infer<typeof refreshSchema>;

export const setActiveRoleSchema = z.object({
  role: activeRoleSchema,
});
export type SetActiveRoleInput = z.infer<typeof setActiveRoleSchema>;

export const selectAccountTypeSchema = z.object({
  accountType: activeRoleSchema,
});
export type SelectAccountTypeInput = z.infer<typeof selectAccountTypeSchema>;

export const meSchema = z.object({
  id: z.uuid(),
  email: z.email().nullable(),
  phone: z.string().nullable(),
  displayName: z.string(),
  avatarImageUrl: imageUrlSchema.nullable(),
  activeRole: activeRoleSchema,
  selectedAccountType: activeRoleSchema.nullable(),
  onboardingComplete: z.boolean(),
  hasProviderProfile: z.boolean(),
  /** The user's own stylist page, so the app can hide Book / Add to cart on their own listings. */
  providerProfileId: z.uuid().nullable(),
  verificationStatus: z.enum(['unverified', 'pending', 'verified']),
  /** False until `displayName` has been changed away from its sign-up placeholder (the phone number itself). */
  profileComplete: z.boolean(),
  bookingRemindersEnabled: z.boolean(),
  pickupRemindersEnabled: z.boolean(),
  /** True once the person has confirmed they are 18 or older. */
  ageConfirmed: z.boolean(),
});
export type Me = z.infer<typeof meSchema>;

export const notificationPreferencesSchema = z.object({
  bookingRemindersEnabled: z.boolean(),
  pickupRemindersEnabled: z.boolean(),
});
export type NotificationPreferencesInput = z.infer<typeof notificationPreferencesSchema>;

export const updateProfileSchema = z.object({
  displayName: z.string().trim().min(2).max(60),
  avatarImageUrl: imageUrlSchema.nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;

/** Expo push token captured from a physical iOS/Android device. */
export const registerPushTokenSchema = z.object({
  expoPushToken: z.string().trim().min(20).max(255),
  platform: z.enum(['android', 'ios']),
});
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
