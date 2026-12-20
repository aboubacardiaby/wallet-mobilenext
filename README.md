# Kalipeh Wallet mobile app

Customer app for Android, iOS and web: sign-up, balance, sending and requesting money, cash agents, QR codes, payment methods, exchange rates and KYC. Built with React Native 0.74 and Expo 51.

This repository also holds the [transaction processor](processorservice/README.md), a separate background service.

## Run it

You need Node.js 22 and the API from `wallet-backend` running on port 8080.

```sh
npm ci
npm run web        # in a browser
npm run android    # needs Android Studio and its SDK
npm run ios        # needs a Mac with Xcode
```

When you register, the SMS code appears in the API log unless Twilio is configured.

### API address

Set `EXPO_PUBLIC_API_URL` in `.env` (run `cp .env.example .env`). Without it the app uses `http://localhost:8080/api/v1`. The address is written into the app at build time, so restart Expo after changing it. On a phone or emulator, `localhost` means the device itself:

- **Android emulator or USB device:** run `adb reverse tcp:8080 tcp:8080`.
- **iOS simulator:** works as it is.
- **iPhone or iPad:** set an address the device can reach. The Compose setup only accepts connections from your own computer, so its API port must also be opened to your network.
- **Release builds:** set the production HTTPS address first. Without it the app stops at start with a clear message.

### Release build for Android

Make your own signing key once and keep a copy somewhere safe:

```sh
keytool -genkeypair -v -keystore kalipeh.jks -alias kalipeh -keyalg RSA -keysize 2048 -validity 10000
```

Put these in `~/.gradle/gradle.properties` on the computer that builds, never in Git:

```
KALIPEH_STORE_FILE=/full/path/kalipeh.jks
KALIPEH_STORE_PASSWORD=...
KALIPEH_KEY_ALIAS=kalipeh
KALIPEH_KEY_PASSWORD=...
```

Without them, a release build is signed with the public test key, which stores refuse. Read the first known problem below before you publish.

### Web version in Docker

With the API already running:

```sh
docker compose up --build
```

Open http://localhost:8082. To change the port, run `cp .env.example .env` and edit it. Docker is only for the web version; it does not build Android or iOS apps.

The same Compose file can run the [processor](processorservice/README.md), which is off by default. Read its known problems first.

## Project layout

```
App.js              Entry point
src/screens/        One file per screen
src/navigation/     Signed-in and signed-out navigation
src/context/        Login state
src/utils/          Amounts, phone numbers, payment retry keys, login storage
tests/              Tests for the plain functions (npm test)
src/api/client.js   API client and address
src/data/           Country list
android/, ios/      Native projects
processorservice/   Background transaction processor
```

## Known problems

- **The stores do not accept this Expo version any more.** Google Play asks for Android API 36 and Apple for the iOS 26 SDK; Expo 51 builds for API 34. Expo has to be upgraded before publishing. Testing on your own phone works without it.
- **A forgotten PIN cannot be reset in the app,** and three wrong PINs lock the account until staff unlock it.
- **New cards cannot be added.** The API only accepts cards tokenized by Stripe's SDK, which this app does not include yet. Never send card numbers to the API instead.
- **Paying from a saved bank account only works in development,** where the API simulates it. The app hides it when the API does not allow it.
- **The Device Manager shows only this device,** because the API does not list signed-in devices.
- **In the web version, login tokens are kept in the browser's storage,** which is not encrypted. Phones use their secure storage.
- **QR codes are scanned with the camera on phones only.** The web version reads pasted text.
- **The automated tests cover only the plain functions,** not the screens.
