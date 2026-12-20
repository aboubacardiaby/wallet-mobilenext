# syntax=docker/dockerfile:1
# Web build of the mobile app, for previews. Android and iOS are built with
# Expo on your own machine; see README.md.

FROM node:22-alpine AS builder

WORKDIR /app
ENV CI=1 EXPO_NO_TELEMETRY=1

COPY package*.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .

# Written into the JavaScript at build time; changing it needs a rebuild.
ARG EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1
ENV EXPO_PUBLIC_API_URL=$EXPO_PUBLIC_API_URL

RUN npx expo export --platform web


FROM nginxinc/nginx-unprivileged:stable-alpine AS runtime

COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD ["wget", "-q", "-O", "/dev/null", "http://127.0.0.1:8080/"]
