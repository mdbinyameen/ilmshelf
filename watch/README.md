# IlmShelf · Watch guide

Both watches process wrist motion locally. Paired phones send prayer times and readings, and receive prayer session reports.

## Apple Watch

The iPhone app embeds the Apple Watch companion. Once the release is installed, open **Watch → My Watch → Available Apps** on the iPhone to install IlmShelf. In IlmShelf on the iPhone, go to **Menu → Watch setup** to send your current prayer schedule. Daily readings sync when you open IlmShelf. On the watch, tap **IlmShelf** for Prayer, Tasbeeh, Daily Ayah and Today’s Fact. The IlmShelf Smart Stack widget also links to these screens.

Open **Prayer → Settings** to calibrate the five poses, choose the prayer type or enable alerts for synced prayer times. Apple Watch reminders can prompt you at the synced time. Select **Start prayer** to begin motion counting. Open **Prayer → History** for saved sessions and estimated time by position.

For simulator builds, use the **App** scheme in `ios/App/App.xcodeproj` for iPhone and the watchOS scheme in `watch/NibrasWatch.xcodeproj`. The simulator lets you verify navigation and packaging. Test pairing, transfers and wrist detection on physical devices. Use a signed device archive from the **App** scheme for App Store Connect.

## Galaxy Watch 7 and Wear OS

The Wear OS build requires API 30 or newer and Physical activity permission. Build the Android phone and watch APKs with Java 21 using `./gradlew :app:assembleDebug :wear:assembleDebug` in android. Use the same signing key for both builds. Install the phone APK on the phone and the Wear OS APK on the watch. The new paired watch package is app.nur.daily, so the old app.nur.watch can coexist. Open the open book icon. Recalibrate on the wrist you use for prayer.

1. Tap **Calibrate** or **Recalibrate**. At each vibration, move to the next prompted position. The watch records Qiyam (5 s), Ruku (6 s), Iʿtidal with arms down (5 s), Sujood (9 s), and Jalsah (6 s). Two pulses mean ready. If the watch cannot distinguish the poses or a hold was unsteady, the display asks you to retry. Older three-position calibrations must be updated before starting a session. Keep your usual prayer posture.
2. For manual sessions select a prayer type and tap **Start prayer**. The watch shows the current prayer first when times are synced. Pick a rakat target or an open count. Named Fard prayers list the usual target first. The ring fills with detected rakats when there is a target and shows the current rakat’s stages during an open count. The foreground service keeps counting when the display dims. Use Stop on the watch or in the session notification. The +/- buttons adjust only the manual rakat total.
3. On the phone set location in Prayer → Times. In Menu → Watch, pick a delay and tap Send times to watch. Confirm the next scheduled time on the watch. Repeat after travel or changes and before the 30-day schedule runs out. The phone sends prayer names and UTC start, end and alert times to paired watches. The watch shows Asr until Maghrib and ends Fajr at sunrise. Coordinates and profile details stay on the phone.
4. On the watch open **Prayer → Settings → Enable auto**. Allow notifications and exact alarms if prompted, returning to Enable auto until the button reads Disable auto. Use Test in 1 min to start a three-minute trial. Avoid trying this close to a scheduled prayer. A double buzz signals a possible opening wrist raise. The first bow can also start counting. The watch listens until that prayer time ends, for up to four hours, or 45 minutes when the battery is under 25%. It saves each prayer, keeps listening for Sunnah prayers and stops 25 minutes after a full Fard count. Use Stop in the notification to end early. Auto counts are independent of the manual dial. The last auto estimate is replaced by the next session. A scheduled session skips an active manual counter.
5. To stop scheduling, tap Disable auto on the watch, or clear the schedule on the phone and confirm sync. On Today, tap the watch button beside Share for an ayah, hadith summary or dua. Open **Ayah → All readings** from the IlmShelf tile for separate daily ayah and hadith sections. The latest shared card replaces the previous one. Opening IlmShelf on the phone also syncs 30 days of daily ayahs, hadith summaries and facts. Google Play services may queue updates while disconnected.

