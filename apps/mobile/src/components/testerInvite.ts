/**
 * When to show the "join the Google Play test" sheet. Google gives the app no
 * way to tell whether this user has opted in to the closed test, so the sheet
 * never blocks anything: "Join" and "Already joined" hide it for good on this
 * phone, and "Not now" hides it for a week.
 */
export const TESTER_OPT_IN_URL = 'https://play.google.com/apps/testing/zw.co.stylistscenter.app';
export const TESTER_INVITE_STORAGE_KEY = 'testerInvite:v1';
export const TESTER_INVITE_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;

export type TesterInviteRecord = { state: 'joined' } | { state: 'snoozed'; at: number };

export function parseTesterInviteRecord(raw: string | null): TesterInviteRecord | null {
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as Partial<{ state: string; at: number }>;
    if (value.state === 'joined') return { state: 'joined' };
    if (value.state === 'snoozed' && typeof value.at === 'number') {
      return { state: 'snoozed', at: value.at };
    }
  } catch {
    // A corrupt value is treated as "never answered".
  }
  return null;
}

export function shouldShowTesterInvite(state: {
  android: boolean;
  signedIn: boolean;
  /** Sign-in and legal screens, where the terms sheet also stays out of the way. */
  exempt: boolean;
  /** The terms sheet has something to ask, or hasn't loaded yet: it goes first. */
  termsPending: boolean;
  /** False until the stored answer has been read, so the sheet never flashes. */
  loaded: boolean;
  record: TesterInviteRecord | null;
  now: number;
}): boolean {
  if (!state.android || !state.signedIn || state.exempt || state.termsPending || !state.loaded) {
    return false;
  }
  if (state.record === null) return true;
  if (state.record.state === 'joined') return false;
  return state.now - state.record.at >= TESTER_INVITE_SNOOZE_MS;
}
