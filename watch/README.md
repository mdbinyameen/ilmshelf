# Nibras Islamic Learning · Watch guide

Both watches process motion on the wrist. Wear OS sends estimates to the paired Android phone and receives prayer times and readings. The Apple Watch counter runs independently.

## Apple Watch

Open NibrasWatch.xcodeproj in Xcode. Choose the NibrasWatch target, select your Apple development team in Signing & Capabilities and choose your paired watch as the run destination. Use a unique bundle identifier if required. Run the project. The Simulator ZIP is for testing layout and manual controls only. Sources are included in the generated project. If you change project.yml, regenerate with xcodegen generate in this directory.

## Galaxy Watch 7 and Wear OS

The Wear OS build requires API 30 or newer and Physical activity permission. Build the Android phone and watch APKs with Java 21 using `./gradlew :app:assembleDebug :wear:assembleDebug` in android. Use the same signing key for both builds. Install the phone APK on the phone and the Wear OS APK on the watch. The new paired watch package is app.nur.daily, so the old app.nur.watch can coexist. Open the open book icon. Recalibrate on the wrist you use for prayer.

1. Tap **Calibrate** or **Recalibrate**. At each vibration, move to the next prompted position. The watch records Qiyam (5 s), Ruku (6 s), Iʿtidal with arms down (5 s), Sujood (9 s), and Jalsah (6 s). Two pulses mean ready. If the watch cannot distinguish the poses or a hold was unsteady, the display asks you to retry. Older three-position calibrations must be updated before starting a session. Keep your usual prayer posture.
2. For manual sessions select a prayer type, reset, and tap Start session. The foreground service keeps counting when the display dims. Use Stop on the watch or in the session notification. Review the rakat estimate and the bow and sujood icon counts in the session summary. The +/- buttons adjust only rakats.
3. On the phone set location in Prayer → Times. In Menu → Watch, pick a delay and tap Send times to watch. Confirm the next scheduled time on the watch. Repeat after travel or changes and before the 30-day schedule runs out. The phone sends instants and prayer names to paired watches. It does not send coordinates or profile details.
4. On the watch tap Enable auto. Allow notifications and exact alarms if prompted, returning to Enable auto until the button reads Disable auto. Use Test in 1 min to start a three-minute trial. Avoid trying this close to a scheduled prayer. A double buzz signals a possible opening wrist raise. The first bow can also start counting. The watch listens for 45 minutes and allows up to 20 minutes of counting from the first bow. Use Stop in the notification to end early. Auto counts are independent of the manual dial. The last auto estimate is replaced by the next session. A scheduled session skips an active manual counter.
5. To stop scheduling, tap Disable auto on the watch, or clear the schedule on the phone and confirm sync. On Today, tap the watch button beside Share for an ayah, hadith summary or dua. Open **Readings** at the top of the watch app for separate daily ayah and hadith sections. The latest shared card replaces the previous one. Opening Nibras on the phone also syncs 30 days of daily ayahs, hadith summaries and facts. Google Play services may queue updates while disconnected.

Add **Nibras prayer** from the Wear OS tile picker, or edit a compatible watch face and select **Nibras rakats** for a short-text complication slot. Both open the counter. The tile includes bow, sujood and rakat totals. Wear OS controls tile refresh timing. An active session uses a Wear OS ongoing activity to stay visible in ambient mode and provide a shortcut from the watch face.

Two more tiles are available in the Wear OS tile picker. **Nibras · Ayah & Hadith** previews the day's synced readings and opens the full text. **Nibras · Tasbeeh** shows progress in the selected round (33 by default, or 34 or 100). Changing round size preserves the total. The tile shows current progress and completed rounds. Open it for +1, −1, Pause auto, and Reset. The watch gives one haptic at the end of each round.

### Automatic Tasbeeh

1. Wear the watch on the wrist of the hand you count with. Open **Tasbeeh → Calibrate taps**. Rest your wrist, then make ten normal thumb-to-finger taps when prompted. Leave about half a second between practice taps. Calibration does not change your saved Tasbeeh total.
2. Tap **Listen for double pinch** and allow notifications if prompted. Keep Tasbeeh visible and pinch your thumb to your index finger twice. The start gesture is excluded. **Start auto now** bypasses the gesture if it fails. Automatic counting can continue once the screen dims and pauses with two vibrations and displays **Auto paused** after two minutes without a recognized tap. **Pause auto** stops it sooner.
Starting Tasbeeh ends a listening prayer session. After a detected Takbir or Ruku the watch asks before saving and ending the prayer. A scheduled prayer during auto counting offers **Keep Tasbeeh** and **Switch to prayer**. Reset takes effect only after confirmation.

3. The existing calibration learns from linear acceleration and gyroscope at a requested 50 Hz. The detector checks each pulse against your calibration and rejects large motion. Automatic accuracy on Galaxy Watch 7 requires a physical validation trace.

#### Record Tasbeeh motion

In a debug build, open **Tasbeeh → Record motion** and select a recording type. Record three 15-contact diagnostic samples in separate **slow**, **normal**, and **fast** recordings. Press **Mark each count** with the opposite hand at each thumb contact, without moving the watch wrist to meet the screen. Record a **pinches** trace with a single pinch and separate double pinches, marking each contact. Record **walking**, **typing**, and **drinking** with no markers. Tap **Stop & save** after each recording. Each type has its own CSV. The sensor trace is kept on the watch and requests 100 Hz raw accelerometer, gyroscope and optional linear acceleration.

