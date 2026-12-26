package app.nur.watch;

import android.app.*;
import android.content.*;
import android.hardware.*;
import android.os.*;
import java.io.IOException;
import androidx.core.app.NotificationCompat;
import androidx.wear.ongoing.OngoingActivity;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;

public class Session extends androidx.lifecycle.LifecycleService  {
    static volatile boolean running;
    private static Session active;
    static boolean detected() {
        return running && TasbeehRules.detected(active.pair.takbir, active.pair.bows);
    }
    static void endForTasbeeh() {
        if (!running) return;
        active.forceReport = detected();
        active.finish("Ended for Tasbeeh");
        active.handler.removeCallbacksAndMessages(null);
        active.stopSelf();
    }
    private boolean forceReport;
    private static volatile boolean scheduled;
    static final String TRACE_EXTRA = "motionTrace";
    static final String TRACE_STATUS = "motionTraceStatus";
    private static final long TRACE_DURATION = 10 * 60_000L;

    static boolean traceAvailable(Context context) {
        return (context.getApplicationInfo().flags &
                android.content.pm.ApplicationInfo.FLAG_DEBUGGABLE) != 0;
    }

    static boolean tracing;

    static void cancelSchedule(Context context) {
        if (running && scheduled) {
            context.stopService(new Intent(context, Session.class));
        }
    }
    static final String RAKAT_TARGET = "sessionRakatTarget";
    private String name, prayer;
    private int rakatTarget;
    private boolean opened;
    private MotionInput motion;
    private boolean manual, continuous;
    private long lastMovement;
    private static final long DETECTION_DURATION = 12 * 60 * 60_000L;
    private int baseCount, baseBows, baseSujood;
    private Pair pair;
    private MotionTrace trace, last;
    private PowerManager.WakeLock lock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long lastSample, startedAt, startElapsed;
    private long lastLive;
    private final Runnable timeout = new Runnable() {
        @Override public void run() {
            // Never cut off a prayer that began near the end of the listening window.
            // The same holds for a long prayer started by hand, such as Taraweeh.
            if ((scheduled || manual && !tracing) && pair != null && pair.bows > 0 && !idle()) {
                lock.acquire(3 * 60_000L);
                handler.postDelayed(this, 2 * 60_000L);
            } else if (!continueWithNextPrayer()) stopSelf();
        }
    };

    /** The next prayer's alarm is ignored while this service runs, so take that prayer over here. */
    private boolean continueWithNextPrayer() {
        SharedPreferences prefs = Plan.store(this);
        if (!scheduled || !prefs.getBoolean("auto", false)) return false;
        // The alarm and this timeout can fall in the same second.
        long now = System.currentTimeMillis() + 2000;
        org.json.JSONObject next = Plan.openWindow(this, now);
        if (next == null || next.optLong("at") <= prefs.getLong("lastArmedAt", 0)) return false;
        closeReport(SystemClock.elapsedRealtime(), false);
        name = next.optString("name");
        until = next.optLong("until");
        prefs.edit().putLong("lastArmedAt", next.optLong("at")).apply();
        pair = load(prefs, true);
        long duration = Math.max(1000, until - System.currentTimeMillis());
        lock.acquire(duration + 5000L);
        handler.postDelayed(timeout, duration);
        report();
        CounterSnapshot.refresh(this);
        return true;
    }
    private long until;

    /** Long recitation is normal while standing, so wait longer there. */
    private boolean idle() {
        return SystemClock.elapsedRealtime() - lastMovement > (pair.standingNow() ? 6 : 2.5) * 60_000;
    }

    private static int fard(String prayer) {
        return "Fajr".equals(prayer) ? 2 : "Maghrib".equals(prayer) ? 3 : 4;
    }

