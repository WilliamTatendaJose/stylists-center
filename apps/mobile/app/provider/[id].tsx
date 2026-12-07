import { useState } from 'react';
import { Share, StyleSheet, View, type ViewStyle } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { MapPin, ChevronRight, Share2, Wallet } from 'lucide-react-native';
import { space } from '@sc/tokens';
import { deriveInitials, formatCoinPrice, formatLocalPhone, type ReportReason } from '@sc/shared';
import { useAppConfig } from '../../src/api/hooks/useAppConfig.js';
import { clientPrice } from '../../src/utils/bookingPrice.js';
import {
  Screen,
  ScreenHeader,
  Text,
  Pressable,
  Avatar,
  Badge,
  StatTile,
  ImagePlaceholder,
  Button,
  ReportSheet,
  useTheme,
} from '@sc/ui';
import { useProvider } from '../../src/api/hooks/useProviders.js';
import { useMe } from '../../src/api/hooks/useMe.js';
import { useCreateReport } from '../../src/api/hooks/useReports.js';
import { describeError } from '../../src/api/errorMessage.js';
import { apiAssetUrl } from '../../src/api/client.js';
import { useBookingDraftStore, usePendingPaymentStore } from '../../src/state/index.js';
import { useBack } from '../../src/navigation/useBack.js';
import { FullScreenImageViewer } from '../../src/components/FullScreenImageViewer.js';
import { providerShareLink } from '../../src/sharing/shareLinks.js';

const styles = StyleSheet.create({
  servicePrice: { alignItems: 'flex-end' },
  paymentRow: { flexDirection: 'row', alignItems: 'center', gap: space.s, marginTop: space.m },
  reportedNote: { marginBottom: space.m },
  identity: { alignItems: 'flex-start', marginBottom: space.l },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: space.m },
  meta: { marginTop: 2, marginBottom: space.s },
  statRow: { flexDirection: 'row', gap: space.s, marginBottom: space.xxl },
  sectionLabel: { marginBottom: space.m },
  section: { marginBottom: space.xxl },
  photoRow: { flexDirection: 'row', gap: 8 },
  photoSingle: { height: 248 },
  photoPair: { flex: 1, height: 200 },
  photoLeft: { flex: 1, height: 248 },
  photoRight: { flex: 1, gap: 8 },
  photoRightTop: { height: 150 },
  photoRightBottom: { height: 90 },
  photoExtras: { flexDirection: 'row', gap: 8, marginTop: 8 },
  photoExtra: { flex: 1, height: 110 },
  photoFill: { flex: 1 },
  serviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    paddingVertical: space.ml,
  },
  serviceText: { flex: 1, minWidth: 0 },
  serviceRowDivider: { borderBottomWidth: 1 },
  fromPanel: {
    borderWidth: 1,
    borderRadius: 20,
    padding: space.l,
  },
  fromPanelBody: { marginTop: space.xs },
  reviewRow: { marginBottom: space.l },
  reviewHeader: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 2 },
  loadErrorNote: { marginBottom: space.m },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: space.l },
  directionsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.m,
    marginBottom: space.l,
  },
  directionsMiddle: { flex: 1 },
  footerRow: { flexDirection: 'row', gap: space.s },
  bookButton: { flex: 1 },
});

/**
 * Provider profile (handoff screen 5). Reachable from Home, Map search, and
 * an accepted smart-match offer — each of those call sites passes an
 * explicit `back` param (see useBack), since a plain stack pop is only
 * correct for one of the three.
 */