```sh
adb -s WATCH_SERIAL exec-out run-as app.nur.daily cat files/tasbeeh-normal.csv > tasbeeh-normal.csv
javac -d builds/watch android/wear/src/main/java/app/nur/watch/TasbeehMotion.java watch/tests/TasbeehTraceReplay.java
java -cp builds/watch app.nur.watch.TasbeehTraceReplay tasbeeh-normal.csv
```

Use the other recording names in place of `normal` to export the other files. If calibration could not complete, record anyway. Replay can use an explicit threshold and maximum after the file name for offline evaluation. Mark timestamps are approximate and a screen press can create its own motion.

From the repository root, run the synthetic gesture replay with Java 21:

```sh
mkdir -p builds/watch
javac -d builds/watch android/wear/src/main/java/app/nur/watch/TasbeehMotion.java watch/tests/TasbeehReplay.java
java -ea -cp builds/watch app.nur.watch.TasbeehReplay
```

When Auto is enabled, a scheduled 20-minute window listens for the first calibrated bow. A short vibration confirms the first calibrated bow. The first bow starts live updates to **Prayers → Count** and the Android widget. Each recognised sujood increments its own counter. A third separate sujood before a new standing and bow sequence triggers two vibration pulses, adds to the sujood total and leaves the rakat count unchanged. Vibration depends on watch settings. An empty window produces no report. Outside the window use Start session. The watch must be calibrated and have notifications and exact alarms enabled.

With both Android builds installed, finished sessions sync to **Menu → Watch** on the phone. The watch queues its most recent 60 session estimates and sends durations and counts without motion samples. The phone caches up to 200 reports. These reports are separate from confirmed prayers.

The tile ring advances through the current rakat. Phone reports include position estimates and sensor coverage. Stop at the end of prayer to avoid including idle time. Timings start at manual start, a detected opening gesture or the first detected bow.

The detector combines each user’s calibrated relative wrist heights, when available, with gravity or filtered accelerometer readings for wrist angle. It uses gyroscope and linear acceleration readings to identify rapid motion. When available, relative wrist orientation helps distinguish sitting from a held sujood. The movement order follows the [Salam Center prayer guide](https://salamcenter.org/wp-content/uploads/2020/09/Prayer-Guide.pdf). Similar wrist poses can cause missed or false counts. If a confirmed stand and Ruku follow an incomplete sequence, the watch flags that rakat as uncertain and starts the next one. The counter only credits Sujood it recognizes. Verify uncertain counts manually. The counter starts at the scheduled time even when you are not praying, while enabled. Motion samples are processed locally and are only saved in opt-in debug traces.

### Detect outside prayer times

After calibration, tap **Detect for 12 hours** once. Stand with your hands in the calibrated prayer position and bow. One pulse indicates the first bow. Two minutes without a recognised movement resets the detector for the next prayer. A bow alone produces no saved report. Use **Stop detection** to end early. This mode keeps motion sensing active and uses extra battery. Similar wrist movements can trigger a false start.

### Record four rakats for motion debugging

In a Wear OS debug build, tap **Record trace** after calibration. If upgrading the existing three-position calibration fails, you can export a diagnostic trace using the saved legacy poses. Start recording before the opening Takbir. Record four rakats at your normal pace through the final Tashahhud and Tasleem. Include the seated pause after the second rakat. Stop and export that recording before doing a second one at your usual faster pace. If the counter stalls, continue your normal prayer sequence and note the posture it missed. The watch keeps the latest completed trace in private storage. Trace sessions are for practice and do not add to prayer reports or manual totals.

The CSV includes the calibrated poses and heights, monotonic sensor timestamps, gravity, quaternions, barometer-derived altitude and drop when available, movement, phase before and after each sample, the matched pose, and counter decisions. Recording is off by default. The replay reads both current traces and legacy three-position traces.

Connect [ADB over Wi-Fi](https://developer.android.com/training/wearables/get-started/debug-wifi). From the Mac, export the watch file:

```sh
adb -s WATCH_SERIAL exec-out run-as app.nur.daily cat files/prayer-trace.csv > prayer-trace.csv
```

Use the watch serial shown in `adb devices`. From the repository root, replay the capture and print the counter's phase changes:

```sh
javac -d builds/watch android/wear/src/main/java/app/nur/watch/{Pair,MotionTrace}.java watch/tests/TraceReplay.java
java -cp builds/watch app.nur.watch.TraceReplay prayer-trace.csv
```

In a manually started Wear OS session, a missed opening Qiyam can be recovered from a sustained Ruku followed by a distinct Sujood. If the wrist angles differ from calibration, the counter can use two successive height drops and changes in tilt to estimate the poses for this session. Check the result against your actual count.

## Apple Watch practice

1. Calibrate again after updating. Hold Ruku for eight seconds, then move to Sujood on the first vibration and hold until the next vibration.
2. Start before Ruku. The counter looks for Ruku and two separate Sujood even if the opening Qiyam was missed. Review the estimate with + and −.
3. Open **Tasbeeh** for manual counting or calibrate ten finger taps. Choose **Start auto now** or **Listen for double pinch**. Automatic counting pauses after two minutes of inactivity. Leaving the Tasbeeh screen ends motion tracking.
4. Select 33, 34 or 100 per round. Your total persists across size changes. Confirm Reset to clear it.

## Synthetic motion tests

From the repository root, run the following with a Mac and Java 21.

```sh
mkdir -p builds/watch
swiftc watch/Sources/Pair.swift watch/tests/main.swift -o builds/watch/replay
builds/watch/replay
javac -d builds/watch android/wear/src/main/java/app/nur/watch/{Pair,Calibration}.java watch/tests/Replay.java
java -ea -cp builds/watch app.nur.watch.Replay
```
