import { useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import { router, useSegments } from 'expo-router';
import { Check, ChevronRight } from 'lucide-react-native';
import { radius, space } from '@sc/tokens';
import { Button, Pressable, Screen, Text, useTheme } from '@sc/ui';
import { useAuthStore } from '../state/useAuthStore.js';
import { useAcceptTerms, useTermsStatus } from '../api/hooks/useTerms.js';
import { useConfirmAge, useMe } from '../api/hooks/useMe.js';
import { isTermsGateExempt, pendingTermsDocuments, shouldShowTermsGate } from './termsGate.js';

const styles = StyleSheet.create({
  content: { paddingBottom: space.xl, gap: space.m },
  intro: { marginBottom: space.s },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: radius.tile,
    paddingVertical: space.l,
    paddingHorizontal: space.l,
  },
  rowText: { flex: 1, marginRight: space.s },
  box: {
    width: 24,
    height: 24,
    borderWidth: 2,
    borderRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: space.m,
  },
  footer: { paddingVertical: space.l, gap: space.s },
});

/**
 * Full-screen sheet that asks a signed-in user to agree to any terms or privacy
 * document whose current version they have not accepted yet, and to confirm
 * once that they are 18 or older. Mounted once in the root layout. It renders
 * nothing when signed out, on the sign-in and legal screens, when everything is
 * done, when the status request fails (offline), and after the user taps
 * "Later" (until the app is next opened). The age question has no "Later":
 * someone under 18 can only sign out.
 */
export function TermsGate() {
  const { colors } = useTheme();
  const segments = useSegments();
  const signedIn = useAuthStore((s) => s.accessToken !== null);
  const { data } = useTermsStatus(signedIn);
  const accept = useAcceptTerms();
  const { data: me } = useMe();
  const confirmAge = useConfirmAge();
  const signOut = useAuthStore((s) => s.signOut);
  const [ageTicked, setAgeTicked] = useState(false);
  const [failed, setFailed] = useState(false);
  // "Later" hides the sheet until the app is next opened. Kept in component
  // state on purpose: the gate is mounted once at the root, so this lasts
  // exactly one app session, and the user is asked again on the next launch.
  const [postponed, setPostponed] = useState(false);
  // A different account signing in on this phone is asked afresh.
  useEffect(() => {
    if (!signedIn) {
      setPostponed(false);
      setAgeTicked(false);
    }
  }, [signedIn]);

  const pending = pendingTermsDocuments(data);
  const needsAge = me?.ageConfirmed === false;
  const show = shouldShowTermsGate({
    signedIn,
    pendingCount: pending.length,
    ageConfirmed: me?.ageConfirmed,
    postponed,
    exempt: isTermsGateExempt(segments[0]),
  });
  if (!show) return null;
  const busy = accept.isPending || confirmAge.isPending;

  async function agreeToAll() {
    setFailed(false);
    try {
      if (needsAge) await confirmAge.mutateAsync();
      await Promise.all(
        pending.map((doc) => accept.mutateAsync({ key: doc.key, version: doc.version })),
      );
    } catch {
      setFailed(true);
    }
  }

  return (
    <Modal
      visible
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={() => {
        // Back closes the sheet only when "Later" is allowed.
        if (!needsAge) setPostponed(true);
      }}
    >
      <Screen>
        <ScrollView contentContainerStyle={styles.content}>
          <Text variant="h2Small" style={styles.intro}>
            {pending.length > 0 ? 'Please read and agree' : 'Confirm your age'}
          </Text>
          <Text variant="bodyLarge" color="neutral700" style={styles.intro}>
            {pending.length > 0
              ? 'Agree to these documents to keep using Stylists Center. Tap a document to read it first.'
              : 'Stylists Center is for people aged 18 and over.'}
          </Text>
          {pending.map((doc) => (
            <Pressable
              key={doc.key}
              accessibilityRole="link"
              accessibilityLabel={`Read ${doc.title}`}
              onPress={() => router.push({ pathname: '/legal/[key]', params: { key: doc.key } })}
              style={[styles.row, { borderColor: colors.divider, backgroundColor: colors.surface }]}
            >
              <View style={styles.rowText}>
                <Text variant="bodyStrong">{doc.title}</Text>
              </View>
              <ChevronRight size={20} color={colors.neutral700} />
            </Pressable>
          ))}
          {needsAge ? (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: ageTicked }}
              accessibilityLabel="I'm 18 or older"
              onPress={() => {
                setAgeTicked((v) => !v);
              }}
              style={[styles.row, { borderColor: colors.divider, backgroundColor: colors.surface }]}
            >
              <View
                style={[
                  styles.box,
                  {
                    borderColor: ageTicked ? colors.accent700 : colors.neutral700,
                    backgroundColor: ageTicked ? colors.accent700 : colors.surface,
                  },
                ]}
              >
                {ageTicked ? <Check size={16} color={colors.surface} strokeWidth={3} /> : null}
              </View>
              <View style={styles.rowText}>
                <Text variant="bodyStrong">I&apos;m 18 or older</Text>
              </View>
            </Pressable>
          ) : null}
        </ScrollView>
        <View style={styles.footer}>
          {failed ? (
            <Text variant="metaSmall" color={colors.accent700}>
              We could not save your agreement. Check your connection and try again.
            </Text>
          ) : null}
          <Button
            label={pending.length > 0 ? 'I agree' : 'Continue'}
            block
            loading={busy}
            disabled={needsAge && !ageTicked}
            onPress={() => void agreeToAll()}
          />
          {needsAge ? (
            <>
              <Button
                label="I'm under 18, sign out"
                variant="ghost"
                block
                disabled={busy}
                onPress={() => void signOut()}
              />
              <Text variant="metaSmall" color="neutral600">
                You need to be 18 or older to use Stylists Center.
              </Text>
            </>
          ) : (
            <>
              <Button
                label="Later"
                variant="ghost"
                block
                disabled={busy}
                onPress={() => {
                  setPostponed(true);
                }}
              />
              <Text variant="metaSmall" color="neutral600">
                We'll ask again next time you open the app.
              </Text>
            </>
          )}
        </View>
      </Screen>
    </Modal>
  );
}
