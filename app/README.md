# Competitive Companion

Mobile app for the Competitive Companion study (final-year SENG402 research
project). Each participant is in a daily step-count race against a virtual
walking companion — the app reads real steps from the phone's health platform
and the server paces the companion against them.

## How it works

- Steps come from Apple Health (iOS) or Health Connect (Android) and sync to
  the Companion server, which computes the companion's side of the race.
- The home screen shows the race, today's scores and the companion's messages.
  Three daily notifications (morning, midday, 9pm) prompt a check-in.
- 9pm locks the day's result; the evening reflection then collects a short
  daily survey.
- Participants enrol with a nickname and a group password. The password selects
  the study arm: GA (predetermined companion), GB (adaptive companion),
  GC (adaptive companion with chat replies).

## Layout

```
app/(tabs)/       home, reflection, history and info screens
components/       hero card, chat bubbles, step charts
health/           step reading — steps.ios.ts / steps.android.ts (Metro platform swap)
hooks/            useSession — enrolment, sync and online state
api.ts            all server calls
notifications.ts  daily check-in notifications
```

## Run

```bash
npm install
cp .env.example .env      # points the app at the server
npm run dev               # start the dev server (dev client)
```

Health data needs a development build (`npm run build:dev:ios` /
`build:dev:android`), not Expo Go. `npm run web` runs in a browser with steps
stubbed out.

## Tech stack

React Native · Expo (expo-router) · TypeScript · react-native-health /
react-native-health-connect · EAS for builds and OTA updates.