    /** Saves the finished prayer and listens for the next one, such as a Sunnah prayer. */
    private void nextPrayer() {
        int counted = pair.rakats;
        closeReport(SystemClock.elapsedRealtime(), false);
        pair = load(Plan.store(this), scheduled);
        if (scheduled && counted >= fard(name)) {
            handler.removeCallbacks(timeout);
            handler.postDelayed(timeout, Math.max(1000, Math.min(until - System.currentTimeMillis(), 25 * 60_000L)));
        }
        report();
        RakatComplication.refresh(this);
        ShortcutsTile.refresh(this);
    }
    private final Runnable check = new Runnable() {
        public void run() {
            if(SystemClock.elapsedRealtime()-lastSample>5000) {
                Diagnostics.note(Session.this, "Motion sensor stopped");
                finish("Sensor stopped");
                stopSelf();
            } else {
                if (!manual && !tracing && pair.bows > 0 && (pair.ended || idle())) nextPrayer();
                if (!tracing && (pair.bows > 0 || pair.takbir)
                        && SystemClock.elapsedRealtime() - lastLive >= 30000) live(true);
                handler.postDelayed(this,3000);
            }
        }
    };
    static boolean calibrated(SharedPreferences prefs) {
        return prefs.getInt(Calibration.VERSION_KEY, 0) == Calibration.VERSION;
    }

    private Pair load(SharedPreferences prefs, boolean armed) {
        int poseCount = calibrated(prefs) ? Pair.POSE_COUNT : 3;
        double[][] poses = new double[poseCount][3];
        double[] heightDrops = new double[poseCount];
        for (int i = 0; i < poses.length; i++) {
            for (int j = 0; j < 3; j++) poses[i][j] = prefs.getFloat("pose" + i + j, 0);
            heightDrops[i] = prefs.getFloat("poseHeight" + i, Float.NaN);
        }
        Pair loaded = new Pair(poses, armed, heightDrops, manual);
        // Maghrib and Witr end after an odd rakat, so the sitting there is expected.
        loaded.target = rakatTarget > 0 ? rakatTarget : "Witr".equals(name)
                || "Maghrib".equals(name) || "Fard".equals(name) && "Maghrib".equals(prayer) ? 3 : 0;
        loaded.expectingPrayer = opened;
        return loaded;
    }

