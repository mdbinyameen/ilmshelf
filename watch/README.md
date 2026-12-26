# Watch guide

The watch apps count rakats and Tasbeeh from wrist movement and show daily readings. Movement is processed on the watch. The paired phone sends prayer times and readings, and the watch sends back finished prayer reports.

The rakat counter is a beta. It can miss a rakat or count one too many, so do not rely on it for your prayer. All counts are estimates. Correct them when they are wrong.

## Wear OS

You need Wear OS 3 or later. The app was designed with the Galaxy Watch 7 in mind.

### Set up

1. Install `IlmShelf-Android.apk` on the phone and `IlmShelf-WearOS.apk` on the watch, from the same release.
2. On the watch, open **IlmShelf** and tap **Set up**. Allow physical activity.
3. Tap **Calibrate** and read the note about the beta. Wear the watch on the wrist you use for prayer. At each vibration, move to the position shown: Qiyam, Ruku, Iʿtidal, Sujood, then sitting. Two pulses mean it is ready. If it asks you to retry, hold each position still.

Calibrate again after changing wrist or updating from a version before 1.2.6.

### Count a prayer

1. Tap **Start** and choose the prayer. The usual rakat number is suggested, or choose **Open count**.
2. Start standing in Qiyam and pray normally. Counting continues when the screen dims.
3. Tap **Stop** at the end. Check any rakat marked uncertain.

If the watch misses a position but the order of prayer shows the rakat was completed, it counts the rakat and marks it uncertain. A third sujood in one rakat gives two vibrations and does not add a rakat.

**Settings → Missed position alert** is off at first. When it is on, three long pulses mean that a ruku or sujood was not seen. In simulated prayers it caught about 9 of 10, with a false alarm in about 2 of 100 complete prayers. When sitting feels almost like sujood on the wrist, false alarms rise to about 20 of 100. Trust what you remember.

### Start automatically

1. On the phone, set your location in **Prayers → Times**.
2. Open **Watch** from the menu, or from the left side on an unfolded phone. It shows a picture and the name of your watch when it is connected. Choose a delay and tap **Send times to watch**. This sends 30 days. Send again after travelling or changing prayer settings.
3. On the watch, open the prayer counter, then **Settings → Enable auto**. Allow notifications and alarms.
4. Check that the next prayer and time are correct. If something is missing, the watch shows what it is under **Auto count**.
5. Tap **Test in 1 min** for a three-minute trial.

**Start prayer** begins at once. It takes the prayer from the time of day, and the type from Settings.

With **Auto** on, raise your hands to your ears for takbir, then fold them. Two pulses confirm that counting has started. Opening the prayer counter also makes the watch listen for 20 minutes, for a prayer later than its usual listening time.

The watch listens until the prayer time ends, for up to 4 hours. With a low battery (under 25%) it listens for 45 minutes. It stops 25 minutes after a complete Fard. If the next prayer begins while it is still listening, it saves the last prayer and continues with the new one. Longer listening uses more battery.

**Detect for 12 hours** listens outside prayer times. It uses the most battery and may mistake other movements for prayer.

### Tasbeeh

Tap the screen to count, and choose the round size. The watch vibrates at the end of each round.

To count finger taps, open **Calibrate taps** and make ten normal thumb-to-finger taps. After that, opening Tasbeeh makes the watch listen for two minutes: pinch twice and it starts counting. **Start auto now** starts without the pinch. Counting pauses after two minutes without a tap. If you calibrated before 1.2.9, calibrate again once.

### Tile, watch face and history

- Add the **IlmShelf** tile to open the counter, Tasbeeh, ayah and fact.
- Add the **Prayer** tile for a 24-hour ring with the prayer times, sunrise, moonrise and moonset. Day is above the horizon and night below.
- Add **IlmShelf rakats** to a watch face that supports complications.
- **Prayer history** shows each session, how many times you were in each position and the estimated time. Tapping the result after a prayer opens the same page. The phone shows synced reports in **Menu → Watch**.

## Apple Watch

The Apple Watch app is included in the iPhone app. GitHub has simulator builds only. A real watch needs a build signed with an Apple developer team.

1. On the iPhone, open **Menu → Watch** and send the prayer times.
2. On the watch, open **Prayer → Settings** and calibrate. Hold each position until the vibration.
3. Tap **Start prayer**.

Prayer reminders are available, but counting does not start by itself. Automatic Tasbeeh works only while its screen is open. Like Wear OS, it no longer stays on a position it did not recognise: standing up ends the rakat and marks it uncertain.

The app opens on the current or next prayer, like Wear OS. Turn the crown for Tasbeeh, readings, history and the counter. Rings follow the rounded rectangle of the screen.

## When a count is wrong

The watch keeps the wrist movements of the last counted prayer and copies them to your phone. Open **Menu → Profiles → Report a problem** on the phone, write the true count, and share the report. Nothing is sent by itself. A developer can replay `last-prayer.csv.gz` with `TraceReplay`.

## Record a movement trace

Real recordings are needed to improve counting. Recording works in the test APK, is off by default and stays on the watch until you export it. It does not add to your prayer reports.

**Prayer:** after calibrating, tap **Record trace** in the counter. Pray four rakats, then tap **Stop & save trace**. A recording lasts at most 10 minutes, and a new one replaces the last. Note the true count.

**Tasbeeh:** open **Tasbeeh → Record motion** and choose a type. Tap **Mark each count** with the other hand at every count, then **Stop & save**.

Connect with [ADB over Wi-Fi](https://developer.android.com/training/wearables/get-started/debug-wifi) and export from the repository root:

```sh
adb -s WATCH_SERIAL exec-out run-as app.nur.daily cat files/prayer-trace.csv > prayer-trace.csv
adb -s WATCH_SERIAL exec-out run-as app.nur.daily cat files/tasbeeh-normal.csv > tasbeeh-normal.csv
```

Traces are movement data about a person. Do not commit them or attach them to public issues.

Replay them with Java 21:

```sh
mkdir -p builds/watch
javac -d builds/watch android/wear/src/main/java/app/nur/watch/{Pair,MotionTrace,TasbeehMotion}.java watch/tests/{TraceReplay,TasbeehTraceReplay}.java
java -cp builds/watch app.nur.watch.TraceReplay prayer-trace.csv
java -cp builds/watch app.nur.watch.TasbeehTraceReplay tasbeeh-normal.csv
```

## Test the counter

Run these from the repository root after changing any counting code:

```sh
mkdir -p builds/watch
javac -d builds/watch android/wear/src/main/java/app/nur/watch/{Pair,Calibration,TasbeehMotion}.java watch/tests/{Replay,PrayerStress,TasbeehReplay}.java
java -ea -cp builds/watch app.nur.watch.Replay
java -ea -cp builds/watch app.nur.watch.PrayerStress 0.95
java -ea -cp builds/watch app.nur.watch.TasbeehReplay
swiftc watch/Sources/{Pair,WatchPrayerSequence}.swift watch/tests/main.swift -o builds/watch/replay && builds/watch/replay
```

`PrayerStress` fails if fewer than 95% of its simulated prayers are counted exactly. These tests use made-up movement, so confirm changes with real recordings.
