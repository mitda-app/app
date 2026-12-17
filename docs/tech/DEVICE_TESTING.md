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

CMake 4 also needs `CMAKE_POLICY_VERSION_MINIMUM=3.5` in the environment, or expo-updates' `CMakeLists.txt` fails to configure. `android/` is generated and gitignored, so re-add the `cmake.dir` line after `prebuild --clean`. A drive mapping (`subst`) or a junction to a short path doesn't work: `subst` breaks Expo autolinking, and Node resolves junctions back to the long path.

**Gradle memory.** The checked-in 512 MB Metaspace cap kills the Gradle daemon. Build with:

```powershell
.\gradlew.bat --stop
.\gradlew.bat assembleDebug -PreactNativeArchitectures=x86_64 --max-workers=3 "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1536m" "-Pkotlin.compiler.execution.strategy=in-process"
```

Run `gradlew --stop` before starting the emulator: Gradle, the emulator and Metro together exhaust 16 GB. Metro runs out of heap with many web clients open: set `NODE_OPTIONS=--max-old-space-size=8192`.

## Android: GitHub Actions

- `.github/workflows/android-build.yml` (Actions → Android build → Run workflow) builds an arm64 APK on an Ubuntu runner, Debug (dev client, JS from Metro) or Release (JS embedded, reads the same repo Variables as the iOS build). Download the `mitda-<config>-apk` artifact and open it on the phone, or `adb install -r` it.
- Release is signed with the prebuild template's debug keystore: fine for sideloading, not for Play. Play Integrity never passes on it (see `SECURITY.md`).

## iOS: GitHub Actions + Feather

- `.github/workflows/ios-dev-build.yml` builds an **unsigned** Debug dev-client IPA on a macOS runner. Run it manually from GitHub, under Actions → iOS dev build → Run workflow.
- Download the `mitda-dev-ipa` artifact and install it with Feather, which re-signs it with the sideloading certificate.
- The repo is public, so GitHub-hosted runners (macOS included) cost nothing and have no minute cap. If it ever goes private, the free plan's 2,000 minutes bill macOS at 10×, about 200 macOS minutes or 6–10 builds a month.
- Entitlements that the signing certificate doesn't cover won't work, for example push notifications and `applinks:mitda.de`. Test those once a paid Apple account exists.

## Checking the standalone (Release) app without a phone

- **iOS:** `.github/workflows/ios-sim-check.yml` (Actions → iOS simulator check) builds the Release app for the iOS Simulator, launches it and uploads screenshots after 5, 20 and 45 s, the app log and any crash report (artifacts `ios-sim-check-light` and `ios-sim-check-dark`, one job each). It fails if the app isn't running after 45 s. The compiled app is cached by native fingerprint (`@expo/fingerprint`): after a JS-only change the run only re-bundles the JS into the cached app; a native change (dependency, `app.json`, plugin, `modules/`) rebuilds it (about 30 macOS minutes). After changing the build step, bump the `v1` in the cache key.
- **UI tour (iOS):** the same workflow then drives the app with Maestro as a guest (German, located in Chemnitz) and screenshots it into the artifact's `tour/` folder. Input `flow`: `all` (both), `tour` (`.maestro/tour.yaml`: the tabs and every page a link reaches, about 40 min per appearance) or `detail` (`.maestro/detail.yaml`: an event, a place, Pläne with something collected, about 10 min). It runs from any branch: dispatch the workflow with that branch as ref. Taps find things by their German label and are optional, so a renamed label costs a screenshot, not the run: check the shots show what their name says. Signed-in screens are not covered. The last review made from it: `docs/design/UI_REVIEW.md`.
- **Store screenshots:** the listing's pictures are HTML slides (`store/slides.html`: a line, a phone, a capture of the real app in it; mock-up `docs/design/mockups/store-screens.html`), rendered by `npm run store:shots [ios|android]` into `store/out/` at 1320 × 2868 (iOS) and 1080 × 1920 plus the 1024 × 500 feature graphic (Play). The script fails while a capture is missing. The captures live in `store/captures/<ios|android>/` as `feed.png`, `map.png`, `deal.png`, `vote.png`, `home.png`. iOS: run the simulator check with `flow` = `store` (it picks the iPhone 17 Pro Max; `.maestro/store.yaml` takes feed and map, and each `name=link` in the `links` input is opened and shot by `.maestro/shot.yaml`), then copy the five files out of the light artifact's `tour/` folder. Open: the Android captures, and the content behind the deal, vote and home links (there is no seed data; a slide shows only what is really in the app).
- **Android emulator on Windows** (free, unlimited). One-time: `sdkmanager "emulator" "system-images;android-35;google_apis;x86_64"`, then `avdmanager create avd -n mitda -k "system-images;android-35;google_apis;x86_64" -d pixel_7`. Run:

  ```powershell
  & "$env:LOCALAPPDATA\Android\Sdk\emulator\emulator.exe" -avd mitda -no-snapshot -gpu host
  cd android; .\gradlew.bat assembleRelease -PreactNativeArchitectures=x86_64
  adb install -r app\build\outputs\apk\release\app-release.apk
  ```

  The Release bundle takes `EXPO_PUBLIC_*` from `.env.local`. Use `-gpu host`, because `swiftshader_indirect` crashed the emulator. If the app shows only skeletons, the emulator has no network (`Unable to resolve host` in `adb logcat -s ReactNativeJS`): run `adb shell svc wifi enable` and `adb shell svc data enable`.

  **The map needs hardware graphics.** On software graphics (`-gpu auto` without a usable driver, `GLES: … SwiftShader` in `adb shell dumpsys SurfaceFlinger`) the map draws no text at all: no street names, no pin names, no numbers in the clusters. An emulator that a tool started for you may run that way: shut it down and start it with `-gpu host` (above) before judging the map.

**Emulator with the debug dev client.** Start the emulator with `Start-Process` so it outlives the session. A crashed emulator leaves `*.lock` files in `~/.android/avd/mitda.avd`: delete them before the next start. Install the `assembleDebug` APK (x86_64, see above), then:

```powershell
adb reverse tcp:8081 tcp:8081
adb shell am start -a android.intent.action.VIEW -d "mitda://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081" de.mitda.app
```

A hung adb: stop all adb processes, run `adb start-server`, then `adb reverse` again. `uiautomator dump` hangs on screens with an endless animation. To check that an idle screen is not redrawing, run `adb shell dumpsys gfxinfo de.mitda.app reset`, wait, then read "Total frames rendered" from `dumpsys gfxinfo de.mitda.app`.
