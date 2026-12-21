package app.nur.watch;

import android.app.Activity;
import android.content.*;
import android.app.NotificationManager;
import android.net.Uri;
import android.provider.Settings;
import com.google.android.gms.wearable.*;
import org.json.*;
import android.hardware.*;
import android.os.*;
import android.view.*;
import android.widget.*;

public class Counter extends Activity  {
    private static final String[] KINDS = {"Fard", "Sunnah", "Nafl", "Witr"};
    static boolean manual;
    private Button allDay, auto, reading, stopAuto, trial;
    private LinearLayout manualRow;
    private TextView nextTime, last;
    private final SharedPreferences.OnSharedPreferenceChangeListener changed = (prefs,key) -> {
        if ("plan".equals(key)) Plan.armCurrent(this);
        if ("daily".equals(key) || "reading".equals(key) || "plan".equals(key) || "last".equals(key) || "auto".equals(key)) refresh();
    };
    private SensorManager manager;
    private MotionInput motion;
    private SharedPreferences prefs;
    private TextView dial, status, signal, help, bowTotal, sujoodTotal;
    private LinearLayout totals, sessionPanel;
    private TextView sessionHeading, sessionCount, sessionBow, sessionSujood, sessionPhase;
    private Button action, train, reset, kind;
    private LinearLayout panel;
    private ScrollView scroll;
    private int count, type, bows, sujood;
    private long lastSample;
    private boolean active, liveShown;
    private Calibration calibration;
    private final Runnable watchdog = new Runnable() {
        public void run() {
            if (!active) return;
            if (SystemClock.elapsedRealtime()-lastSample > 3000) stop("No sensor signal");
            else panel.postDelayed(this, 1000);
        }
    };

    private int dp(int v) { return Math.round(getResources().getDisplayMetrics().density*v); }

    private Button button(LinearLayout row, String label, Runnable run) {
        Button b = new Button(this);
        b.setText(label);
        b.setAllCaps(false);
        b.setMinWidth(0);
        b.setMinimumWidth(0);
        b.setPadding(0,0,0,0);
        b.setTextSize(14);
        b.setOnClickListener(v -> run.run());
        row.addView(b, new LinearLayout.LayoutParams(row == panel ? -1 : 0, dp(40), row == panel ? 0 : 1));
        return b;
    }

    private TextView text(LinearLayout row, int size) {
        TextView label = new TextView(this);
        label.setGravity(Gravity.CENTER);
        label.setTextSize(size);
        label.setTextColor(0xffa5f1d6);
        row.addView(label);
        return label;
    }

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = Plan.store(this);
        manager = getSystemService(SensorManager.class);
        scroll = new ScrollView(this);
        panel = new LinearLayout(this);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setBackgroundColor(0xff0b2527);
        int gap = getResources().getConfiguration().screenWidthDp/8;
        panel.setPadding(dp(gap), dp(20), dp(gap), dp(40));
        scroll.addView(panel);
        setContentView(scroll);

