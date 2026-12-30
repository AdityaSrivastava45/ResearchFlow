import { describe, expect, it } from 'vitest';
import { ConfigError, loadConfig, parseTrustProxy } from '../src/core/config.js';
import { makeConfig } from './helpers.js';

describe('SEC-008 environment configuration', () => {
  it('SEC-008 fails fast when required configuration is missing', () => {
    expect(() => loadConfig({})).toThrow(ConfigError);
  });

  it('SEC-008 rejects non-HTTPS APP_ORIGIN in production', () => {
    expect(() =>
      loadConfig({ ...process.env, NODE_ENV: 'production', APP_ORIGIN: 'http://example.com' }),
    ).toThrow(ConfigError);
  });

  it('SEC-004 parses trust proxy only when explicitly configured', () => {
    expect(parseTrustProxy(undefined)).toBe(false);
    expect(parseTrustProxy('1')).toBe(1);
    expect(parseTrustProxy('10.0.0.5')).toBe('10.0.0.5');
    expect(makeConfig().nodeEnv).toBe('test');
  });
});
