# Cenes mobile – React Native MVP

Expo SDK 54 / TypeScript. Android first, shared iOS source. Uses existing staging REST endpoints from the Cenes web and Kotlin sources. Separate Android application ID `com.cenes.mobile` so the existing Kotlin tester app is not replaced. Original logo included.

## Local Android build
Install Node 22, Android Studio, Android SDK 36 and JDK 17. Set ANDROID_HOME and ensure adb is on PATH. From this folder:

```sh
npm install
npx expo install --fix
npx expo-doctor
npm run typecheck
npx expo prebuild --platform android
npx expo run:android
```

For a standalone tester APK (does not require Metro), use EAS preview:

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure
npx eas-cli@latest build --platform android --profile preview
```

EAS requires an Expo account; hosted build quotas and pricing depend on plan. Download APK from completed build. Alternatively use Android Studio to generate a signed release APK from the generated android project, with your own private keystore. Keep signing keys outside Git. Commit the generated package-lock.json after installation. Native directories are generated and ignored; commit them only if adopting manual native changes.

## Scope
OTP, secure session storage and refresh, dashboard, event list and filters, event detail and image modal, RSVP, authorized guest tabs, friends, profile/logout, REST chat polling/send/read and basic mute. Guest counts reflect returned member rows only, not necessarily all invited guests. No fake backend data. First 100 events/friends/messages only. No public invitation/deep links, create/edit event, availability, Me Time editing, notifications, contacts, WebSocket, purchase SDK or payment backend. Template type is a future extension point only. Four working footer tabs; no inactive create or notification buttons. iOS compilation not tested.

## Validation
Source syntax checked with TypeScript transpiler. Dependency installation, typecheck with actual Expo dependencies, Android/iOS compilation, device appearance and live staging API testing must be performed locally. No APK is bundled. No backend changes made. Expo SDK 54 chosen as a pinned baseline, not claimed to be latest. Verify API response shapes on staging. 

## v0.2 timeline preview
Uses the existing paginated GET /api/v1/events/me for normal events and Me Time.
Home shows active events in chronological order, with automatic positioning and pull-to-refresh.
Create/Edit use the existing Event Service DTOs; date/time fields accept local YYYY-MM-DD HH:mm.
Private Me Time has no location or guests. External provider colors are defined but no external data is fetched.
Authenticated image requests attach a bearer token only for the configured API origin.
No new dependencies; package.json and lockfile retained from the uploaded working project.
Source syntax checked with TypeScript transpileModule; no full typecheck, Android build or live API test performed.
Remaining: native date picker, recurrence editor, image upload, suggested friends/member editing, availability, full chat redesign, notifications, external calendar sync, large timeline virtualization.

## v0.3 patch
Copy App.tsx and src into the working project, then run `npx expo install expo-image-picker` and rebuild with `npx expo run:android`. Existing package manifest/lock retained intentionally; Expo selects compatible image picker and updates both locally. Gallery upload uses multipart file; monthly prediction uses existing web API contract. Date/time text inputs remain; no native picker or camera yet. Drawer is a left-aligned modal with fade, not gesture navigation. Guest enrichment uses existing friends list; unknown users remain generic. Chat error includes endpoint for diagnosis; 403 not resolved. Syntax checked only, no live build or API test.

## v0.4 Event section update
Copy App.tsx and src into the existing working project. Install native dependencies using `npx expo install expo-image-picker @react-native-community/datetimepicker` and rebuild with `npx expo run:android`. Existing native directories and lockfile should be retained locally. Guest selection is available on creation; editing displays existing eligible members without changing membership. Tentative guests appear under Pending with their original status. Predictions are off by default. No backend changes. Syntax checked only; native build and live API tests pending.
