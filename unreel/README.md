# Unreel

Minimal Instagram Reels blocker, timestamp-accurate study timer, and competitive study groups — structured as both a zero-build web app and a ready-to-build **Capacitor + Kotlin Android** project.

## Run the web app

Double-click `Open Unreel.bat`, or run:

```powershell
powershell -ExecutionPolicy Bypass -File .\serve.ps1 -Port 4173
```

Then open `http://localhost:4173`.

## Project structure

- `index.html`, `styles.css`, `js/` — Minimal web frontend (no bundler required).
- `js/store.js` — Local-first store with persisted `startedAtMs`/`endAtMs` timer state (accurate across tab closes and screen locks).
- `js/supabase-client.js` & `supabase/schema.sql` — Optional real multiplayer backend for study groups & leaderboards.
- `js/native/blocker-bridge.js` — Capacitor bridge to native Android plugin `UnreelBlocker`.
- `android/app/src/main/java/app/unreel/focus/`:
  - `ReelsBlockerService.kt` — `AccessibilityService` that blocks only Instagram Reels (with single-DM-clip exception) plus optional Explore / YouTube Shorts.
  - `StudyTimerService.kt` — Android foreground service keeping active focus timers alive with a persistent chronometer notification.
  - `UnreelBlockerPlugin.kt` — Capacitor plugin syncing rules, permissions, battery exemption, and block stats.
  - `BlockerPrefs.kt` — SharedPreferences rule/stat storage.
- `.github/workflows/build-apk.yml` — Builds `app-debug.apk` in GitHub Actions with zero local Android SDK setup required.

## Build the Android APK

**Option A — Cloud build (easiest):**
1. Push this folder to a GitHub repository.
2. Open the **Actions** tab → **Build Unreel Android APK**.
3. Download `unreel-debug-apk` from the workflow artifacts and install on your Android phone.

**Option B — Local build (Node.js + Android Studio required):**
```bash
npm install
npm run sync:www
npx cap add android   # copy back android/app/src/main/* if overwritten
npx cap sync android
npx cap open android
```

On first launch on Android, open **Blocker → Enable service** to turn on the Accessibility Service, and tap **Battery exemption** so Android keeps it running.

## Enable real multiplayer groups (optional)

1. Create a free project at Supabase.
2. Run `supabase/schema.sql` in the SQL Editor.
3. Click the cloud icon in the Unreel header, paste your **Project URL** and **Anon key**, toggle **Enable live sync**, and save.

## Notes

- Instagram occasionally updates internal view IDs; if Reels blocking ever stops triggering after an Instagram update, check `IG_REELS_VIEW_IDS` in `ReelsBlockerService.kt`.
- iOS does not permit third-party apps to block a single tab inside the native Instagram app, so native tab blocking is Android-only.