export default function ProviderProfile() {
  const { colors } = useTheme();
  // Each service also shows its price in coins, so clients see what their
  // coins can pay for.
  const { serviceFeeBps, serviceFeePaidBy, coinUsdCents } = useAppConfig();
  const { id, matchId } = useLocalSearchParams<{ id: string; matchId?: string }>();
  const onBack = useBack('/(tabs)');
  const { data: provider, isError: providerError, refetch: refetchProvider } = useProvider(id);
  const { data: me } = useMe();
  // A stylist previewing their own page ("View as a client") sees it as
  // clients do, minus the buttons: nobody books or messages themselves.
  const isOwnPage = !!me?.providerProfileId && me.providerProfileId === id;
  const setProvider = useBookingDraftStore((s) => s.setProvider);
  const clearPendingPayment = usePendingPaymentStore((s) => s.clearPending);

  const [reportSheetOpen, setReportSheetOpen] = useState(false);
  const [reportOutcome, setReportOutcome] = useState<{ ok: boolean; message: string } | null>(null);
  const [selectedWorkIndex, setSelectedWorkIndex] = useState<number | null>(null);
  const createReport = useCreateReport();

  // Same false-confirmation the Bookings screen had: the thank-you was shown
  // before the request resolved, so a report that never landed still told the
  // user it had.
  const submitReport = (reason: ReportReason) => {
    if (!id) return;
    createReport.mutate(
      { providerId: id, reason },
      {
        onSuccess: () => {
          setReportOutcome({ ok: true, message: 'Report sent — thanks for the heads up.' });
        },
        onError: (error) => {
          setReportOutcome({
            ok: false,
            message: describeError(error, "Couldn't send that report. Please try again."),
          });
        },
      },
    );
  };

  const goMessage = () => {
    if (!id) return;
    router.push({ pathname: '/chat/[threadId]', params: { threadId: id, providerId: id } });
  };

  const goBook = () => {
    if (!id) return;
    // Starting a fresh booking retires any payment left over from an earlier
    // one, so nothing stale can be mistaken for this booking's checkout.
    clearPendingPayment();
    setProvider(id, matchId ?? null);
    router.push('/book/slot');
  };

  const goDirections = () => {
    if (!id) return;
    router.push({ pathname: '/map/directions', params: { id } });
  };

  const shareProfile = () => {
    if (!provider) return;
    void Share.share({
      message: `Check out ${provider.displayName} on Stylists Center!\n${providerShareLink(provider.id)}`,
    });
  };

  if (!provider) {
    // Same failure this screen used to share with directions.tsx: a request
    // that never resolves reads identically to "still loading" with no way
    // out short of leaving the screen. A real failure now gets its own
    // message and a button that actually retries.
    return (
      <Screen header={<ScreenHeader title="Provider" onBack={onBack} />}>
        {providerError ? (
          <>
            <Text variant="body" color="neutral700" style={styles.loadErrorNote}>
              Couldn&apos;t load this stylist. Check your connection and try again.
            </Text>
            <Button label="Try again" onPress={() => void refetchProvider()} />
          </>
        ) : (
          <Text variant="body" color="neutral700">
            Loading…
          </Text>
        )}
      </Screen>
    );
  }

  const workImageUrls = provider.portfolioImageUrls
    .map((url) => apiAssetUrl(url))
    .filter((url): url is string => Boolean(url));
  // Indexes into `workImageUrls`, the same list the full-screen viewer pages
  // through. Only real photos are ever rendered: empty grey tiles made a
  // stylist with one photo look like their page was broken.
  const renderWorkPhoto = (uri: string, index: number, style: ViewStyle) => {
    return (
      <Pressable
        key={uri}
        accessibilityRole="button"
        accessibilityLabel={`View work photo ${String(index + 1)} full screen`}
        onPress={() => setSelectedWorkIndex(index)}
        style={style}
      >
        <ImagePlaceholder uri={uri} radius={18} style={styles.photoFill} />
      </Pressable>
    );
  };

  return (
    <>
      <Screen
        header={
          <ScreenHeader
            title={provider.displayName}
            onBack={onBack}
            right={
              <View style={styles.headerActions}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Share this profile"
                  onPress={shareProfile}
                >
                  <Share2 size={18} strokeWidth={1.8} color={colors.neutral700} />
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Report a problem"
                  onPress={() => {
                    setReportSheetOpen(true);
                  }}
                >
                  <Text variant="meta" color="neutral700">
                    Report
                  </Text>
                </Pressable>
              </View>
            }
          />
        }
        footer={
          isOwnPage ? (
            <Text variant="meta" color="neutral700">
              This is your page as clients see it. They book and message you from here.
            </Text>
          ) : (
            <View style={styles.footerRow}>
              <Button label="Message" variant="secondary" size="lg" onPress={goMessage} />
              <Button
                label={provider.unavailable ? 'Not available right now' : 'Book'}
                size="lg"
                disabled={provider.unavailable === true}
                onPress={goBook}
                style={styles.bookButton}
              />
            </View>
          )
        }
      >
        {reportOutcome ? (
          <Text
            variant="meta"
            color={reportOutcome.ok ? 'neutral700' : colors.accent700}
            style={styles.reportedNote}
            accessibilityLiveRegion="polite"
            accessibilityRole="alert"
          >
            {reportOutcome.message}
          </Text>
        ) : null}

        <View style={styles.identity}>
          <Avatar
            initials={provider.initials}
            tint={provider.tint}
            uri={apiAssetUrl(provider.profileImageUrl ?? provider.portfolioImageUrls[0])}
            size={78}
          />
          <View style={styles.nameRow}>
            <Text variant="h3">{provider.displayName}</Text>
            {provider.verified ? <Badge label="ID verified" tone="accent100" /> : null}
          </View>
          <Text variant="meta" color="neutral700" style={styles.meta}>
            {provider.categoryName} · {provider.areaName} · {provider.distanceKm.toFixed(1)} km
          </Text>
        </View>

        <View style={styles.statRow}>
          <StatTile value={provider.ratingAvg.toFixed(1)} caption="Rating" />
          <StatTile value={String(provider.completedCount)} caption="Completed" />
          <StatTile value={String(provider.yearsExperience)} caption="Years" />
        </View>

        {workImageUrls.length > 0 ? (
          <View style={styles.section}>
            <Text variant="sectionLabel" style={styles.sectionLabel}>
              Work
            </Text>
            {/* The layout follows how many photos there are: one fills the row,
              two sit side by side, three use the large-left/two-right mosaic,
              and any beyond that go in a row underneath. */}
            {workImageUrls.length === 1 && workImageUrls[0] ? (
              renderWorkPhoto(workImageUrls[0], 0, styles.photoSingle)
            ) : workImageUrls.length === 2 ? (
              <View style={styles.photoRow}>
                {workImageUrls.map((uri, index) => renderWorkPhoto(uri, index, styles.photoPair))}
              </View>
            ) : workImageUrls.length >= 3 &&
              workImageUrls[0] &&
              workImageUrls[1] &&
              workImageUrls[2] ? (
              <>
                <View style={styles.photoRow}>
                  {renderWorkPhoto(workImageUrls[0], 0, styles.photoLeft)}
                  <View style={styles.photoRight}>
                    {renderWorkPhoto(workImageUrls[1], 1, styles.photoRightTop)}
                    {renderWorkPhoto(workImageUrls[2], 2, styles.photoRightBottom)}
                  </View>
                </View>
                {workImageUrls.length > 3 ? (
                  <View style={styles.photoExtras}>
                    {workImageUrls
                      .slice(3)
                      .map((uri, index) => renderWorkPhoto(uri, index + 3, styles.photoExtra))}
                  </View>
                ) : null}
              </>
            ) : null}
          </View>
        ) : null}

        <View style={styles.section}>
          <Text variant="sectionLabel" style={styles.sectionLabel}>
            Services
          </Text>
          {provider.priceDisplay === 'list' ? (
            provider.services.map((service, index) => (
              <View
                key={service.id}
                style={[
                  styles.serviceRow,
                  index < provider.services.length - 1
                    ? [styles.serviceRowDivider, { borderBottomColor: colors.divider }]
                    : null,
                ]}
              >
                <Avatar
                  initials={deriveInitials(service.name)}
                  uri={apiAssetUrl(service.imageUrls?.[0])}
                  size={58}
                />
                <View style={styles.serviceText}>
                  <Text variant="body">{service.name}</Text>
                  <Text variant="meta" color="neutral600">
                    {service.durationMinutes} min
                  </Text>
                </View>
                <View style={styles.servicePrice}>
                  <Text variant="bodyStrong">${(service.priceUsdCents / 100).toFixed(0)}</Text>
                  <Text variant="metaSmall" color="neutral600">
                    {formatCoinPrice(
                      clientPrice(service.priceUsdCents, serviceFeeBps, serviceFeePaidBy)
                        .totalUsdCents,
                      coinUsdCents,
                    )}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <View style={[styles.fromPanel, { borderColor: colors.divider }]}>
              <Text variant="h3">
                ${((provider.fromPriceUsdCents ?? 0) / 100).toFixed(0)} and up
              </Text>
              <Text variant="meta" color="neutral700" style={styles.fromPanelBody}>
                Final price agreed in chat before you pay.
              </Text>
            </View>
          )}
        </View>

        <View style={styles.section}>
          <Text variant="sectionLabel" style={styles.sectionLabel}>
            Recent reviews
          </Text>
          {provider.reviews.map((review) => (
            <View key={review.id} style={styles.reviewRow}>
              <View style={styles.reviewHeader}>
                <Text variant="bodyStrong">{review.authorName}</Text>
                <Text variant="bodyStrong" color={colors.accent700}>
                  {review.rating} ★
                </Text>
              </View>
              <Text variant="body" color="neutral700">
                {review.text}
              </Text>
            </View>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="See it on the map and get directions"
          onPress={goDirections}
          style={styles.directionsRow}
        >
          <MapPin size={16} strokeWidth={1.8} color={colors.accent} />
          <View style={styles.directionsMiddle}>
            <Text variant="body">
              {provider.areaName} · {provider.distanceKm.toFixed(1)} km from you
            </Text>
            <Text variant="meta" color="neutral600">
              See it on the map and get directions
            </Text>
          </View>
          <ChevronRight size={18} strokeWidth={1.8} color={colors.neutral600} />
        </Pressable>

        <Text variant="meta" color="neutral600">
          {provider.workingHoursLabel}
        </Text>

        {/* Plain text on purpose: shown for clients to pay the stylist
            directly, not a tap-to-call or tap-to-pay link. */}
        {provider.paymentPhone ? (
          <View style={styles.paymentRow}>
            <Wallet size={16} strokeWidth={1.8} color={colors.neutral600} />
            <Text variant="meta" color="neutral700">
              Pay by mobile money: {formatLocalPhone(provider.paymentPhone)}
            </Text>
          </View>
        ) : null}
      </Screen>

      <FullScreenImageViewer
        urls={workImageUrls}
        initialIndex={selectedWorkIndex}
        onClose={() => setSelectedWorkIndex(null)}
        onPrevious={() =>
          setSelectedWorkIndex((current) => (current === null ? null : Math.max(0, current - 1)))
        }
        onNext={() =>
          setSelectedWorkIndex((current) =>
            current === null ? null : Math.min(workImageUrls.length - 1, current + 1),
          )
        }
      />

      <ReportSheet
        open={reportSheetOpen}
        onClose={() => {
          setReportSheetOpen(false);
        }}
        onSubmit={submitReport}
      />
    </>
  );
}
