# Testing on real devices (no developer accounts)

Expo Go can't run this app because of its native modules (`expo-dev-client`, `@expo/ui`), so each platform needs a **dev-client build**. You only rebuild it when native code changes: a native dependency, an `app.json` plugin or permission, or an Expo SDK upgrade. JS changes hot-reload from Metro.

## Daily loop (both platforms)

1. Put the phone and the PC on the same Wi-Fi.
2. Run `npx expo start --dev-client`.
3. Open the installed mitda dev app and pick the server, or scan the QR code.

## Android: local build on Windows

One-time setup (already done on Felix's PC):
- JDK 17+.
- Android command-line tools in `%LOCALAPPDATA%\Android\Sdk`, with `ANDROID_HOME` set to that folder.
- SDK packages: `platform-tools`, `platforms;android-37.0`, `build-tools;37.0.0`, `ndk;27.1.12297006`, `cmake;4.1.2`.

Build:

```powershell
npx expo prebuild --platform android
cd android
.\gradlew.bat assembleDebug -PreactNativeArchitectures=arm64-v8a
# APK: android\app\build\outputs\apk\debug\app-debug.apk -> sideload, or `adb install -r` it
```

**Windows path-length gotcha.** The CMake 3.22 that AGP picks by default ships ninja 1.10, which fails with `ninja: error: mkdir(...): No such file or directory` on Reanimated's deep paths. Point Gradle at CMake 4.1.2, which ships ninja 1.12 with long-path support. Add this line to `android/local.properties`:

```
cmake.dir=C:\\Users\\<you>\\AppData\\Local\\Android\\Sdk\\cmake\\4.1.2
```

`android/` is generated and gitignored, so re-add this line after `prebuild --clean`. A drive mapping (`subst`) or a junction to a short path doesn't work: `subst` breaks Expo autolinking, and Node resolves junctions back to the long path.

## iOS: GitHub Actions + Feather

- `.github/workflows/ios-dev-build.yml` builds an **unsigned** Debug dev-client IPA on a macOS runner. Run it manually from GitHub, under Actions → iOS dev build → Run workflow.
- Download the `mitda-dev-ipa` artifact and install it with Feather, which re-signs it with the sideloading certificate.
- A private repo gets about 200 free macOS minutes a month, enough for roughly 6–10 builds, so run it only after native changes.
- Entitlements that the signing certificate doesn't cover won't work, for example push notifications and `applinks:mitda.de`. Test those once a paid Apple account exists.
