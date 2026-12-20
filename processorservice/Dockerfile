# syntax=docker/dockerfile:1
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --omit=dev --no-audit --no-fund

COPY . .

USER node

# No port and no health check: this is a polling worker, not a server.
# It exits with an error if the database is unreachable at startup.
CMD ["node", "index.js"]
