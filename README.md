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
- **Release builds:** set the production HTTPS address first.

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
src/utils/          Amounts, phone numbers, payment retry keys
src/api/client.js   API client and address
src/data/           Country list
android/, ios/      Native projects
processorservice/   Background transaction processor
```

## Known problems

- **New cards cannot be added.** The API only accepts cards tokenized by Stripe's SDK, which this app does not include yet. Never send card numbers to the API instead.
- **Paying from a saved bank account only works in development,** where the API simulates it. In production the API refuses it.
- **The Device Manager shows only this device,** because the API does not list signed-in devices.
- **Login tokens are kept in AsyncStorage,** which is not encrypted. Use the device's secure storage before release.
- **There are no automated tests.**
