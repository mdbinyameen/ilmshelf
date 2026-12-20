# Nibras wrist counter

These standalone test apps store the last count, calibration and prayer type locally. They do not send readings to the phone or automatically identify prayer type. The large counter runs as an app. There is no background watch-face complication.

## Apple Watch

Open NibrasWatch.xcodeproj in Xcode. Choose the NibrasWatch target, select your Apple development team in Signing & Capabilities and choose your paired watch as the run destination. Use a unique bundle identifier if required. Run the project. The Simulator ZIP is for testing layout and manual controls only. Sources are included in the generated project. If you change project.yml, regenerate with xcodegen generate in this directory.

## Wear OS

Build with ./gradlew :wear:assembleDebug from android using Java 21. Install Nibras-WearOS.apk on a paired watch using Android Studio or adb install -r Nibras-WearOS.apk with the watch selected. Leave the app visible while counting. It stops when paused.

## Practice

1. Wear the watch snugly. Tap Calibrate and get into sujood. Hold the normal hand position until the vibration at eight seconds. Repeat if the app reports an unstable pose. Recalibrate after switching wrists.
2. Stand, select Fard, Sunnah, Nafl or Witr, reset any previous count and tap Start.
3. A stable wrist angle near the recorded pose for 0.8 seconds registers one prostration. Move away from that angle for at least 0.45 seconds between poses. Two entries within 30 seconds count as one estimated rakat.
4. Stop, review the estimate and use + or − to correct it. Reset before the next set. The watch cannot distinguish identical angles in other actions, including resting hands during sitting. A gap in readings can drop a partial pair. Use the estimate only as a practice aid.

## Synthetic motion tests

From the repository root, run the following with a Mac and Java 21.

```sh
mkdir -p builds/watch
swiftc watch/Sources/Pair.swift watch/tests/main.swift -o builds/watch/replay
builds/watch/replay
javac -d builds/watch android/wear/src/main/java/app/nur/watch/Pair.java watch/tests/Replay.java
java -ea -cp builds/watch app.nur.watch.Replay
```
