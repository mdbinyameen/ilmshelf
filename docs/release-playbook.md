# IlmShelf Release Playbook

This guide covers the complete flow from a review branch through local verification, pull request checks, merge, GitHub Release, and Google Play internal testing.

## Recovering a draft release

If a release built its assets and created a GitHub draft but stopped before Play upload or publication, resume it instead of bumping the version again:

```bash
./tools/release.sh --resume 1.2.5 --version-code 53 --play-upload --play-track internal
```

The command downloads the existing draft AAB, checks that the draft is still unpublished, uploads the specified version code to the internal track, and then publishes the GitHub release. It does not rebuild or change `main`.

## 1. Start from the latest main

```bash
cd /Users/binny/Documents/Codex/2026-12-22/i-m/work/ilmshelf

git switch main
git pull --ff-only origin main
git switch -c codex/xr-build-fix
```

Use a new branch for each change. Never commit directly to `main`.

## 2. Configure Java and Android SDK

The repository includes Corretto 21:

```bash
SDK="$HOME/Library/Android/sdk"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export JAVA_HOME="$PWD/.tools/amazon-corretto-21.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$SDK/platform-tools:$SDK/emulator:$SDK/cmdline-tools/latest/bin:$PATH"

printf 'sdk.dir=%s\n' "$SDK" > android/local.properties
java -version
adb devices
```

`android/local.properties` is local machine configuration. Do not commit it.

## 3. Start test devices

Phone, Wear OS, XR glasses, and Display Glasses are Android Emulator devices. Start the required AVDs from Android Studio Device Manager or the terminal:

```bash
emulator -avd IlmShelf_API35 -no-snapshot -netdelay none -netspeed full
emulator -avd Wear_OS_Large_Round -no-snapshot -netdelay none -netspeed full
emulator -avd XR_Glasses -no-snapshot -netdelay none -netspeed full
```

Use a separate terminal for each emulator. Confirm that devices are online:

```bash
adb reconnect offline
adb devices
```

A device is ready when its state is `device`, not `offline`.

For Apple platforms, open Xcode and use a paired iPhone + Apple Watch simulator destination:

```bash
open ios/App/App.xcodeproj
```

## 4. Fix and verify XR source

The Android XR host uses the existing Capacitor WebView inside a spatial panel. The package manager lookup must use the activity's package manager:

```kotlin
val packages = activity.packageManager
```

The source files are:

- `android/app/src/main/java/app/nur/daily/XRSpatialHost.kt`
- `android/app/src/main/java/app/nur/daily/XRBridge.java`
- `xr.js`
- `xr.css`

## 5. Run the local end-to-end verification script

The repository script performs:

1. npm dependency installation
2. JavaScript tests
3. Vite production build
4. Capacitor Android sync
5. Android phone and Wear OS debug builds
6. APK installation on online emulators
7. whitespace and git status checks

Run:

```bash
chmod +x tools/local-verify.sh
./tools/local-verify.sh
```

The script stops on the first failure. It only installs APKs after a successful Gradle build.

## 6. Manual local checks

If you need to run individual checks:

```bash
npm test
npm run build
npx cap sync android

cd android
./gradlew clean :app:assembleDebug :wear:assembleDebug
```

Install the resulting APKs:

```bash
adb -s <phone-serial> install -r android/app/build/outputs/apk/debug/app-debug.apk
adb -s <watch-serial> install -r android/wear/build/outputs/apk/debug/wear-debug.apk
```

For iPhone and Apple Watch, select the paired destination in Xcode and press Run. Do not force the iPhone SDK onto the embedded watch target.

## 7. Review files before committing

Check the working tree:

```bash
git status --short
git diff --check
git diff --stat
```

Do not stage:

- `.idea/`
- `watch/NibrasWatch.xcodeproj/xcuserdata/`
- `android/local.properties`
- signing keystores
- passwords
- Google service-account JSON files
- generated credentials

## 8. Commit and push the review branch

Stage only the intended source, documentation, and script files:

```bash
git add \
  README.md \
  main.jsx \
  xr.js \
  xr.css \
  android/app/build.gradle \
  android/app/src/main/AndroidManifest.xml \
  android/app/src/main/java/app/nur/daily/MainActivity.java \
  android/app/src/main/java/app/nur/daily/XRBridge.java \
  android/app/src/main/java/app/nur/daily/XRSpatialHost.kt \
  android/build.gradle \
  android/variables.gradle \
  tools/local-verify.sh \
  docs/release-playbook.md

git diff --cached --check
git commit -m "Add Android XR support and local release verification"
git push -u origin codex/xr-build-fix
```

## 9. Open the pull request

```bash
gh pr create \
  --repo mdbinyameen/ilmshelf \
  --base main \
  --head codex/xr-build-fix \
  --title "Add Android XR support and local release verification" \
  --body "Add Android XR phone/Wear/XR simulator verification, the local end-to-end test script, and the release playbook."
```

## 10. GitHub Actions and review

GitHub runs:

- `Main branch PR policy`
- `IlmShelf checks`
- CodeQL when enabled

Wait for the required checks to pass, review the changed files, and resolve conversations. GitHub Actions tests the PR; it does not merge automatically unless Auto-merge is explicitly enabled.

Merge the PR into `main` through GitHub.

## 11. Automated post-merge release

Merging a pull request does not publish anything.

1. In the release branch run `./tools/release.sh VERSION --bump` and commit the version files.
2. Optional: start **Release IlmShelf** on that branch with both boxes off. This builds and verifies everything without publishing.
3. Merge the pull request.
4. Start **Release IlmShelf** on `main` with **publish** on. Turn on **play_upload** to also upload to Internal testing.

Test APKs from GitHub Actions can update an installed test build only if the optional `ILMSHELF_DEBUG_KEYSTORE_B64` secret holds the same debug keystore. Otherwise publish the test APKs from the Mac that has that key with `./tools/release.sh --prepared`. The generated library is cached between runs. If only the Play upload fails, use the recovery command at the top of this guide. An app that Google has not reviewed yet receives a draft release, which you roll out in Play Console.

## 12. Verify after merge

Check:

- GitHub → Actions → `Release IlmShelf`
- GitHub → Releases
- Google Play Console → Testing → Internal testing
- Phone and Wear OS tester opt-in links

Do not report the Play upload as complete until the release workflow succeeds and the version is visible in Play Console.
