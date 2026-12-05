import { describe, expect, it } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import { AppLinksController } from './app-links.controller';
import type { Env } from '../../config/env';

function controller(fingerprint: string | undefined): AppLinksController {
  const config = { get: () => fingerprint } as unknown as ConfigService<Env, true>;
  return new AppLinksController(config);
}

describe('assetlinks.json', () => {
  it('lists every comma-separated fingerprint, so Play-signed and EAS-signed installs both verify', () => {
    const [entry] = controller(' AA:01 , BB:02,, ').assetLinks();
    expect(entry?.target.sha256_cert_fingerprints).toEqual(['AA:01', 'BB:02']);
  });

  it('keeps working with a single fingerprint', () => {
    const [entry] = controller('AA:01').assetLinks();
    expect(entry?.target.sha256_cert_fingerprints).toEqual(['AA:01']);
  });

  it('declares no app when unset or blank', () => {
    expect(controller(undefined).assetLinks()).toEqual([]);
    expect(controller(' , ').assetLinks()).toEqual([]);
  });
});
