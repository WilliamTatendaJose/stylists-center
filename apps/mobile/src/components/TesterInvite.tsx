import { useEffect, useState } from 'react';
import { Linking, Modal, Platform, StyleSheet, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSegments } from 'expo-router';
import { color, radius, space } from '@sc/tokens';
import { Button, Pressable, Text, useTheme } from '@sc/ui';
import { useAuthStore } from '../state/useAuthStore.js';
import { useTermsStatus } from '../api/hooks/useTerms.js';
import { useMe } from '../api/hooks/useMe.js';
import { isTermsGateExempt, pendingTermsDocuments } from './termsGate.js';
import {
  TESTER_INVITE_STORAGE_KEY,
  TESTER_OPT_IN_URL,
  parseTesterInviteRecord,
  shouldShowTesterInvite,
  type TesterInviteRecord,
} from './testerInvite.js';

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: color.scrim },
  sheet: {
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: space.xxl,
    paddingTop: space.xxl,
    gap: space.m,
  },
  buttons: { gap: space.sm, marginTop: space.s },
});

/**
 * Bottom sheet asking Android users to join the Google Play closed test, so
 * the app reaches Google's 12-tester minimum. Mounted once in the root layout,
 * after the terms sheet, and waits until that sheet has nothing to ask.
 * The choice is stored on the phone, not the account.
 */
export function TesterInvite() {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const segments = useSegments();
  const signedIn = useAuthStore((s) => s.accessToken !== null);
  const { data: terms } = useTermsStatus(signedIn);
  const { data: me } = useMe();
  const [record, setRecord] = useState<TesterInviteRecord | null>(null);
  const [loaded, setLoaded] = useState(false);
  // Hides the sheet straight away while the answer is being saved.
  const [closed, setClosed] = useState(false);

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(TESTER_INVITE_STORAGE_KEY)
      .then((raw) => {
        if (active) setRecord(parseTesterInviteRecord(raw));
      })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  const termsPending =
    terms === undefined || pendingTermsDocuments(terms).length > 0 || me?.ageConfirmed === false;
  const show =
    !closed &&
    shouldShowTesterInvite({
      android: Platform.OS === 'android',
      signedIn,
      exempt: isTermsGateExempt(segments[0]),
      termsPending,
      loaded,
      record,
      now: Date.now(),
    });
  if (!show) return null;

  function answer(next: TesterInviteRecord) {
    setClosed(true);
    setRecord(next);
    void AsyncStorage.setItem(TESTER_INVITE_STORAGE_KEY, JSON.stringify(next)).catch(
      () => undefined,
    );
  }

  return (
    <Modal
      visible
      transparent
      animationType="slide"
      onRequestClose={() => {
        answer({ state: 'snoozed', at: Date.now() });
      }}
    >
      <View style={styles.scrim}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityRole="button"
          accessibilityLabel="Not now"
          onPress={() => {
            answer({ state: 'snoozed', at: Date.now() });
          }}
        />
        <View
          style={[
            styles.sheet,
            { backgroundColor: colors.surface, paddingBottom: insets.bottom + space.xxl },
          ]}
        >
          <Text variant="h2Small">Help us launch on Google Play</Text>
          <Text variant="bodyLarge" color="neutral700">
            Google needs our testers to join the test before Stylists Center can go public. It takes
            about 10 seconds: open the link and tap Become a tester.
          </Text>
          <Text variant="metaSmall" color="neutral600">
            Use the same Google account as the Play Store on this phone. Then keep the app installed
            for the next two weeks.
          </Text>
          <View style={styles.buttons}>
            <Button
              label="Join the test"
              block
              onPress={() => {
                answer({ state: 'joined' });
                void Linking.openURL(TESTER_OPT_IN_URL).catch(() => undefined);
              }}
            />
            <Button
              label="I've already joined"
              variant="secondary"
              block
              onPress={() => {
                answer({ state: 'joined' });
              }}
            />
            <Button
              label="Not now"
              variant="ghost"
              block
              onPress={() => {
                answer({ state: 'snoozed', at: Date.now() });
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