    @Override public int onStartCommand(Intent intent,int flags,int id) {
        super.onStartCommand(intent, flags, id);
        if(intent == null || "stop".equals(intent.getAction())) {stopSelf();return START_NOT_STICKY;}
        if(running) return START_NOT_STICKY;
        if (checkSelfPermission(android.Manifest.permission.ACTIVITY_RECOGNITION)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            stopSelf();
            return START_NOT_STICKY;
        }
        name=intent.getStringExtra("name");
        prayer=intent.getStringExtra("prayer");
        rakatTarget = intent.getIntExtra(RAKAT_TARGET, 0);
        if (rakatTarget < 1 || rakatTarget > 4) rakatTarget = 0;
        opened = intent.getBooleanExtra("opened", false);
        continuous = intent.getBooleanExtra("continuous", false);
        manual=intent.getBooleanExtra("manual",false);
        NotificationChannel channel=new NotificationChannel("count","Prayer counter",NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        NotificationChannel activeChannel = new NotificationChannel("prayer_live", "Prayer in progress",
                NotificationManager.IMPORTANCE_HIGH);
        activeChannel.setSound(null,null);
        activeChannel.enableVibration(false);
        getSystemService(NotificationManager.class).createNotificationChannel(activeChannel);
        startForeground(10,notification("Starting counter"));
        SharedPreferences prefs=Plan.store(this);
        boolean recordTrace = manual && !continuous && traceAvailable(this) && intent.getBooleanExtra(TRACE_EXTRA, false);
        boolean ready = calibrated(prefs) || (recordTrace && prefs.contains("pose22"));
        if ((!continuous && !manual && !prefs.getBoolean("auto",false)) || !ready || Counter.manual) {
            stopSelf();
            return START_NOT_STICKY;
        }
        until = intent.getLongExtra("until", intent.getLongExtra("scheduledAt", 0) + Plan.LISTEN_WINDOW_MS);
        if ("choosePrayer".equals(intent.getAction()) && System.currentTimeMillis() >= until) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (TasbeehService.starting || TasbeehService.mode() == TasbeehService.COUNTING) {
            if (!manual && !continuous && !"choosePrayer".equals(intent.getAction())) {
                Intent choice = new Intent(intent).setAction("choosePrayer");
                PendingIntent start = PendingIntent.getForegroundService(this, 42, choice,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
                PendingIntent keep = PendingIntent.getBroadcast(this, 42,
                        new Intent(this, Plan.class).setAction("keepTasbeeh"), PendingIntent.FLAG_IMMUTABLE);
                getSystemService(NotificationManager.class).notify(42,
                        new NotificationCompat.Builder(this, "prayer_live").setSmallIcon(R.drawable.ilmshelf_notification)
                        .setContentTitle(name).setContentText("Keep counting or switch to prayer")
                        .addAction(0, "Keep Tasbeeh", keep).setAutoCancel(true).setContentIntent(start).addAction(0, "Switch to prayer", start)
                        .setTimeoutAfter(Math.max(1, until - System.currentTimeMillis())).build());
                stopSelf();
                return START_NOT_STICKY;
            }
            TasbeehService.yieldToPrayer();
        }
        getSystemService(NotificationManager.class).cancel(42);
        boolean scheduledSession = !manual && !continuous;
        pair = load(prefs, scheduledSession);
        baseCount=prefs.getInt("count",0);
        baseBows=prefs.getInt("bows",0);
        baseSujood=prefs.getInt("sujood",0);
        motion=new MotionInput(getSystemService(SensorManager.class),this::sample);
        if(!motion.start()) {
            finish("Sensor unavailable");
            stopSelf();
            return START_NOT_STICKY;
        }
        tracing = recordTrace;
        if (tracing) {
            try {
                trace = new MotionTrace(getFilesDir(), pair);
            } catch (IOException failure) {
                traceFailure(failure);
                tracing = false;
                stopSelf();
                return START_NOT_STICKY;
            }
        }
        long scheduledAt = intent.getLongExtra("scheduledAt", 0);
        if (!manual && scheduledAt > 0) prefs.edit().putLong("lastArmedAt", scheduledAt).apply();
        startedAt = System.currentTimeMillis();
        startElapsed = SystemClock.elapsedRealtime();
        scheduled = scheduledSession;
        active=this;
        running=true;
        Diagnostics.note(this, (manual ? "Manual" : scheduled ? "Auto" : "12-hour") + " listening started");
        storeSession("Listening", pair.now());
        if (scheduled) PrayerActivityListener.listen(this,true);
        ShortcutsTile.refresh(this);
        lock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"IlmShelf:Prayer");
        long duration = "Test".equals(name) ? 3 * 60_000L : Plan.LISTEN_WINDOW_MS;
        if (!manual && scheduledAt > 0 && !"Test".equals(name)) {
            duration = Math.max(1000, until - startedAt);
        }
        if (continuous) duration = DETECTION_DURATION;
        if (tracing) duration = TRACE_DURATION;
        lock.setReferenceCounted(false);
        lock.acquire(duration+5000L);
        lastSample=SystemClock.elapsedRealtime();
        handler.postDelayed(check,3000);
        handler.postDelayed(timeout,duration);
        report();
        RakatComplication.refresh(this);
        return START_NOT_STICKY;
    }
    private Notification notification(String message) {
        int flags=PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Counter.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),flags);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,Session.class).setAction("stop"),flags);
        boolean tracking = manual || running && (pair.takbir || pair.bows > 0);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, tracking ? "prayer_live" : "count")
                .setSmallIcon(R.drawable.ilmshelf_notification).setContentTitle("IlmShelf · " + name)
                .setContentText(message).setContentIntent(open).setOngoing(true)
                .setOnlyAlertOnce(true).setCategory("workout")
                .addAction(0, "Stop", stop);
        if (tracking || running && scheduled) {
            new OngoingActivity.Builder(this, 10, builder)
                    .setStaticIcon(R.drawable.ic_ongoing).setTouchIntent(open).build().apply(this);
        }
        return builder.build();
    }
    private String counts() {
        int uncertain = running ? pair.uncertainRakats : pair.uncertainAtEnd();
        return pair.rakats+" rakats · "+pair.bows+" Ruku · "+pair.sujood+" sujood"
                + (uncertain == 0 ? "" : " · " + uncertain + " uncertain");
    }
    private void report() {
        String progress = !manual && !pair.takbir && pair.bows == 0
                ? "Armed · " + pair.next() : counts()+" · "+pair.now();
        storeSession(progress, pair.now());
        getSystemService(NotificationManager.class).notify(10,notification(progress));
    }
    /** Vibrate when a ruku or sujood was not seen. Off until the wearer turns it on, because the counter can be wrong. */
    static final String MISSED_ALERT = "missedAlert";

    private void live(boolean active) {
        lastLive = SystemClock.elapsedRealtime();
        PutDataMapRequest request = PutDataMapRequest.create("/nibras/live");
        com.google.android.gms.wearable.DataMap data = request.getDataMap();
        data.putLong("start", startedAt);
        data.putLong("updated", System.currentTimeMillis());
        data.putString("name", name);
        if (prayer != null) data.putString("prayer", prayer);
        data.putBoolean("active", active);
        data.putInt("rakats", pair.rakats);
        data.putInt("bows", pair.bows);
        data.putInt("sujood", pair.sujood);
        data.putInt("extraSujood", pair.extraSujood);
        Wearable.getDataClient(this).putDataItem(request.asPutDataRequest().setUrgent())
                .addOnFailureListener(error -> android.util.Log.w("IlmShelf", "Live count sync unavailable", error));
    }
    private void sample(double[] pose, double[] orientation, boolean moving, double time) {
        if(!running) return;
        lastSample=SystemClock.elapsedRealtime();
        int previous=pair.bows+pair.sujood;
        int previousRakats = pair.rakats;
        int previousQiyam = pair.qiyam;
        int previousSitting = pair.sitting;
        int previousExtra = pair.extraSujood;
        int previousUncertain = pair.uncertainRakats;
        int previousMissed = pair.missedPositions;
        int phase = pair.phase();
        String next=pair.next(), now=pair.now();
        boolean raised = pair.takbir;
        double altitude = motion.altitude(time);
        boolean passive = scheduled && PrayerActivityListener.recentPassive();
        pair.sample(pose, orientation, moving, time, altitude, passive);
        if (trace != null) {
            try {
                trace.sample(pose, orientation, moving, time, altitude, passive, next, phase, pair);
            } catch (IOException failure) {
                traceFailure(failure);
            }
        }
        if (!tracing) keep(pose, orientation, moving, time, altitude, passive, next, phase);
        if (scheduled && !raised && pair.takbir) {
            startedAt = System.currentTimeMillis();
            startElapsed = lastSample;
            java.util.Arrays.fill(pair.seconds,0);
            getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(
                    new long[]{0,80,90,80},-1));
            report();
            live(true);
            CounterSnapshot.refresh(this);
        }
        if (phase != pair.phase() || previous != pair.bows + pair.sujood
                || previousUncertain != pair.uncertainRakats) lastMovement = lastSample;
        if (pair.missedPositions > previousMissed && !tracing && Plan.store(this).getBoolean(MISSED_ALERT, false)) {
            getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(new long[]{0, 350, 150, 350, 150, 350}, -1));
        }
        if (previous != pair.bows + pair.sujood) {
            // Start the prayer clock at the first bow, even near the end of the listening window.
            if (!manual && previous == 0 && pair.bows == 1) {
                if (!pair.takbir) {
                    getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(
                            180, VibrationEffect.DEFAULT_AMPLITUDE));
                    startedAt = System.currentTimeMillis();
                    startElapsed = lastSample;
                    java.util.Arrays.fill(pair.seconds,0);
                }
            }
            if (pair.extraSujood > previousExtra) {
                getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(
                        new long[]{0, 160, 100, 160}, -1));
            }
            if (manual && !tracing) Plan.store(this).edit()
                    .putInt("count", baseCount + pair.rakats)
                    .putInt("bows", baseBows + pair.bows)
                    .putInt("sujood", baseSujood + pair.sujood).apply();
            report();
            if (!tracing) live(true);
            ShortcutsTile.refresh(this);
            if (previous == 0 || pair.rakats != previousRakats) RakatComplication.refresh(this);
        } else if (phase != pair.phase() || !now.equals(pair.now()) || previousUncertain != pair.uncertainRakats
                || previousQiyam != pair.qiyam || previousSitting != pair.sitting) {
            report();
            ShortcutsTile.refresh(this);
        }
    }
    /** Keeps the movements of the last prayer on the watch and its phone. They help when a count was wrong. */
    private void keep(double[] pose, double[] orientation, boolean moving, double time, double altitude,
                      boolean passive, String next, int phase) {
        if (!manual && !pair.takbir && pair.bows == 0) return;
        try {
            if (last == null) last = new MotionTrace(getFilesDir(), pair, true);
            last.sample(pose, orientation, moving, time, altitude, passive, next, phase, pair);
        } catch (IOException failure) {
            android.util.Log.w("IlmShelf", "Could not keep the last prayer", failure);
        }
    }

    private void closeLast(boolean save) {
        if (last == null) return;
        try {
            if (save) last.save();
            else last.discard();
        } catch (IOException failure) {
            last.discard();
        }
        last = null;
    }

    private void traceFailure(IOException failure) {
        android.util.Log.w("IlmShelf", "Could not save motion trace", failure);
        if (trace != null) trace.discard();
        trace = null;
        Plan.store(this).edit().putString(TRACE_STATUS, "Trace could not be saved").apply();
    }

    private void finish(String status) {
        running=false;
        if (tracing) {
            tracing = false;
            if (trace != null) {
                try {
                    trace.save();
                    Plan.store(this).edit().putString(TRACE_STATUS, "Trace saved on watch").apply();
                } catch (IOException failure) {
                    traceFailure(failure);
                }
                trace = null;
            }
            if (forceReport) closeReport(SystemClock.elapsedRealtime(), true);
            storeSession(status, "Review estimate");
            return;
        }
        if (pair != null) pair.finish();
        boolean completed = status.endsWith("Review");
        storeSession(status, completed ? "Review estimate" : status);
        closeReport(SystemClock.elapsedRealtime(), !completed);
    }
    private void closeReport(long endElapsed, boolean interrupted) {
        if (pair != null) pair.finish();
        if (startedAt > 0 && pair != null && (pair.bows > 0 || manual || pair.takbir)) {
            live(false);
            closeLast(pair.bows > 0);
            Diagnostics.note(this, (manual ? "Manual" : scheduled ? "Auto" : "12-hour") + " prayer ended: " + counts()
                    + ", waiting for " + pair.next() + (interrupted ? ", interrupted" : ""));
            // Automatic modes also see ordinary movement, so keep only a counted rakat.
            if (forceReport || manual || pair.rakats > 0) {
                if (!manual && (pair.ended || endElapsed-lastMovement > 120000)) {
                    endElapsed = lastMovement;
                    pair.restoreAtLastMovement();
                }
                Reports.record(this, startedAt, Math.round((endElapsed - startElapsed) / 1000.0),
                        name, prayer, pair, manual, interrupted);
            }
        }
        closeLast(false);
        startedAt = 0;
    }
    private void storeSession(String status, String phase) {
        SharedPreferences.Editor edit = Plan.store(this).edit()
                .putInt("progress",pair == null ? 0 : pair.progress())
                .putBoolean("raised",scheduled && pair != null && pair.takbir)
                .putString("sessionTitle", name)
                .putString("sessionPrayer", prayer)
                .putInt(RAKAT_TARGET, rakatTarget)
                .putBoolean("showDial", false)
                .putBoolean("continuous", continuous)
                .putBoolean("sessionManual", manual)
                .putString("sessionPhase", phase)
                .putString("sessionNext", running && pair != null ? pair.next() : "")
                .putString("last", name + " · " + status);
        if (pair != null) edit.putInt("sessionRakats", pair.rakats)
                .putInt("sessionQiyam", pair.qiyam).putInt("sessionSitting", pair.sitting)
                .putInt("sessionBows", pair.bows).putInt("sessionSujood", pair.sujood)
                .putInt("sessionExtra", pair.extraSujood)
                .putString("sessionMissed", pair.missedPositions > 0 ? pair.missedPosition : "")
                .putInt("sessionUncertain", running ? pair.uncertainRakats : pair.uncertainAtEnd());
        edit.apply();
    }

    @Override public void onDestroy() {
        if (scheduled) PrayerActivityListener.listen(this,false);
        scheduled=false;
        if(running) finish(counts()+" · Review");
        if(motion!=null)motion.stop();
        RakatComplication.refresh(this);
        ShortcutsTile.refresh(this);
        handler.removeCallbacksAndMessages(null);
        if(lock!=null && lock.isHeld())lock.release();
        if (active == this) active = null;
        super.onDestroy();
    }
}
