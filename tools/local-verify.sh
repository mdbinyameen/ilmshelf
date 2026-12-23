#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

SDK="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
export ANDROID_HOME="$SDK"
export ANDROID_SDK_ROOT="$SDK"
export JAVA_HOME="$ROOT/.tools/amazon-corretto-21.jdk/Contents/Home"
export PATH="$JAVA_HOME/bin:$SDK/platform-tools:$SDK/emulator:$SDK/cmdline-tools/latest/bin:$PATH"

test -x "$JAVA_HOME/bin/java" || { echo "Java 21 not found: $JAVA_HOME" >&2; exit 1; }
test -x "$SDK/platform-tools/adb" || { echo "Android SDK not found: $SDK" >&2; exit 1; }

printf 'sdk.dir=%s\n' "$SDK" > android/local.properties

XR_FILE="android/app/src/main/java/app/nur/daily/XRSpatialHost.kt"
if grep -q 'getSystemService(PACKAGE_SERVICE)' "$XR_FILE"; then
  echo "Fix XRSpatialHost.kt first: use Context.PACKAGE_SERVICE." >&2
  exit 1
fi

echo "== Web dependencies and tests =="
npm ci
npm test
npm run build
npx cap sync android

echo "== Android debug build =="
(
  cd android
  ./gradlew clean :app:assembleDebug :wear:assembleDebug
)

echo "== Install on connected devices =="
ADB="$SDK/platform-tools/adb"
while read -r serial; do
  case "$serial" in
    emulator-5556)
      APK="android/wear/build/outputs/apk/debug/wear-debug.apk"
      ;;
    *)
      APK="android/app/build/outputs/apk/debug/app-debug.apk"
      ;;
  esac
  if [ -f "$APK" ]; then
    echo "Installing $APK on $serial"
    "$ADB" -s "$serial" install -r "$APK"
  else
    echo "APK not found for $serial: $APK" >&2
  fi
done < <("$ADB" devices | awk 'NR > 1 && $2 == "device" { print $1 }')

echo "== Repository checks =="
git diff --check
echo "Verification complete. Review git status before committing."
git status --short
