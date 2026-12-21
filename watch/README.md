# Nibras Islamic Learning · Watch guide

Both watches process motion on the wrist. Wear OS sends estimates to the paired Android phone and receives prayer times and readings. The Apple Watch counter runs independently.

## Apple Watch

Open NibrasWatch.xcodeproj in Xcode. Choose the NibrasWatch target, select your Apple development team in Signing & Capabilities and choose your paired watch as the run destination. Use a unique bundle identifier if required. Run the project. The Simulator ZIP is for testing layout and manual controls only. Sources are included in the generated project. If you change project.yml, regenerate with xcodegen generate in this directory.

## Galaxy Watch 7 and Wear OS

The Wear OS build requires API 30 or newer and Physical activity permission. Build the Android phone and watch APKs with Java 21 using `./gradlew :app:assembleDebug :wear:assembleDebug` in android. Use the same signing key for both builds. Install the phone APK on the phone and the Wear OS APK on the watch. The new paired watch package is app.nur.daily, so the old app.nur.watch can coexist. Open the open book icon. Recalibrate on the wrist you use for prayer.

1. Tap **Calibrate**. Stand with your hands in prayer position for five seconds. At one vibration bow and hold until the next vibration six seconds later. Move into sujood and hold until the final signal nine seconds later. Two pulses mean success. Three mean retry. The watch rejects unstable or indistinguishable wrist angles. If calibration fails, adjust the fit and check the status. Do not change your prayer posture to suit the detector.
2. For manual sessions select a prayer type, reset, and tap Start session. The foreground service keeps counting when the display dims. Use Stop on the watch or in the session notification. Review the rakat estimate and the bow and sujood icon counts in the session summary. The +/- buttons adjust only rakats.
3. On the phone set location in Prayer → Times. In Menu → Watch, pick a delay and tap Send times to watch. Confirm the next scheduled time on the watch. Repeat after travel or changes and before the 30-day schedule runs out. The phone sends instants and prayer names to paired watches. It does not send coordinates or profile details.
4. On the watch tap Enable auto. Allow notifications and exact alarms if prompted, returning to Enable auto until the button reads Disable auto. Use Test in 1 min to start a three-minute trial. Avoid trying this close to a scheduled prayer. A double buzz signals a possible opening wrist raise. The first bow can also start counting. The watch listens for 45 minutes and allows up to 20 minutes of counting from the first bow. Use Stop in the notification to end early. Auto counts are independent of the manual dial. The last auto estimate is replaced by the next session. A scheduled session skips an active manual counter.
5. To stop scheduling, tap Disable auto on the watch, or clear the schedule on the phone and confirm sync. On Today, tap the watch button beside Share for an ayah, hadith summary or dua. Open **Readings** at the top of the watch app for separate daily ayah and hadith sections. The latest shared card replaces the previous one. Opening Nibras on the phone also syncs 30 days of daily ayahs, hadith summaries and facts. Google Play services may queue updates while disconnected.

Add **Nibras prayer** from the Wear OS tile picker, or edit a compatible watch face and select **Nibras rakats** for a short-text complication slot. Both open the counter. The tile includes bow, sujood and rakat totals. Wear OS controls tile refresh timing. An active session uses a Wear OS ongoing activity to stay visible in ambient mode and provide a shortcut from the watch face.

When Auto is enabled, a scheduled 20-minute window listens for the first calibrated bow. A short vibration confirms the first calibrated bow. The first bow starts live updates to **Prayers → Count** and the Android widget. Each recognised sujood increments its own counter. A third separate sujood before a new standing and bow sequence triggers two vibration pulses, adds to the sujood total and leaves the rakat count unchanged. Vibration depends on watch settings. An empty window produces no report. Outside the window use Start session. The watch must be calibrated and have notifications and exact alarms enabled.

With both Android builds installed, finished sessions sync to **Menu → Watch** on the phone. The watch queues its most recent 60 session estimates and sends durations and counts without motion samples. The phone caches up to 200 reports. These reports are separate from confirmed prayers.

The tile ring advances through the current rakat. Phone reports include position estimates and sensor coverage. Stop at the end of prayer to avoid including idle time. Timings start at manual start, a detected opening gesture or the first detected bow.

The detector combines barometric height changes when available with gravity or filtered accelerometer readings for wrist angle. It uses gyroscope and linear acceleration readings to identify rapid motion. When available, relative wrist orientation helps distinguish sitting from a held sujood. The movement order follows the [Salam Center prayer guide](https://salamcenter.org/wp-content/uploads/2020/09/Prayer-Guide.pdf). Similar wrist poses can cause missed or false counts. Verify manually. The counter starts at the scheduled time even when you are not praying, while enabled. Motion samples are processed locally and discarded.

### Detect outside prayer times

After calibration, tap **Detect for 12 hours** once. Stand with your hands in the calibrated prayer position and bow. One pulse indicates the first bow. Two minutes without a recognised movement resets the detector for the next prayer. A bow alone produces no saved report. Use **Stop detection** to end early. This mode keeps motion sensing active and uses extra battery. Similar wrist movements can trigger a false start.

## Apple Watch practice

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
javac -d builds/watch android/wear/src/main/java/app/nur/watch/{Pair,Calibration}.java watch/tests/Replay.java
java -ea -cp builds/watch app.nur.watch.Replay
```
