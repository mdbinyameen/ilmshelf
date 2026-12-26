# Watch

Setup and test commands are in `watch/README.md`. Wear OS code is in `android/wear/src/main/java/app/nur/watch/`. Apple Watch code is in `watch/Sources/` and is separate, so a fix in one does not reach the other.

## Wear OS flow

`Calibration` learns five positions. `Plan` stores the prayer times and sets alarms. `Session` is the foreground service that reads sensors through `MotionInput`. `Pair` turns positions into rakats. `Reports` and `Sync` send the result to the phone, where `PrayerBridge.java`, `watch-sync.js` and `WatchReports.jsx` handle it.

`Plan.autoBlocker` returns the reason automatic counting cannot run. Add new requirements there so the watch can show them.

On the phone, everything for the watch is in **Menu → Watch**. The entry shows only in the Android and iPhone apps, not in a browser.

## Rules for the counter

- `Pair` may infer a missed position from the order of prayer, but must mark that rakat uncertain.
- An extra sujood warning must be rare. A false one disturbs prayer.
- After any change to `Pair` or `Calibration`, run `Replay` and `PrayerStress 0.95`.
- Cover a missed bow, a short second bow, a missed sujood, a true extra sujood, and sitting that looks like sujood.
- Pressure readings are optional. The counter must work without them.
- Always leave a way forward. A position that is not recognised must never stop the count.
- `PrayerStress` also checks a different hand position in sujood, and takbir.
- The counter is a beta. Keep the warning that shows once before calibration, and keep Auto off by default.
- Simulated results do not prove accuracy on a wrist.

## Common problems

- Phone and watch do not pair: the APKs have different signing keys.
- The watch shows a phone screen: the phone APK was installed on it.
- Automatic counting is off: check the text under **Auto count** on the watch.
- `wear-smoke.mjs` tests only the phone side, with a simulated watch.
- `Pair.stayedUp()` blocks sujood while the barometer shows that the wrist did not go down. Without a barometer, tilt is all there is, and a standing hand can still look like sujood. `PrayerStress.standingLikeSujood` measures both.
- `Pair.now()` is the position on screen and `Pair.next()` the one expected after it. Do not show only the next one: people read it as where they are.
