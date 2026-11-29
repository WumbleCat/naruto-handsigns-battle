// Which websites may use this duel server from a player's browser. A hosted server is public,
// so without a list any page could open rooms on it. Tools that send no Origin header (health
// probes, tests) are let through: they can forge the header anyway, so refusing them adds nothing.

/**
 * Splits `DUEL_ALLOWED_ORIGINS` into origins. Entries are separated by commas; a trailing slash
 * is dropped. An empty result means every origin is allowed, which is what local play wants.
 */
export function parseAllowedOrigins(raw: string | undefined): string[] {
  if (!raw) return [];
  return raw
    .split(',')
    .map((entry) => entry.trim().replace(/\/+$/, '').toLowerCase())
    .filter((entry) => entry.length > 0);
}

/** `*` stands for part of one host label, so `https://app-*.example.com` covers preview sites. */
function matches(pattern: string, origin: string): boolean {
  if (!pattern.includes('*')) return pattern === origin;
  const source = pattern
    .split('*')
    .map((piece) => piece.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('[a-z0-9-]*');
  return new RegExp(`^${source}$`).test(origin);
}

export function isOriginAllowed(origin: string | undefined, allowed: readonly string[]): boolean {
  if (allowed.length === 0 || !origin) return true;
  const normalised = origin.replace(/\/+$/, '').toLowerCase();
  return allowed.some((pattern) => matches(pattern, normalised));
}
