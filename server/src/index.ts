// Colyseus server bootstrap for the online duel. One process hosts many rooms; each room is a
// private two-seat match found by its room id (the invite code).
import { Server, matchMaker } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import { DUEL_ROOM_NAME } from '@jutsu-duel/duel-shared';
import { DuelRoom, TEST_TIMINGS_ALLOWED } from './rooms/DuelRoom.ts';
import { isOriginAllowed, parseAllowedOrigins } from './security/origins.ts';

/** The slice of the Express app the health probe needs; express types are not installed. */
interface HealthRoutes {
  get: (
    path: string,
    handler: (req: unknown, res: { json: (body: unknown) => void }) => void,
  ) => void;
}

export interface DuelServerOptions {
  /** Websites allowed to connect from a browser; empty allows all (local play). */
  allowedOrigins?: readonly string[];
}

export function createDuelServer({ allowedOrigins = [] }: DuelServerOptions = {}): Server {
  const server = new Server({
    transport: new WebSocketTransport({
      // The real gate: a seat is only usable over the socket, and browsers cannot forge Origin.
      verifyClient: (info: { origin?: string }) => isOriginAllowed(info.origin, allowedOrigins),
    }),
    greet: false,
    express: (app: HealthRoutes) => {
      app.get('/health', (_req, res) => {
        res.json({ ok: true, room: DUEL_ROOM_NAME });
      });
    },
  });
  // Matchmaking is plain HTTP; this keeps other sites' pages from reading its answers.
  matchMaker.controller.getCorsHeaders = (headers) => {
    const origin = headers.get('origin') ?? undefined;
    return {
      'Access-Control-Allow-Origin': isOriginAllowed(origin, allowedOrigins)
        ? (origin ?? '*')
        : 'null',
      Vary: 'Origin',
    };
  };
  server.define(DUEL_ROOM_NAME, DuelRoom);
  return server;
}

// Hosts such as Railway hand the port over as PORT; DUEL_SERVER_PORT is the local override.
const port = Number(process.env.DUEL_SERVER_PORT ?? process.env.PORT ?? 2567);
const entry = process.argv[1]?.replace(/\\/g, '/') ?? '';

if (import.meta.url.endsWith(entry.slice(entry.lastIndexOf('/')))) {
  const allowedOrigins = parseAllowedOrigins(process.env.DUEL_ALLOWED_ORIGINS);
  const server = createDuelServer({ allowedOrigins });
  server
    .listen(port)
    .then(() => {
      console.log(`[duel] listening on port ${port}`);
      console.log(
        allowedOrigins.length > 0
          ? `[duel] accepting browsers from ${allowedOrigins.join(', ')}`
          : '[duel] accepting browsers from any site (DUEL_ALLOWED_ORIGINS is not set)',
      );
      if (TEST_TIMINGS_ALLOWED)
        console.log('[duel] test timings are enabled (DUEL_ALLOW_TEST_TIMINGS)');
    })
    .catch((error: unknown) => {
      console.error('[duel] failed to start', error);
      process.exit(1);
    });
}
