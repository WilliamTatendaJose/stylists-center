import { describe, expect, it } from 'vitest';
import { envSchema, PUBLIC_OSRM_DEMO_URL } from './env';

const base = {
  DATABASE_URL: 'postgresql://sc:sc@localhost:5432/sc',
  REDIS_URL: 'redis://localhost:6379',
  JWT_ACCESS_SECRET: 'x'.repeat(40),
  JWT_REFRESH_PEPPER: 'y'.repeat(40),
  ADMIN_JWT_ACCESS_SECRET: 'z'.repeat(40),
  ADMIN_JWT_REFRESH_PEPPER: 'w'.repeat(40),
};

/** Whether parsing reports a problem with OSRM_BASE_URL (other production keys may be missing). */
function osrmRejected(env: Record<string, string>): boolean {
  const result = envSchema.safeParse({ ...base, ...env });
  return !result.success && result.error.issues.some((i) => i.path[0] === 'OSRM_BASE_URL');
}

describe('OSRM_BASE_URL', () => {
  it('may use the public demo server outside production', () => {
    expect(osrmRejected({ NODE_ENV: 'development' })).toBe(false);
  });

  it('refuses the public demo server in production, by default or set explicitly', () => {
    expect(osrmRejected({ NODE_ENV: 'production' })).toBe(true);
    expect(osrmRejected({ NODE_ENV: 'production', OSRM_BASE_URL: PUBLIC_OSRM_DEMO_URL })).toBe(
      true,
    );
  });

  it('accepts our own routing server in production', () => {
    expect(
      osrmRejected({ NODE_ENV: 'production', OSRM_BASE_URL: 'http://osrm.railway.internal:5000' }),
    ).toBe(false);
  });
});
