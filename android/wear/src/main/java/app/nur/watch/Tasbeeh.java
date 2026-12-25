package app.nur.watch;

import android.app.Activity;
import android.app.AlertDialog;
import android.app.NotificationManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.hardware.SensorManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.view.MotionEvent;
import android.view.WindowManager;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.view.HapticFeedbackConstants;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class Tasbeeh extends Activity {
    private static final String COUNT = "tasbeehCount";
    static int size(SharedPreferences prefs) {
        return TasbeehRules.size(prefs.getInt("tasbeehRound", 33));
    }
    private SharedPreferences prefs;
    private Button countButton, undo, reset, startNow;
    private static final String THRESHOLD = "tasbeehTapThreshold", MAXIMUM = "tasbeehTapMaximum";
    private static final int NOTIFICATION_REQUEST = 37;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable calibrationTimeout = () -> endCalibration("Calibration timed out · try again");
    private final SharedPreferences.OnSharedPreferenceChangeListener changes = (store, key) -> {
        if (COUNT.equals(key) || TasbeehService.MODE.equals(key) || "tasbeehSensorError".equals(key)) refresh();
    };
    private TasbeehSensors calibrationSensors, gestureSensors;
    private TasbeehMotion gestureDetector;
    private final TasbeehMotion.GestureStart gesture = new TasbeehMotion.GestureStart();
    private final Runnable disarm = this::stopListening;
    private boolean startImmediately;
    private TasbeehMotion.Calibration calibration;
    private Button automatic, calibrate;
    private TextView tap, roundTotal, progress, autoStatus;
    private WatchRing ring;
    private String calibrationStatus = "";

    static TasbeehMotion.Profile profile(SharedPreferences prefs) {
        return new TasbeehMotion.Profile(prefs.getFloat(THRESHOLD, 0), prefs.getFloat(MAXIMUM, 0));
    }

    static int increment(SharedPreferences prefs) {
        int count = count(prefs);
        if (count == Integer.MAX_VALUE) return count;
        prefs.edit().putInt(COUNT, count + 1).apply();
        return count + 1;
    }

    static int count(SharedPreferences prefs) {
        return prefs.getInt(COUNT, 0);
    }


    static String roundLabel(int total, int size) {
        int rounds = total / size;
        return rounds + (rounds == 1 ? " round" : " rounds");
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = Plan.store(this);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(NibrasTile.INK);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setClipToPadding(false);
        int inset = dp(getResources().getConfiguration().screenWidthDp / 7);
        panel.setPadding(inset, dp(5), inset, dp(32));
        scroll.addView(panel);
        setContentView(scroll);

        FrameLayout dial = new FrameLayout(this);
        LinearLayout.LayoutParams dialSize = new LinearLayout.LayoutParams(-1,
                dp(Math.min(getResources().getConfiguration().screenWidthDp,
                        getResources().getConfiguration().screenHeightDp) - 12));
        dialSize.setMargins(-inset, 0, -inset, 0);
        panel.addView(dial, dialSize);
        ring = new WatchRing(this, 1);
        dial.addView(ring, new FrameLayout.LayoutParams(-1, -1));
        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER_HORIZONTAL);
        dial.addView(content, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));
        label(content, "Tasbeeh", 15, NibrasTile.BRASS);
        countButton = button(content, "", 72, () -> {
            int count = increment(prefs);
            refreshTile();
            if (count > 0 && count % size(prefs) == 0)
                countButton.performHapticFeedback(HapticFeedbackConstants.LONG_PRESS);
        });
        countButton.setLayoutParams(new LinearLayout.LayoutParams(dp(88), dp(72)));
        countButton.setTextSize(39);
        countButton.setTypeface(getResources().getFont(R.font.literata));
        countButton.setPadding(0, 0, 0, 0);
        countButton.setIncludeFontPadding(false);
        GradientDrawable surface = new GradientDrawable();
        surface.setCornerRadius(dp(36));
        surface.setColor(NibrasTile.TRACK);
        countButton.setBackground(new RippleDrawable(ColorStateList.valueOf(0x55f8c46c), surface, null));
        countButton.setBackgroundTintList(null);
        roundTotal = label(content, "", 12, NibrasTile.BRASS);
        tap = label(content, "Tap to count", 11, NibrasTile.MUTED);
        progress = label(panel, "", 12, NibrasTile.MUTED);
        autoStatus = label(panel, "", 12, NibrasTile.MUTED);
        automatic = button(panel, "", 48, () -> toggleAutomatic(false));
        startNow = button(panel, "Start auto now", 48, () -> toggleAutomatic(true));
        calibrate = button(panel, "", 48, () -> {
            if (calibration == null) startCalibration();
            else endCalibration("");
        });
        undo = button(panel, "−1", 48, () -> setCount(Math.max(0, count(prefs) - 1)));
        if (Session.traceAvailable(this)) {
            button(panel, "Record motion", 48,
                    () -> startActivity(new Intent(this, TasbeehRecorder.class)));
        }
        button(panel, "Round size", 48, () -> new AlertDialog.Builder(this)
                .setTitle("Counts per round").setItems(new String[]{"33", "34", "100"}, (dialog, index) -> {
                    prefs.edit().putInt("tasbeehRound", new int[]{33, 34, 100}[index]).apply();
                    refreshTile();
                }).show());
        reset = button(panel, "Reset", 48, () -> {
            new AlertDialog.Builder(this).setMessage("Reset the Tasbeeh count?")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("Reset", (dialog, which) -> {
                        stopListening();
                        stopService(new Intent(this, TasbeehService.class));
                        setCount(0);
                    }).show();
        });
        refresh();
    }

    @Override protected void onResume() {
        super.onResume();
        prefs.registerOnSharedPreferenceChangeListener(changes);
        refresh();
        listen();
    }

    @Override protected void onPause() {
        prefs.unregisterOnSharedPreferenceChangeListener(changes);
        if (calibration != null) endCalibration("Calibration interrupted");
        stopListening();
        super.onPause();
    }

    @Override public boolean dispatchTouchEvent(MotionEvent event) {
        if (event.getActionMasked() == MotionEvent.ACTION_DOWN) {
            TasbeehService.ignoreTouch();
            if (gestureDetector != null) {
                gesture.reset();
                gestureDetector.suppressThrough(android.os.SystemClock.elapsedRealtimeNanos() / 1e9 + .42);
            }
        }
        return super.dispatchTouchEvent(event);
    }

    private void toggleAutomatic(boolean immediate) {
        if (gestureSensors != null && !immediate) {
            stopListening();
            return;
        }
        if (TasbeehService.mode() != TasbeehService.OFF) {
            stopService(new Intent(this, TasbeehService.class));
            return;
        }
        if (!profile(prefs).valid()) return;
        startImmediately = immediate;
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, NOTIFICATION_REQUEST);
            return;
        }
        enableAutomatic();
    }

    private void enableAutomatic() {
        if (startImmediately) {
            startCounting();
            return;
        }
        listen();
    }

    /** While this screen is open, a double pinch starts counting without pressing a button first. */
    private void listen() {
        TasbeehMotion.Profile profile = profile(prefs);
        if (gestureSensors != null || calibration != null || TasbeehService.starting
                || TasbeehService.mode() != TasbeehService.OFF || !profile.valid()) return;
        gestureDetector = new TasbeehMotion(profile);
        gestureSensors = new TasbeehSensors(getSystemService(SensorManager.class), (time, acceleration, rotation) -> {
            if (gestureDetector == null) return;
            if (!Double.isFinite(rotation) || rotation > TasbeehMotion.MAX_ROTATION
                    || acceleration > profile.maximum) gesture.reset();
            if (gestureDetector.sample(time, acceleration, rotation) > 0 && gesture.tap(time)) {
                startCounting();
            }
        });
        if (!gestureSensors.start()) {
            calibrationStatus = "Motion sensors unavailable · use +1";
            stopListening();
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        calibrationStatus = "";
        handler.postDelayed(disarm, 120_000);
        refresh();
    }

    private void stopListening() {
        if (gestureSensors == null) return;
        handler.removeCallbacks(disarm);
        gestureSensors.stop();
        gestureSensors = null;
        gestureDetector = null;
        gesture.reset();
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        refresh();
    }

    private void startCounting() {
        stopListening();
        if (!getSystemService(NotificationManager.class).areNotificationsEnabled()) {
            calibrationStatus = "Enable notifications to arm auto";
            refresh();
            return;
        }
        if (Session.detected()) {
            new AlertDialog.Builder(this).setMessage("End prayer session and start Tasbeeh?")
                    .setNegativeButton("Cancel", null)
                    .setPositiveButton("End and start", (dialog, which) -> {
                        Session.endForTasbeeh();
                        launchCounting();
                    }).show();
            return;
        }
        Session.endForTasbeeh();
        launchCounting();
    }

    private void launchCounting() {
        calibrationStatus = "";
        prefs.edit().remove("tasbeehSensorError").apply();
        try {
            TasbeehService.starting = true;
            startForegroundService(new Intent(this, TasbeehService.class));
        } catch (IllegalStateException | SecurityException unavailable) {
            TasbeehService.starting = false;
            calibrationStatus = "Auto unavailable · tap to count";
            refresh();
        }
    }

    @Override public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        super.onRequestPermissionsResult(request, permissions, results);
        if (request != NOTIFICATION_REQUEST) return;
        if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) enableAutomatic();
        else {
            calibrationStatus = "Notifications off · tap to count";
            refresh();
        }
    }

    private void startCalibration() {
        stopListening();
        stopService(new Intent(this, TasbeehService.class));
        calibration = new TasbeehMotion.Calibration();
        calibrationSensors = new TasbeehSensors(getSystemService(SensorManager.class), this::sampleCalibration);
        if (!calibrationSensors.start()) {
            endCalibration("Motion sensors unavailable · tap to count");
            return;
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        calibrationStatus = "Rest your counting wrist. Hold still.";
        handler.postDelayed(calibrationTimeout, 25_000);
        refresh();
    }

    private void sampleCalibration(double time, double acceleration, double rotation) {
        if (calibration == null || !Double.isFinite(rotation)) return;
        calibration.sample(time, acceleration, rotation);
        if (calibration.failed()) {
            endCalibration("Keep your wrist still and retry");
        } else if (calibration.taps() == TasbeehMotion.PRACTICE_TAPS) {
            TasbeehMotion.Profile profile = calibration.profile();
            prefs.edit().putFloat(THRESHOLD, (float) profile.threshold)
                    .putFloat(MAXIMUM, (float) profile.maximum).remove("tasbeehSensorError").apply();
            endCalibration("");
            listen();
        } else if (calibration.readyForTaps()) {
            String instruction = "Tap thumb to fingers · " + calibration.taps() + "/10";
            if (!instruction.equals(calibrationStatus)) {
                calibrationStatus = instruction;
                refresh();
            }
        }
    }

    private void endCalibration(String message) {
        handler.removeCallbacks(calibrationTimeout);
        if (calibrationSensors != null) calibrationSensors.stop();
        calibrationSensors = null;
        calibration = null;
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        calibrationStatus = message;
        refresh();
    }

    private void setCount(int count) {
        prefs.edit().putInt(COUNT, count).apply();
        refreshTile();
    }

    private void refreshTile() {
        refresh();
        ShortcutsTile.refresh(this);
    }

    private void refresh() {
        int count = count(prefs);
        int target = size(prefs);
        int step = TasbeehRules.step(count, target);
        ring.setProgress(step, target);
        countButton.setText(Integer.toString(step));
        countButton.setContentDescription(step + " of " + target + ". Tap to add one.");
        roundTotal.setText("of " + target);
        progress.setText(roundLabel(count, target));
        int mode = TasbeehService.mode();
        boolean calibrated = profile(prefs).valid();
        boolean practicing = calibration != null;
        automatic.setVisibility(calibrated && !practicing ? android.view.View.VISIBLE : android.view.View.GONE);
        automatic.setText(mode == TasbeehService.COUNTING ? "Pause auto"
                : gestureSensors != null ? "Stop listening" : "Listen for double pinch");
        startNow.setVisibility(calibrated && !practicing && mode == TasbeehService.OFF
                ? android.view.View.VISIBLE : android.view.View.GONE);
        calibrate.setText(practicing ? "Cancel calibration" : calibrated ? "Recalibrate" : "Calibrate taps");
        calibrate.setEnabled(mode == TasbeehService.OFF);
        countButton.setEnabled(!practicing);
        if (gestureSensors != null) autoStatus.setText("Pinch twice to start counting");
        else if (mode == TasbeehService.COUNTING) autoStatus.setText("Auto counting");
        else if (!calibrationStatus.isEmpty()) autoStatus.setText(calibrationStatus);
        else if (prefs.getBoolean("tasbeehPaused", false)) autoStatus.setText("Auto paused");
        else if (prefs.getBoolean("tasbeehSensorError", false)) autoStatus.setText("Auto unavailable · tap to count");
        else autoStatus.setText(calibrated ? "" : "Wear on your counting wrist to calibrate");
        tap.setText(gestureSensors != null ? "Pinch twice" : mode == TasbeehService.COUNTING ? "Auto counting" : "Tap to count");
        autoStatus.setVisibility(autoStatus.length() == 0 ? View.GONE : View.VISIBLE);
        undo.setEnabled(count > 0);
        reset.setEnabled(count > 0);

    }

    private TextView label(LinearLayout panel, String value, int size, int color) {
        TextView label = new TextView(this);
        label.setText(value);
        label.setTextSize(size);
        label.setTextColor(color);
        label.setTypeface(getResources().getFont(R.font.figtree));
        label.setGravity(Gravity.CENTER);
        panel.addView(label);
        return label;
    }

    private Button button(LinearLayout panel, String title, int height, Runnable click) {
        Button button = new Button(this);
        button.setText(title);
        button.setTextColor(NibrasTile.CREAM);
        button.setTypeface(getResources().getFont(R.font.figtree));
        button.setBackgroundTintList(ColorStateList.valueOf(NibrasTile.TRACK));
        button.setAllCaps(false);
        button.setOnClickListener(view -> click.run());
        panel.addView(button, new LinearLayout.LayoutParams(-1, dp(height)));
        return button;
    }

    private int dp(int size) {
        return Math.round(size * getResources().getDisplayMetrics().density);
    }
}
