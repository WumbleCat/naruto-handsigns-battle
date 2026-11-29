# The duel server image. Build from the repository root (the build needs the workspace lockfile
# and packages/duel-shared):
#   docker build -f server/Dockerfile -t jutsu-duel-server .
# Only the server and shared-rules workspaces are installed; the web app stays out of the image.
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/duel-shared/package.json packages/duel-shared/
COPY server/package.json server/
RUN npm ci --omit=dev --workspace @jutsu-duel/duel-server --workspace @jutsu-duel/duel-shared

COPY packages/duel-shared packages/duel-shared
COPY server server

USER node
# The host supplies PORT; 2567 is the fallback when run by hand.
EXPOSE 2567

# node directly, not npm, so the stop signal reaches Colyseus and rooms close cleanly.
CMD ["node", "--import", "tsx", "server/src/index.ts"]
