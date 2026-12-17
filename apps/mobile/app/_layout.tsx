// First, so errors while the rest of the app loads are caught too.
import { setReportingUser, withSentry } from '../src/observability/sentry.js';
import { useEffect } from 'react';
import { AppState, Platform, StyleSheet } from 'react-native';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { focusManager } from '@tanstack/react-query';
import {
  useFonts,
  Archivo_400Regular,
  Archivo_600SemiBold,
  Archivo_800ExtraBold,
} from '@expo-google-fonts/archivo';
import { PERSIST_OPTIONS, queryClient } from '../src/api/queryClient.js';
import { useAuthStore, useInviteStore, useSessionStore } from '../src/state/index.js';
import { downloadAvondaleAreaPack } from '../src/offline/downloadAreaPack.js';
import { useAuthGate } from '../src/auth/useAuthGate.js';
import { AppErrorBoundary } from '../src/errors/AppErrorBoundary.js';
import { registerPushToken } from '../src/notifications/registerPushToken.js';
import { useNotificationRouting } from '../src/notifications/useNotificationRouting.js';
import { ThemeProvider } from '@sc/ui';
import { useClaimReferral } from '../src/api/hooks/useWallet.js';
import { useMe } from '../src/api/hooks/useMe.js';
import { ApiError } from '../src/api/errors.js';
import { TermsGate } from '../src/components/TermsGate.js';
import { TesterInvite } from '../src/components/TesterInvite.js';

// expo-router renders a route's exported `ErrorBoundary` when that segment
// throws. Exported from the root layout so it covers every screen.
export { AppErrorBoundary as ErrorBoundary };

// Called at module scope so the native launch screen cannot auto-hide before
// fonts and the persisted auth/session state have finished loading.
void SplashScreen.preventAutoHideAsync();
SplashScreen.setOptions({ duration: 350, fade: true });

const styles = StyleSheet.create({
  root: { flex: 1 },
});

/**
 * Root layout. GestureHandlerRootView must wrap everything for
 * react-native-gesture-handler to work at all; SafeAreaProvider is required
 * by every Screen's useSafeAreaInsets() call. PersistQueryClientProvider
 * makes the HTTP hooks in src/api/hooks available to every screen, and
 * restores the last-known-good server state from AsyncStorage on cold start
 * (plan §7) so a screen still shows something before the first real fetch
 * resolves.
 */
function RootLayout() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const subscription = AppState.addEventListener('change', (state) => {
      focusManager.setFocused(state === 'active');
    });
    return () => subscription.remove();
  }, []);
  const [fontsLoaded, fontError] = useFonts({
    Archivo_400Regular,
    Archivo_600SemiBold,
    Archivo_800ExtraBold,
  });
  const hasDownloadedOfflinePack = useSessionStore((s) => s.hasDownloadedOfflinePack);
  const setHasDownloadedOfflinePack = useSessionStore((s) => s.setHasDownloadedOfflinePack);
  const themeMode = useSessionStore((s) => s.themeMode);
  const setThemeMode = useSessionStore((s) => s.setThemeMode);

  // Stands in for "on first login" (plan §5/§9 item 18) until auth exists —
  // downloads the client's home-area tile pack once so the map screens work
  // offline afterwards. Left false on failure so it retries next launch.
  useEffect(() => {
    if (hasDownloadedOfflinePack) return;
    downloadAvondaleAreaPack()
      .then((created) => {
        if (created) setHasDownloadedOfflinePack(true);
      })
      .catch(() => {
        /* retried on next app launch */
      });
  }, [hasDownloadedOfflinePack, setHasDownloadedOfflinePack]);

  // A font that fails to load must not hold the app hostage: `fontsLoaded`
  // stays false forever in that case, and gating on it alone left the user
  // staring at a blank screen with no error and no recovery. Rendering
  // anyway degrades to the system typeface, which is strictly better than
  // an app that never starts.
  const fontsReady = fontsLoaded || !!fontError;

  // Providers mount unconditionally, not behind the fonts/auth gate: the gate
  // itself (useAuthGate -> useMe -> useQuery) needs a QueryClient from
  // PersistQueryClientProvider to read from. The previous version called
  // useAuthGate() here, in RootLayout's own body — outside the JSX these
  // providers wrap — so every launch crashed with "No QueryClient set,
  // use QueryClientProvider to set one" before a single screen rendered.
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <PersistQueryClientProvider client={queryClient} persistOptions={PERSIST_OPTIONS}>
          <ThemeProvider mode={themeMode} onModeChange={setThemeMode}>
            <AuthGatedNavigator fontsReady={fontsReady} />
            <TermsGate />
            <TesterInvite />
          </ThemeProvider>
        </PersistQueryClientProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default withSentry(RootLayout);

/** Rendered inside every provider above, so useAuthGate's useMe() call can actually find a QueryClient. */
function AuthGatedNavigator({ fontsReady }: { fontsReady: boolean }) {
  const isAuthHydrated = useAuthGate();
  const accessToken = useAuthStore((s) => s.accessToken);
  const pendingReferralCode = useInviteStore((s) => s.pendingReferralCode);
  const clearPendingReferralCode = useInviteStore((s) => s.clearPendingReferralCode);
  const { mutate: claimReferral, isPending: isClaimingReferral } = useClaimReferral();

  useEffect(() => {
    if (!accessToken || !pendingReferralCode || isClaimingReferral) return;
    claimReferral(
      { referralCode: pendingReferralCode },
      {
        onSuccess: clearPendingReferralCode,
        onError: (error) => {
          // Keep a pending invite through network failures so it can retry on
          // the next launch, but discard invalid/expired links.
          if (error instanceof ApiError && error.status >= 400 && error.status < 500) {
            clearPendingReferralCode();
          }
        },
      },
    );
  }, [
    accessToken,
    claimReferral,
    clearPendingReferralCode,
    isClaimingReferral,
    pendingReferralCode,
  ]);

  // Registers once signed in, and again after a sign-in on this phone: the
  // registration call needs the session, so running it only at launch left
  // anyone who signed in afterwards without notifications until a restart.
  const signedIn = accessToken !== null;
  // Crash reports carry the account id only, so support can find the account.
  const { data: me } = useMe();
  const myId = signedIn ? (me?.id ?? null) : null;
  useEffect(() => {
    setReportingUser(myId);
  }, [myId]);
  useEffect(() => {
    if (!isAuthHydrated || !signedIn) return;
    void registerPushToken().catch((error: unknown) => {
      // Push must never block sign-in or rendering; the next launch retries.
      // It is logged rather than swallowed because the common failure —
      // Firebase not configured for this build, so getExpoPushTokenAsync
      // cannot mint a token — is otherwise completely invisible: the app
      // behaves normally and notifications simply never arrive, with nothing
      // anywhere saying why.
      console.warn('[push] could not register this device for notifications:', error);
    });
  }, [isAuthHydrated, signedIn]);

  // Gated on the same condition as the navigator below, since routing to a
  // screen before <Stack> exists throws — and a cold start from a notification
  // tap is precisely when that ordering matters.
  useNotificationRouting(fontsReady && isAuthHydrated);

  useEffect(() => {
    if (!fontsReady || !isAuthHydrated) return;
    void SplashScreen.hideAsync();
  }, [fontsReady, isAuthHydrated]);

  if (!fontsReady || !isAuthHydrated) return null;
  return <Stack screenOptions={{ headerShown: false }} />;
}
