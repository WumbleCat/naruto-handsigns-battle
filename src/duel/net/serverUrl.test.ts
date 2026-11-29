import { describe, expect, it } from 'vitest';
import { resolveDuelServerUrl } from './serverUrl';

const hosted = { dev: false, protocol: 'https:', hostname: 'game.example.com' };

describe('resolveDuelServerUrl', () => {
  it('uses the configured address', () => {
    expect(resolveDuelServerUrl({ ...hosted, configured: ' wss://duel.example.com ' })).toBe(
      'wss://duel.example.com',
    );
  });

  it('reports no server for a hosted site without an address', () => {
    expect(resolveDuelServerUrl({ ...hosted, configured: undefined })).toBeNull();
    expect(resolveDuelServerUrl({ ...hosted, configured: '  ' })).toBeNull();
  });

  it('falls back to the page host in development, so a second device can join', () => {
    expect(
      resolveDuelServerUrl({
        configured: undefined,
        dev: true,
        protocol: 'http:',
        hostname: '192.168.1.20',
      }),
    ).toBe('ws://192.168.1.20:2567');
  });

  it('falls back to localhost for a production build previewed locally', () => {
    expect(
      resolveDuelServerUrl({
        configured: '',
        dev: false,
        protocol: 'http:',
        hostname: 'localhost',
      }),
    ).toBe('ws://localhost:2567');
  });
});
