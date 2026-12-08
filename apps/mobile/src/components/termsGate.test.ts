import { describe, expect, it } from 'vitest';
import { isTermsGateExempt, pendingTermsDocuments, shouldShowTermsGate } from './termsGate.js';

const doc = (key: 'privacy' | 'terms-clients', accepted: boolean) => ({
  key,
  title: key,
  version: 1,
  accepted,
});

describe('pendingTermsDocuments', () => {
  it('keeps only the documents the user has not accepted, in server order', () => {
    const docs = [doc('terms-clients', true), doc('privacy', false)];
    expect(pendingTermsDocuments(docs)).toEqual([doc('privacy', false)]);
  });

  it('is empty while the status is unknown, so an offline user is not blocked', () => {
    expect(pendingTermsDocuments(undefined)).toEqual([]);
  });
});

describe('isTermsGateExempt', () => {
  it('stays out of the way on sign-in and legal screens', () => {
    expect(isTermsGateExempt('(auth)')).toBe(true);
    expect(isTermsGateExempt('legal')).toBe(true);
  });

  it('shows on every other screen, including before any route is known', () => {
    expect(isTermsGateExempt('(tabs)')).toBe(false);
    expect(isTermsGateExempt('profile')).toBe(false);
    expect(isTermsGateExempt(undefined)).toBe(false);
  });
});

describe('shouldShowTermsGate', () => {
  const base = {
    signedIn: true,
    pendingCount: 0,
    ageConfirmed: true as boolean | undefined,
    postponed: false,
    exempt: false,
  };

  it('stays hidden when there is nothing to ask', () => {
    expect(shouldShowTermsGate(base)).toBe(false);
  });

  it('asks for documents, and "Later" hides them', () => {
    expect(shouldShowTermsGate({ ...base, pendingCount: 2 })).toBe(true);
    expect(shouldShowTermsGate({ ...base, pendingCount: 2, postponed: true })).toBe(false);
  });

  it('asks for age even with no documents, and "Later" cannot hide it', () => {
    expect(shouldShowTermsGate({ ...base, ageConfirmed: false })).toBe(true);
    expect(shouldShowTermsGate({ ...base, ageConfirmed: false, postponed: true })).toBe(true);
  });

  it('asks nothing about age before /me loads or from an older server', () => {
    expect(shouldShowTermsGate({ ...base, ageConfirmed: undefined })).toBe(false);
  });

  it('stays out of the way when signed out and on sign-in or legal screens', () => {
    expect(shouldShowTermsGate({ ...base, ageConfirmed: false, signedIn: false })).toBe(false);
    expect(shouldShowTermsGate({ ...base, ageConfirmed: false, exempt: true })).toBe(false);
  });
});