        reading = button(panel, "Readings", () ->
                startActivity(new Intent(this, Readings.class)));
        type = prefs.getInt("type", 0);
        bows = prefs.getInt("bows", 0);
        sujood = prefs.getInt("sujood", 0);
        signal = text(panel, 11);
        LinearLayout row = new LinearLayout(this);
        manualRow = row;
        row.setGravity(Gravity.CENTER);
        panel.addView(row);
        button(row, "−", () -> setCount(count-1)).setContentDescription("Subtract rakat");
        dial = text(row, 30);
        count = prefs.getInt("count", 0);
        button(row, "+", () -> setCount(count+1)).setContentDescription("Add rakat");
        totals = metricsRow(panel);
        bowTotal = movementMetric(totals, R.drawable.ic_bow);
        sujoodTotal = movementMetric(totals, R.drawable.ic_sujood);
        updateTotals();
        status = text(panel, 12);
        action = button(panel, "Start", () -> {
            if (active) stop("Calibration stopped");
            else if (!calibrated()) startCalibration();
            else beginSession();
        });
        train = button(panel, "Recalibrate", this::startCalibration);
        kind = button(panel, KINDS[type], () -> {
            type = (type+1)%KINDS.length;
            prefs.edit().putInt("type", type).apply();
            kind.setText(KINDS[type]);
            signal.setText(KINDS[type] + " · Off");
        });
        reset = button(panel, "Reset", () -> {
            bows = sujood = 0;
            updateTotals();
            setCount(0);
            stop("Ready");
        });
        sessionPanel = new LinearLayout(this);
        sessionPanel.setOrientation(LinearLayout.VERTICAL);
        sessionPanel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.addView(sessionPanel, new LinearLayout.LayoutParams(-1, -2));
        sessionHeading = text(sessionPanel, 12);
        sessionCount = text(sessionPanel, 46);
        sessionCount.setTextColor(0xffffd888);
        text(sessionPanel, 12).setText("RAKATS");
        LinearLayout liveTotals = metricsRow(sessionPanel);
        sessionBow = movementMetric(liveTotals, R.drawable.ic_bow);
        sessionSujood = movementMetric(liveTotals, R.drawable.ic_sujood);
        sessionPhase = text(sessionPanel, 12);
        stopAuto = button(panel, "Stop session", () -> stopService(new Intent(this,Session.class)));
        stopAuto.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff63372f));
        last = text(panel,13);
        nextTime = text(panel,12);
        auto = button(panel,"Auto",this::toggle);
        allDay = button(panel, "Detect for 12 hours", () -> {
            if (!calibrated()) {
                nextTime.setText("Calibrate first");
                return;
            }
            launchSession(new Intent(this, Session.class)
                    .putExtra("continuous", true).putExtra("name", "Auto"));
        });
        text(panel, 11).setText("12-hour detection uses more battery. Stand in prayer position, then bow. One pulse confirms detection.");
        trial = button(panel, "Test in 1 min", () -> {
            if (active || Session.running) return;
            boolean pending = prefs.getLong("trial",0)>System.currentTimeMillis();
            prefs.edit().putLong("trial",pending?0:System.currentTimeMillis()+60000).apply();
            Plan.schedule(this);
            refresh();
        });
        text(panel,11).setText("Auto uses motion for 45 min at each synced prayer. Check estimates before recording.");
        help = text(panel, 12);
        help.setText("Practice first. Stand with hands in prayer position for 5s. At the first vibration bow for 6s. At the next, move into sujood for 9s. Two pulses mean ready. Check the display if calibration fails.\n\nStand and start. One bow and two sujood add one estimated rakat. Keep this app open. Review and reset between sets. + and − only adjust rakats.");
        stop(calibrated() ? "Ready" : "Stand → Bow → Sujood");
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override protected void onResume() {
        super.onResume();
        prefs.registerOnSharedPreferenceChangeListener(changed);
        refresh();
        Plan.schedule(this);
        Intent intent = getIntent();
        boolean fromTile = intent.getBooleanExtra("startSession", false);
        intent.removeExtra("startSession");
        if (fromTile && !Session.running && !active) {
            if (calibrated()) beginSession();
            else startCalibration();
        } else if (prefs.getBoolean("auto",false)) {
            if (!prefs.getBoolean("askedMotion",false)) permissionReady();
            Plan.armCurrent(this);
        }
        Reports.sync(this);
        Wearable.getDataClient(this).getDataItems().addOnSuccessListener(items -> {
            try { for(DataItem item:items) Sync.read(this,item); }
            finally { items.release(); }
        }).addOnFailureListener(err -> nextTime.setText("Sync failed · check pairing"));
    }

    private void refresh() {
        count = prefs.getInt("count",0);
        bows = prefs.getInt("bows",0);
        sujood = prefs.getInt("sujood",0);
        dial.setText(" " + count + " ");
        dial.setContentDescription(count + " rakats");
        setMetric(bowTotal, bows, "bows");
        setMetric(sujoodTotal, sujood, "sujood");
        boolean enabled = prefs.getBoolean("auto",false);
        JSONObject row = Plan.next(this);
        String upcoming = row==null ? "Send times from phone" : row.optString("name")+" · "+
                android.text.format.DateFormat.format("EEE HH:mm",row.optLong("at"));
        boolean pending = prefs.getLong("trial",0)>System.currentTimeMillis();
        trial.setVisibility(enabled && Plan.allowed(this) && !Session.running && !active ? View.VISIBLE : View.GONE);
        trial.setText(pending ? "Cancel test" : "Test in 1 min");
        nextTime.setText(enabled && !Plan.allowed(this) ? "Access lost · turn off and re-enable" : upcoming);
        auto.setText(enabled ? "Disable auto" : "Enable auto");
        boolean running = Session.running;
        allDay.setVisibility(running || active ? View.GONE : View.VISIBLE);
        stopAuto.setText(running && prefs.getBoolean("continuous",false) ? "Stop detection" : "Stop session");
        CounterSnapshot snapshot = new CounterSnapshot(prefs, running);
        panel.setKeepScreenOn(active || snapshot.live);
        String title = prefs.getString("sessionTitle", "");
        sessionPanel.setVisibility(!active && (running || !prefs.getBoolean("showDial", false)) && !title.isEmpty() ? View.VISIBLE : View.GONE);
        boolean armed = snapshot.armed;
        sessionHeading.setText((armed ? "ARMED · " : running ? "LIVE · " : "LAST SESSION · ") + title);
        int detected = prefs.getInt("sessionRakats", 0);
        sessionCount.setText(Integer.toString(detected));
        sessionCount.setContentDescription(detected + " rakats");
        setMetric(sessionBow, prefs.getInt("sessionBows", 0), "bows");
        setMetric(sessionSujood, prefs.getInt("sessionSujood", 0), "sujood");
        String phase = prefs.getString("sessionPhase", "");
        int extra = prefs.getInt("sessionExtra",0);
        sessionPhase.setText((armed ? ("Stand".equals(phase) ? "Stand in prayer position" : "Waiting for first bow") : running ? "Next · " + phase : phase) + (extra>0 ? " · Extra sujood " + extra : ""));
        reading.setVisibility(active ? View.GONE : View.VISIBLE);
        String result = prefs.getString("last", "");
        last.setText(result);
        last.setVisibility(title.isEmpty() && !result.isEmpty() && !active ? View.VISIBLE : View.GONE);
        stopAuto.setVisibility(running ? View.VISIBLE : View.GONE);
        int visibility = Session.running ? View.GONE : View.VISIBLE;
        for (View view : new View[]{manualRow,signal,totals,action,status}) view.setVisibility(visibility);
        if (running) {
            train.setVisibility(View.GONE);
            kind.setVisibility(View.GONE);
            reset.setVisibility(View.GONE);
        } else if (!active) {
            train.setVisibility(calibrated()?visibility:View.GONE);
            reset.setVisibility(visibility);
            kind.setVisibility(visibility);
        }
        action.setEnabled(!Session.running);
        train.setEnabled(!Session.running);

        boolean live = snapshot.live;
        if (live && !liveShown) scroll.post(() -> scroll.smoothScrollTo(0, sessionPanel.getTop()));
        liveShown = live;

    }

    private LinearLayout metricsRow(LinearLayout parent) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        row.setPadding(0, dp(5), 0, dp(6));
        parent.addView(row, new LinearLayout.LayoutParams(-1, -2));
        return row;
    }

    private TextView movementMetric(LinearLayout row, int icon) {
        TextView metric = text(row, 15);
        metric.setPadding(dp(8), 0, dp(8), 0);
        metric.setCompoundDrawablesRelativeWithIntrinsicBounds(icon, 0, 0, 0);
        metric.setCompoundDrawablePadding(dp(5));
        return metric;
    }

    private static void setMetric(TextView metric, int value, String label) {
        metric.setText(Integer.toString(value));
        metric.setContentDescription(value + " " + label);
    }

    private Intent pendingSession;
    private boolean permissionReady() {
        if (checkSelfPermission(android.Manifest.permission.ACTIVITY_RECOGNITION)
                == android.content.pm.PackageManager.PERMISSION_GRANTED) return true;
        prefs.edit().putBoolean("askedMotion",true).apply();
        requestPermissions(new String[]{android.Manifest.permission.ACTIVITY_RECOGNITION}, 17);
        return false;
    }

    @Override public void onRequestPermissionsResult(int code,String[] permissions,int[] results) {
        super.onRequestPermissionsResult(code,permissions,results);
        if (code != 17) return;
        Intent pending = pendingSession;
        pendingSession = null;
        if (results.length == 0 || results[0] != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            Toast.makeText(this,"Allow physical activity in watch settings to count prayer", Toast.LENGTH_LONG).show();
        } else if (pending != null) launchSession(pending);
        else if (!prefs.getBoolean("auto",false)) toggle();
        else Plan.armCurrent(this);
    }

    private void toggle() {
        if(prefs.getBoolean("auto",false)) {
            prefs.edit().putBoolean("auto",false).remove("trial").apply();
            Session.cancelSchedule(this);
            Plan.schedule(this);
            refresh();
            return;
        }
        if(!calibrated()){nextTime.setText("Calibrate first");return;}
        if (!permissionReady()) return;
        if(Plan.next(this)==null){nextTime.setText("Send times from phone");return;}
        if(!getSystemService(NotificationManager.class).areNotificationsEnabled()){
            if(Build.VERSION.SDK_INT>=33 && !shouldShowRequestPermissionRationale(android.Manifest.permission.POST_NOTIFICATIONS)
                    && !prefs.getBoolean("asked",false)){
                prefs.edit().putBoolean("asked",true).apply();
                requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS},8);
            } else openSettings(new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE,getPackageName()));
            return;
        }
        if(Build.VERSION.SDK_INT >= 31 && !Plan.allowed(this)){
            openSettings(new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,Uri.parse("package:"+getPackageName())));
            return;
        }
        prefs.edit().putBoolean("auto",true).apply();
        Plan.schedule(this);
        Plan.armCurrent(this);
        refresh();
    }
    private void openSettings(Intent intent) {
        try { startActivity(intent); }
        catch(ActivityNotFoundException unavailable) { nextTime.setText("Check watch settings · Alarms and notifications"); }
    }
    private void setCount(int value) {
        count = Math.max(0, value);
        dial.setText(" " + count + " ");
        dial.setContentDescription(count + " rakats");
        prefs.edit().putInt("count", count).putBoolean("showDial", true).apply();
        CounterSnapshot.refresh(this);
        refresh();
    }

    private void updateTotals() {
        setMetric(bowTotal, bows, "bows");
        setMetric(sujoodTotal, sujood, "sujood");
        prefs.edit().putInt("bows", bows).putInt("sujood", sujood).apply();
    }

    private boolean calibrated() { return prefs.contains("pose22"); }

    private void stop(String message) {
        active = false;
        manual = false;
        if (motion != null) motion.stop();
        panel.removeCallbacks(watchdog);
        panel.setKeepScreenOn(false);
        signal.setText(KINDS[type] + " · Off");
        status.setText(message);
        action.setText(calibrated() ? "Start session" : "Calibrate");
        action.setBackgroundTintList(android.content.res.ColorStateList.valueOf(0xff165950));
        train.setVisibility(calibrated() ? View.VISIBLE : View.GONE);
        kind.setVisibility(View.VISIBLE);
        reset.setVisibility(View.VISIBLE);
        help.setVisibility(View.VISIBLE);
        refresh();
    }

    private void startCalibration() {
        if(Session.running) return;
        motion = new MotionInput(manager, this::sample);
        if (!motion.start()) {
            stop("Sensor unavailable");
            return;
        }
        active = true;
        manual = true;
        panel.setKeepScreenOn(true);
        trial.setVisibility(View.GONE);
        allDay.setVisibility(View.GONE);
        sessionPanel.setVisibility(View.GONE);
        last.setVisibility(View.GONE);
        train.setVisibility(View.GONE);
        reset.setVisibility(View.GONE);
        kind.setVisibility(View.GONE);
        help.setVisibility(View.GONE);
        scroll.scrollTo(0,0);
        action.setText("Stop");
        signal.setText("Connecting…");
        lastSample = SystemClock.elapsedRealtime();
        panel.postDelayed(watchdog, 1000);
        calibration = new Calibration(lastSample/1000.0);

        status.setText("Stand");
    }

    @Override protected void onPause() {
        prefs.unregisterOnSharedPreferenceChangeListener(changed);
        if (active) stop("Paused · review");
        super.onPause();
    }

    private void vibrate(int pulses) {
        long[] times = new long[pulses*2];
        for (int i=1; i<times.length; i++) times[i] = i%2 == 0 ? 180 : 240;
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createWaveform(times,-1));
    }

    private void sample(double[] v, double[] orientation, boolean moving, double t) {
        if (!active) return;
        lastSample = SystemClock.elapsedRealtime();
        String live = KINDS[type] + " · Live";
        if (!live.contentEquals(signal.getText())) signal.setText(live);
        if (calibration != null) {
            int previous = calibration.step;
            calibration.sample(moving ? null : v, t);
            if (calibration.error != null) {
                stop(calibration.error);
                vibrate(3);
                return;
            }
            if (calibration.step == 3) {
                SharedPreferences.Editor editor = prefs.edit();
                for (int i=0; i<3; i++)
                    for (int j=0; j<3; j++)
                        editor.putFloat("pose"+i+j, (float)calibration.poses[i][j]);
                editor.apply();
                stop("Ready · stand up");
                CounterSnapshot.refresh(this);
                vibrate(2);
                return;
            }
            if (previous != calibration.step) vibrate(1);
            String prompt = calibration.prompt(t);
            if (!prompt.contentEquals(status.getText())) status.setText(prompt);
            return;
        }
    }
    private void launchSession(Intent intent) {
        if (!permissionReady()) {
            pendingSession = intent;
            return;
        }
        try {
            startForegroundService(intent);
        } catch (IllegalStateException | SecurityException denied) {
            android.widget.Toast.makeText(this, "Could not start detection. Check watch permissions and retry.",
                    android.widget.Toast.LENGTH_LONG).show();
        }
    }
    private void beginSession() {
        launchSession(new Intent(this, Session.class)
                .putExtra("name", KINDS[type]).putExtra("manual", true));
    }
}
