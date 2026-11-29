import { describe, expect, it } from 'vitest';
import { isOriginAllowed, parseAllowedOrigins } from './origins.ts';

describe('parseAllowedOrigins', () => {
  it('returns no origins when the variable is unset or blank', () => {
    expect(parseAllowedOrigins(undefined)).toEqual([]);
    expect(parseAllowedOrigins(' , ')).toEqual([]);
  });

  it('splits on commas, trims, lowercases and drops trailing slashes', () => {
    expect(parseAllowedOrigins(' https://Game.example.com/ ,http://localhost:5173')).toEqual([
      'https://game.example.com',
      'http://localhost:5173',
    ]);
  });
});

describe('isOriginAllowed', () => {
  const allowed = parseAllowedOrigins('https://game.example.com,https://game-*.example.com');

  it('allows every origin when no list is configured', () => {
    expect(isOriginAllowed('https://anything.example', [])).toBe(true);
  });

  it('allows a request that carries no origin', () => {
    expect(isOriginAllowed(undefined, allowed)).toBe(true);
  });

  it('allows a listed origin whatever its case', () => {
    expect(isOriginAllowed('https://GAME.example.com', allowed)).toBe(true);
  });

  it('refuses an origin that is not listed', () => {
    expect(isOriginAllowed('https://evil.example.com', allowed)).toBe(false);
    expect(isOriginAllowed('http://game.example.com', allowed)).toBe(false);
  });

  it('matches a wildcard within one host label only', () => {
    expect(isOriginAllowed('https://game-pr-12.example.com', allowed)).toBe(true);
    expect(isOriginAllowed('https://game-x.evil.example.com', allowed)).toBe(false);
    expect(isOriginAllowed('https://game-x.example.com.evil.net', allowed)).toBe(false);
  });
});
