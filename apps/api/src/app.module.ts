import { Module } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { SentryGlobalFilter, SentryModule } from '@sentry/nestjs/setup';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { validateEnv } from './config/env';
import { PrismaModule } from './modules/prisma/prisma.module';
import { RedisModule } from './modules/redis/redis.module';
import { StorageModule } from './modules/storage/storage.module';
import { HealthModule } from './modules/health/health.module';
import { AppLinksModule } from './modules/app-links/app-links.module';
import { AuditModule } from './modules/audit/audit.module';
import { AuthModule } from './modules/auth/auth.module';
import { GeoModule } from './modules/geo/geo.module';
import { CategoriesModule } from './modules/categories/categories.module';
import { ProvidersModule } from './modules/providers/providers.module';
import { RealtimeModule } from './modules/realtime/realtime.module';
import { NotificationsModule } from './modules/notifications/notifications.module';
import { MatchingModule } from './modules/matching/matching.module';
import { PaymentsModule } from './modules/payments/payments.module';
import { BookingsModule } from './modules/bookings/bookings.module';
import { ChatModule } from './modules/chat/chat.module';
import { WalletModule } from './modules/wallet/wallet.module';
import { StoreBillingModule } from './modules/store-billing/store-billing.module';
import { ReportsModule } from './modules/reports/reports.module';
import { MarketModule } from './modules/market/market.module';
import { VendorsModule } from './modules/vendors/vendors.module';
import { AdminVendorsModule } from './modules/admin-vendors/admin-vendors.module';
import { ProviderModule } from './modules/provider/provider.module';
import { AdminAuthModule } from './modules/admin-auth/admin-auth.module';
import { AdminTrustModule } from './modules/admin-trust/admin-trust.module';
import { AdminProvidersModule } from './modules/admin-providers/admin-providers.module';
import { AdminOverviewModule } from './modules/admin-overview/admin-overview.module';
import { AdminAuditModule } from './modules/admin-audit/admin-audit.module';
import { AdminPaymentsModule } from './modules/admin-payments/admin-payments.module';
import { AdminWalletModule } from './modules/admin-wallet/admin-wallet.module';
import { AdminAgentsModule } from './modules/admin-agents/admin-agents.module';
import { AdminStaffModule } from './modules/admin-staff/admin-staff.module';
import { AdminCatalogModule } from './modules/admin-catalog/admin-catalog.module';
import { AdminLookupModule } from './modules/admin-lookup/admin-lookup.module';
import { AdminReviewsModule } from './modules/admin-reviews/admin-reviews.module';
import { AdminVerificationsModule } from './modules/admin-verifications/admin-verifications.module';
import { AdminUsersModule } from './modules/admin-users/admin-users.module';
import { AdminExportsModule } from './modules/admin-exports/admin-exports.module';
import { SettingsModule } from './modules/settings/settings.module';
import { FeesModule } from './modules/fees/fees.module';
import { RewardsModule } from './modules/rewards/rewards.module';
import { TermsModule } from './modules/terms/terms.module';
import { ClientErrorsModule } from './modules/client-errors/client-errors.module';

@Module({
  imports: [
    // Reports unhandled errors and request timings; a no-op without SENTRY_DSN (see instrument.ts).
    SentryModule.forRoot(),
    ConfigModule.forRoot({
      isGlobal: true,
      validate: validateEnv,
      // .env is gitignored; docker-compose/CI supply real env vars directly.
      envFilePath: '.env',
    }),
    // Global rate limit floor — auth's OTP endpoints (Phase 3) layer a
    // stricter, phone/IP-scoped limit on top of this via @Throttle().
    ThrottlerModule.forRoot({
      throttlers: [{ ttl: 60_000, limit: 120 }],
    }),
    PrismaModule,
    SettingsModule,
    FeesModule,
    RewardsModule,
    RedisModule,
    StorageModule,
    HealthModule,
    AppLinksModule,
    AuditModule,
    AuthModule,
    GeoModule,
    CategoriesModule,
    ProvidersModule,
    RealtimeModule,
    NotificationsModule,
    MatchingModule,
    PaymentsModule,
    BookingsModule,
    ChatModule,
    WalletModule,
    StoreBillingModule,
    ReportsModule,
    MarketModule,
    VendorsModule,
    ProviderModule,
    AdminAuthModule,
    AdminTrustModule,
    AdminProvidersModule,
    AdminOverviewModule,
    AdminAuditModule,
    AdminPaymentsModule,
    AdminWalletModule,
    AdminAgentsModule,
    AdminStaffModule,
    AdminCatalogModule,
    AdminLookupModule,
    AdminReviewsModule,
    AdminVerificationsModule,
    AdminVendorsModule,
    AdminUsersModule,
    AdminExportsModule,
    TermsModule,
    ClientErrorsModule,
  ],
  providers: [
    /**
     * ThrottlerModule.forRoot() only *configures* a limit — nothing enforces
     * it until ThrottlerGuard is bound. Without this the "global rate limit
     * floor" above was inert: 150 requests in a row to a catalogue endpoint
     * all returned 200.
     */
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    // Sends unexpected (5xx) errors to Sentry, then answers exactly as Nest's
    // default filter would. Expected HTTP errors (4xx) are not reported.
    { provide: APP_FILTER, useClass: SentryGlobalFilter },
  ],
})
export class AppModule {}
