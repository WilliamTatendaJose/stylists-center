import { describe, expect, it } from 'vitest';
import {
  TESTER_INVITE_SNOOZE_MS,
  parseTesterInviteRecord,
  shouldShowTesterInvite,
} from './testerInvite.js';

const base = {
  android: true,
  signedIn: true,
  exempt: false,
  termsPending: false,
  loaded: true,
  record: null,
  now: 1_000_000_000_000,
};

describe('shouldShowTesterInvite', () => {
  it('shows to a signed-in Android user who never answered', () => {
    expect(shouldShowTesterInvite(base)).toBe(true);
  });

  it.each([
    ['not Android', { android: false }],
    ['signed out', { signedIn: false }],
    ['on a sign-in or legal screen', { exempt: true }],
    ['while the terms sheet has something to ask', { termsPending: true }],
    ['before the stored answer is read', { loaded: false }],
  ])('stays hidden when %s', (_label, change) => {
    expect(shouldShowTesterInvite({ ...base, ...change })).toBe(false);
  });

  it('stays hidden for good after Join or Already joined', () => {
    expect(shouldShowTesterInvite({ ...base, record: { state: 'joined' } })).toBe(false);
  });

  it('comes back a week after Not now, not before', () => {
    const at = base.now;
    const snoozed = { state: 'snoozed' as const, at };
    expect(
      shouldShowTesterInvite({ ...base, record: snoozed, now: at + TESTER_INVITE_SNOOZE_MS - 1 }),
    ).toBe(false);
    expect(
      shouldShowTesterInvite({ ...base, record: snoozed, now: at + TESTER_INVITE_SNOOZE_MS }),
    ).toBe(true);
  });
});

describe('parseTesterInviteRecord', () => {
  it('reads both stored answers', () => {
    expect(parseTesterInviteRecord('{"state":"joined"}')).toEqual({ state: 'joined' });
    expect(parseTesterInviteRecord('{"state":"snoozed","at":5}')).toEqual({
      state: 'snoozed',
      at: 5,
    });
  });

  it('treats missing or corrupt values as never answered', () => {
    expect(parseTesterInviteRecord(null)).toBeNull();
    expect(parseTesterInviteRecord('not json')).toBeNull();
    expect(parseTesterInviteRecord('{"state":"snoozed"}')).toBeNull();
    expect(parseTesterInviteRecord('{"state":"other"}')).toBeNull();
  });
});
