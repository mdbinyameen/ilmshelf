package app.nur.watch;

import android.app.*;
import android.content.Intent;
import android.content.SharedPreferences;
import android.hardware.SensorManager;
import android.media.AudioAttributes;
import android.os.*;
import androidx.core.app.NotificationCompat;
import androidx.wear.ongoing.OngoingActivity;

public class TasbeehService extends Service {
    static final String MODE = "tasbeehAutoMode";
    static final int OFF = 0, COUNTING = 2;
    private static final long SESSION_MS = 60 * 60_000L;
    private static final int NOTIFICATION_ID = 31;
    // A quiet channel of low importance showed nothing on a Galaxy Watch, not even the icon on the watch face.
    private static final String CHANNEL = "tasbeeh_live";
    private static TasbeehService current;
    static boolean starting;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable idle = this::pauseIdle;
    private final Runnable expire = this::stopSelf;
    private final Runnable updateTile = () -> ShortcutsTile.refresh(this);
    private SharedPreferences prefs;
    private TasbeehSensors sensors;
    private TasbeehMotion detector;
    private PowerManager.WakeLock wakeLock;
    private int mode;

    static int mode() { return current == null ? OFF : current.mode; }

    static void ignoreTouch() {
        if (current != null) {
            current.detector.suppressThrough(SystemClock.elapsedRealtimeNanos() / 1e9 + .42);
        }
    }

    @Override public IBinder onBind(Intent intent) { return null; }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        starting = false;
        if (intent == null || "stop".equals(intent.getAction())) {
            stopSelf();
            return START_NOT_STICKY;
        }
        if (current == this) return START_NOT_STICKY;
        prefs = Plan.store(this);
        NotificationManager manager = getSystemService(NotificationManager.class);
        manager.deleteNotificationChannel("tasbeeh_auto");
        NotificationChannel channel = new NotificationChannel(CHANNEL, "Tasbeeh auto-counting", NotificationManager.IMPORTANCE_HIGH);
        channel.setSound(null, null);
        channel.enableVibration(false);
        manager.createNotificationChannel(channel);
        startForeground(NOTIFICATION_ID, notification("Counting · tap to view"));
        TasbeehMotion.Profile profile = Tasbeeh.profile(prefs);
        sensors = new TasbeehSensors(getSystemService(SensorManager.class), this::sample);
        if (Session.running || Counter.manual || !profile.valid() || !sensors.start()) {
            prefs.edit().putInt(MODE, OFF).putBoolean("tasbeehSensorError", true).apply();
            stopSelf();
            return START_NOT_STICKY;
        }
        detector = new TasbeehMotion(profile);
        detector.suppressThrough(SystemClock.elapsedRealtimeNanos() / 1e9 + .33);
        wakeLock = getSystemService(PowerManager.class)
                .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "IlmShelf:Tasbeeh");
        wakeLock.acquire(SESSION_MS + 5000);
        current = this;
        setCounting();
        Diagnostics.note(this, "Tasbeeh counting started");
        handler.postDelayed(idle, TasbeehRules.IDLE_MS);
        handler.postDelayed(expire, SESSION_MS);
        return START_NOT_STICKY;
    }

    private void sample(double time, double acceleration, double rotation) {
        if (mode == OFF) return;

        if (detector.sample(time, acceleration, rotation) == 0) return;
        int count = Tasbeeh.increment(prefs);
        if (!handler.hasCallbacks(updateTile)) handler.postDelayed(updateTile, 750);
        if (count > 0 && count % Tasbeeh.size(prefs) == 0) pulse(time, 85);
        handler.removeCallbacks(idle);
        handler.postDelayed(idle, TasbeehRules.IDLE_MS);
    }

    private void pulse(double time, long duration) {
        detector.suppressThrough(time + .33);
        Vibrator vibrator = getSystemService(Vibrator.class);
        if (vibrator.hasVibrator()) {
            VibrationEffect effect = VibrationEffect.createOneShot(duration, VibrationEffect.DEFAULT_AMPLITUDE);
            if (Build.VERSION.SDK_INT >= 33) vibrator.vibrate(effect,
                    VibrationAttributes.createForUsage(VibrationAttributes.USAGE_NOTIFICATION));
            else vibrator.vibrate(effect, new AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_NOTIFICATION).build());
        }
    }

    static void yieldToPrayer() {
        if (current != null) {
            current.mode = OFF;
            current.prefs.edit().putInt(MODE, OFF).apply();
            current.stopSelf();
        }
    }

    private void pauseIdle() {
        mode = OFF;
        Diagnostics.note(this, "Tasbeeh paused after two minutes without a tap");
        prefs.edit().putBoolean("tasbeehPaused", true).putInt(MODE, OFF).apply();
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(new long[]{0, 90, 100, 90}, -1));
        stopSelf();
    }

    private void setCounting() {
        mode = COUNTING;
        prefs.edit().putInt(MODE, mode).remove("tasbeehPaused").remove("tasbeehSensorError").apply();
        ShortcutsTile.refresh(this);
    }

    private Notification notification(String message) {
        PendingIntent open = PendingIntent.getActivity(this, 31,
                new Intent(this, Tasbeeh.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP),
                PendingIntent.FLAG_IMMUTABLE);
        PendingIntent stop = PendingIntent.getService(this, 32,
                new Intent(this, TasbeehService.class).setAction("stop"), PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder builder = new NotificationCompat.Builder(this, CHANNEL)
                .setSmallIcon(R.drawable.ilmshelf_notification).setContentTitle("IlmShelf · Tasbeeh")
                .setContentText(message).setOngoing(true).setOnlyAlertOnce(true).setCategory("workout")
                .setContentIntent(open).addAction(0, "Stop", stop);
        new OngoingActivity.Builder(this, NOTIFICATION_ID, builder)
                .setStaticIcon(R.drawable.ic_tile_tasbeeh).setTouchIntent(open).build().apply(this);
        return builder.build();
    }

    @Override public void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (sensors != null) sensors.stop();
        if (wakeLock != null && wakeLock.isHeld()) wakeLock.release();
        if (current == this) {
            current = null;
            mode = OFF;
            prefs.edit().putInt(MODE, OFF).apply();
            ShortcutsTile.refresh(this);
        }
        super.onDestroy();
    }
}
