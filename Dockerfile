# Builds the web version of the app and serves it with nginx.
# (The Android/iOS apps are built by Gradle/Xcode, not by this image.)

FROM node:20-slim AS build
WORKDIR /app

COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund

COPY . .

# EXPO_PUBLIC_* values are inlined into the JavaScript bundle at build time, so they are
# build args (not runtime env vars) and are visible to users. Never pass secrets here.
# Stripe settings are left out: Stripe's package is Android/iOS only, so payments are off on web.
ARG EXPO_PUBLIC_API_URL=http://localhost:8080/api/v1/
ARG EXPO_PUBLIC_RECEIPT_EMAIL_ENDPOINT=email/send
RUN CI=1 EXPO_NO_TELEMETRY=1 npx expo export --platform web --output-dir dist

FROM nginxinc/nginx-unprivileged:stable-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
