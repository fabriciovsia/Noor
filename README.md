# Noor

A small offline planner for Android: one block per month, a training counter, and notes, links and reminders on any day.

## Features

- Year overview with twelve monthly blocks and an editable topic for each month
- Note, links and timed events on each day, with Android notifications
- English and Portuguese
- Choice of app color, mark color, mark style and link style
- Backup and restore to a JSON file
- No internet permission, no account, no tracking

## Build

You need a JDK (11 or newer), `aapt`, `zipalign`, `apksigner`, `d8` (or `dalvik-exchange`) and an `android.jar` (API 23 or newer).

On Ubuntu:

```bash
sudo apt install default-jdk aapt zipalign apksigner dalvik-exchange android-sdk-platform-23
./build.sh
```

The APK is written to `build/noor.apk`. To use another SDK:

```bash
ANDROID_JAR=/path/to/android.jar ./build.sh
```

The first build creates a signing key in `private/noor.jks`, with the password from `KS_PASS` (default `android`). **Keep that key:** Android only updates an installed app if the new APK is signed with the same one.

## Make it yours

Copy `assets/plan.js` to `private/plan.js` and edit the year, default language, monthly topics, goals and routine. The `private/` folder is ignored by git.

## Project layout

| Path | What it is |
| --- | --- |
| `assets/` | Interface (HTML, CSS, JavaScript) and translations |
| `src/app/noor/` | Android shell: storage, backup and reminders |
| `res/` | Icon and theme |
| `build.sh` | Build script (no Gradle) |

## Reminders

Android 13 and newer asks for notification permission. Some manufacturers (Xiaomi, for example) stop background apps: if reminders fail, allow autostart for Noor and remove its battery restrictions.

## Privacy

Everything stays on the device. Android's own system backup may include app data if you have it turned on.