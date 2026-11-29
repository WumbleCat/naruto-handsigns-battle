// Where the duel server lives. A hosted build is told with VITE_DUEL_SERVER_URL; local play
// falls back to port 2567 on the machine that served the page, so a second device on the same
// network can join. A hosted site with no address has no online play, only the bot.

const DEFAULT_PORT = 2567;
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

export interface ServerUrlInputs {
  /** The value of VITE_DUEL_SERVER_URL, if any. */
  configured: string | undefined;
  /** True under `vite dev`. */
  dev: boolean;
  protocol: string;
  hostname: string;
}

/** The server address, or null when this site has no duel server. */
export function resolveDuelServerUrl({
  configured,
  dev,
  protocol,
  hostname,
}: ServerUrlInputs): string | null {
  const trimmed = configured?.trim() ?? '';
  if (trimmed.length > 0) return trimmed;
  if (!dev && !LOCAL_HOSTS.has(hostname)) return null;
  return `${protocol === 'https:' ? 'wss' : 'ws'}://${hostname}:${DEFAULT_PORT}`;
}