Add **IlmShelf** from the Wear OS tile picker. Its four buttons open the prayer counter, Tasbeeh, daily ayah or today’s fact. The Prayer screen shows five rings for today’s prayer reports saved on the watch. The tile shows the active rakat count or the next synced prayer time alongside Tasbeeh progress. After updating from an older version, add the **IlmShelf** tile if you previously pinned one of the individual tiles.

The IlmShelf icon in the watch’s app list opens Prayer, Tasbeeh, Daily Ayah and Today’s Fact. On the Android phone, **Menu → Watch setup → Open Google Play** opens Google Play. Select the watch in Google Play’s device picker once the Wear OS build is available on your track.

Open **Prayer → History** for sessions recorded on the watch. Tap a session for its total time and the estimated time in each position. The watch imports the recent reports already saved locally, then retains new reports in its local history. Older reports previously synced to the phone are still available under **Menu → Watch setup**.

Select **IlmShelf rakats** on a compatible watch face for a short-text complication that opens the counter. An active prayer session uses a Wear OS ongoing activity to stay visible in ambient mode and provide a shortcut from the watch face. Tasbeeh offers rounds of 33, 34 or 100 and preserves the total when you change the round size. The watch gives one haptic at the end of each round.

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

When Auto is enabled, the watch listens through the prayer time for the first calibrated bow. A short vibration confirms the first calibrated bow. The first bow starts live updates to **Prayers → Count** and the Android widget. Each recognised sujood increments its own counter. A third separate sujood before a new standing and bow sequence triggers two vibration pulses, adds to the sujood total and leaves the rakat count unchanged. Vibration depends on watch settings. An empty window produces no report. Outside the window use Start session. The watch must be calibrated and have notifications and exact alarms enabled.

With both Android builds installed, finished sessions sync to **Menu → Watch setup** on the phone. The watch queues its most recent 60 session estimates and sends durations and counts without motion samples. The phone caches up to 200 reports. These reports are separate from confirmed prayers.

The counter shows position totals during the current prayer. Phone reports include position estimates and sensor coverage. Stop at the end of prayer to avoid including idle time. Timings start at manual start, a detected opening gesture or the first detected bow.

The detector combines each user’s calibrated relative wrist heights, when available, with gravity or filtered accelerometer readings for wrist angle. It uses gyroscope and linear acceleration readings to identify rapid motion. When available, relative wrist orientation helps distinguish sitting from a held sujood. The movement order follows the [Salam Center prayer guide](https://salamcenter.org/wp-content/uploads/2020/09/Prayer-Guide.pdf). Similar wrist poses can cause missed or false counts. If a position is missed but the order of prayer shows the rakat was finished, the watch counts it and marks it uncertain. The counter only credits Sujood it recognizes. Verify uncertain counts manually. The counter starts at the scheduled time even when you are not praying, while enabled. Motion samples are processed locally and are only saved in opt-in debug traces.

### Detect outside prayer times

After calibration, tap **Detect for 12 hours** once. Stand with your hands in the calibrated prayer position and bow. One pulse indicates the first bow. Two minutes without a recognised movement resets the detector for the next prayer. A bow alone produces no saved report. Use **Stop detection** to end early. This mode keeps motion sensing active and uses extra battery. Similar wrist movements can trigger a false start.

### Record four rakats for motion debugging

In a Wear OS debug build, tap **Record trace** after calibration. If upgrading the existing three-position calibration fails, you can export a diagnostic trace using the saved legacy poses. Start recording before the opening Takbir. Record four rakats at your normal pace through the final Tashahhud and Tasleem. Include the seated pause after the second rakat. Stop and export that recording before doing a second one at your usual faster pace. If the counter stalls, continue your normal prayer sequence and note the posture it missed. The watch keeps only the latest completed trace in private storage. For separate prayers, export and rename each CSV before saving the next recording. Trace sessions are for practice and do not add to prayer reports or manual totals.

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
javac -cp builds/watch -d builds/watch watch/tests/PrayerStress.java
java -ea -cp builds/watch app.nur.watch.PrayerStress 0.95
```
