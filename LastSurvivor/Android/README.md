# Android 10+ (API 29+) APK Build & Verification Guide

This directory contains the Android Gradle configuration, manifest, and signing setup for building **Last Survivor** as installable APKs (`game-debug.apk` and `game-release.apk`) targeting **Android 10 (API Level 29)** through **Android 15+** on **ARM64 (`arm64-v8a`)**.

## Compatibility Targets
- **Minimum SDK**: `29` (Android 10)
- **Target SDK**: `34` (Android 14)
- **ABI**: `arm64-v8a`
- **Graphics API**: OpenGL ES 3.0 (`gl_compatibility` in `project.godot`) for broad Android 10 low-end/mid-range GPU compatibility (Mali-G31/G52, Adreno 5xx/6xx/7xx)
- **Aspect Ratios**: `16:9`, `18:9`, `19:9`, `20:9` (`sensorLandscape`, `android:max_aspect=2.4`)
- **Minimal Permissions**: `INTERNET`, `ACCESS_NETWORK_STATE`, `VIBRATE`

## Prerequisites
1. **Godot 4.3+** with Android Export Templates (`Editor -> Manage Export Templates`).
2. **Android SDK** (`platforms;android-34`, `build-tools;34.0.0`, `ndk;25.2.9519653`) & **JDK 17**.
3. Copy `LastSurvivor/Config/firebase_config.example.json` to `LastSurvivor/Config/firebase_config.json`.

## Generate Debug & Release Keystores
Never commit `.keystore`, `.jks`, or `signing.gradle` to git:

```bash
# Debug keystore
keytool -genkey -v -keystore LastSurvivor/Android/debug.keystore \
  -storepass android -alias androiddebugkey -keypass android \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=LastSurvivor Debug,O=LastSurvivor,C=US"

# Release keystore (store passwords safely outside git)
keytool -genkey -v -keystore LastSurvivor/Android/release.keystore \
  -storepass YOUR_STORE_PASS -alias lastsurvivor -keypass YOUR_KEY_PASS \
  -keyalg RSA -keysize 2048 -validity 10000 \
  -dname "CN=LastSurvivor Release,O=LastSurvivor,C=US"
```

Optionally copy `signing.gradle.example` to `signing.gradle`, or export env vars:
- `LAST_SURVIVOR_KEYSTORE_PATH`
- `LAST_SURVIVOR_KEYSTORE_PASS`
- `LAST_SURVIVOR_KEY_ALIAS`
- `LAST_SURVIVOR_KEY_PASS`

## Build Debug & Release APKs
From `LastSurvivor/`:

```bash
mkdir -p build
godot --headless --export-debug "Android Debug" build/game-debug.apk
godot --headless --export-release "Android Release" build/game-release.apk
```

Verify APK signature & Min SDK before installing:
```bash
apksigner verify --print-certs build/game-release.apk
aapt dump badging build/game-release.apk | grep -E "package:|sdkVersion|native-code"
```

## Install & Device Testing Checklist (Android 10–14)
```bash
adb install -r build/game-release.apk
adb shell am start -n com.lastsurvivor.battleroyale/com.godot.game.GodotApp
adb logcat -s godot
```
Verify on Android 10 (API 29), Android 11, 12, 13, 14 across 2GB / 3GB / 4GB RAM ARM64 devices:
- Installation succeeds (`minSdk 29`, valid V2/V3 APK signature).
- Landscape orientation & touch controls work without black screen, force close, or OOM.
- 2GB RAM devices auto-enable `Auto Low-End Mode` (`30 FPS`, Shadow OFF, dynamic scaling).
