# Wear OS

Native Java lives under android/wear/src/main/java/app/nur/watch/. Apple Watch uses separate Swift in watch/Sources/. Android phone and watch share app.nur.daily for Data Layer pairing. Install the correct APK on each device. A WebView prompt on the watch can indicate a phone APK installation.

Trace Counter and Calibration → Plan and Sync → Session → MotionInput and Pair → PrayerTile, RakatComplication and Reports. Phone counterparts include watch-sync.js, Prayer.jsx, WatchReports.jsx and android/app/src/main/java/app/nur/daily/PrayerBridge.java.

The current watch module requires API 30+. Physical activity permission enables the health foreground service. Auto also uses notifications, exact alarms and a phone schedule. Keep the 45-minute window consistent on both devices. Health Services passive means awake outside exercise. Live sensors estimate stillness and gestures. A scheduled window arms sensing before Takbir. The 12-hour mode is separate.

Check two bows and four sujood, a short or missed second bow, a true extra sujood, and similar wrist angles when sitting. Pressure is supplemental. Timings estimate observed positions and may omit movement or idle time. Find reports in Menu → Watch.

Run the Java replay commands in watch/README.md with assertions enabled. Run node wear-smoke.mjs against a fresh web build for mocked phone sync. Distinguish replay results from physical tests.
