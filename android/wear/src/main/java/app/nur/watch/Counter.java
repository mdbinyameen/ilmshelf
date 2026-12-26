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
    private Button allDay, auto, stopAuto, trial, recordTrace;
    private TextView traceStatus;
    private LinearLayout manualRow;
    private TextView nextTime, last;
    private final SharedPreferences.OnSharedPreferenceChangeListener changed = (prefs,key) -> {
        if ("plan".equals(key)) Plan.armCurrent(this);
        if ("daily".equals(key) || "reading".equals(key) || "plan".equals(key) || "last".equals(key) || "auto".equals(key) || Session.TRACE_STATUS.equals(key)) refresh();
        else if (Reports.KEY.equals(key)) updatePrayerSummary();
        else if ("sessionSitting".equals(key) || "sessionQiyam".equals(key)) updateSessionPositions();
    };
    private SensorManager manager;
    private MotionInput motion;
    private SharedPreferences prefs;
    private TextView dial, status, signal, bowTotal, sujoodTotal;
    private LinearLayout prayerTools;
    private android.app.Dialog settingsDialog;
    private LinearLayout totals, prayersToday;
    /** One picture for each calibration step, in its order. */
    private static final int[] STEP_ICONS = {R.drawable.ic_qiyam, R.drawable.ic_bow, R.drawable.ic_itidal, R.drawable.ic_sujood, R.drawable.ic_sitting};
    private Button missedAlert;
    private LinearLayout guide, steps;
    private android.widget.ImageView pose;
    private TextView poseName, poseHow, poseTime;
    private FrameLayout sessionFace;
    private boolean skyShown;
    private WatchRing sessionRing, dailyRings;
    private final TextView[] prayerMarks = new TextView[Reports.PRAYERS.length];
    private TextView prayersLogged, currentPrayerLabel;
    private final Runnable updatePrayerTime = new Runnable() {
        @Override public void run() {
            updatePrayerSummary();
            panel.postDelayed(this, 60_000 - System.currentTimeMillis() % 60_000);
        }
    };
    private TextView sessionHeading, sessionCount, sujoodDots, sessionPhase;
    private Button action, train, kind;
    private LinearLayout panel;
    private ScrollView scroll;
    private int count, type, bows, sujood;
    private long lastSample;
    private boolean active, liveShown, opened = true;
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
        b.setTextColor(NibrasTile.CREAM);
        b.setTypeface(getResources().getFont(R.font.figtree));
        Sky.roundButton(b);
        b.setOnClickListener(v -> run.run());
        boolean horizontal = row.getOrientation() == LinearLayout.HORIZONTAL;
        row.addView(b, new LinearLayout.LayoutParams(horizontal ? 0 : -1, dp(48), horizontal ? 1 : 0));
        return b;
    }

    private void actionLabel(Button button, String label, int icon) {
        android.graphics.drawable.Drawable image = getDrawable(icon).mutate();
        image.setBounds(0, 0, dp(17), dp(17));
        image.setTint(button == stopAuto ? NibrasTile.CREAM : NibrasTile.FOREGROUND);
        android.text.SpannableString text = new android.text.SpannableString("  " + label);
        text.setSpan(new android.text.style.ImageSpan(image, android.text.style.ImageSpan.ALIGN_CENTER),
                0, 1, android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
        button.setText(text);
        button.setContentDescription(label);
    }

    private void pill(Button button, int color) {
        android.graphics.drawable.GradientDrawable surface = new android.graphics.drawable.GradientDrawable();
        surface.setColor(color);
        surface.setCornerRadius(dp(24));
        android.graphics.drawable.InsetDrawable inset = new android.graphics.drawable.InsetDrawable(surface, 0, dp(4), 0, dp(4));
        button.setBackground(new android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(0x26000000), inset, null));
        button.setBackgroundTintList(null);
        button.setTextColor(NibrasTile.FOREGROUND);
        button.setTextSize(13);
        button.setGravity(Gravity.CENTER);
    }

    private void toolButton(String title, int icon, Runnable click) {
        Button tool = button(prayerTools, title, click);
        tool.setTextSize(10);
        tool.setGravity(Gravity.CENTER);
        tool.setBackgroundTintList(android.content.res.ColorStateList.valueOf(android.graphics.Color.TRANSPARENT));
        tool.setCompoundDrawablesWithIntrinsicBounds(0, icon, 0, 0);
        tool.setCompoundDrawablePadding(dp(2));
        tool.setPadding(0, dp(5), 0, dp(4));
    }

    private TextView text(LinearLayout row, int size) {
        TextView label = new TextView(this);
        label.setGravity(Gravity.CENTER);
        label.setTextSize(size);
        label.setTextColor(NibrasTile.CREAM);
        label.setTypeface(getResources().getFont(R.font.figtree));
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
        panel.setClipToPadding(false);
        scroll.setClipToPadding(false);
        scroll.setBackgroundColor(NibrasTile.INK);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        int gap = getResources().getConfiguration().screenWidthDp / 8;
        panel.setPadding(dp(gap), dp(12), dp(gap), dp(52));
        scroll.addView(panel);
        setContentView(scroll);

        buildGuide();
        buildPrayerSummary();
        action = button(panel, "Start", () -> {
            if (active) stop("Calibration stopped");
            else if (!calibrated()) startCalibration();
            else beginSession(false);
        });
        action.setLayoutParams(new LinearLayout.LayoutParams(dp(118), dp(48)));
        pill(action, NibrasTile.COPPER);
        prayerTools = metricsRow(panel);
        prayerTools.setPadding(0, 0, 0, 0);
        toolButton("Settings", R.drawable.ic_prayer_settings, () -> {
            if (active || Session.running) return;
            refresh();
            settingsDialog.show();
            settingsDialog.getWindow().setLayout(-1, -1);
        });
        toolButton("History", R.drawable.ic_prayer_history,
                () -> startActivity(new Intent(this, PrayerHistory.class)));
        toolButton("Reset", R.drawable.ic_prayer_reset, () -> {
            bows = sujood = 0;
            updateTotals();
            setCount(0);
            stop("Ready");
        });
        buildSessionFace(gap);
        type = prefs.getInt("type", 0);
        bows = prefs.getInt("bows", 0);
        sujood = prefs.getInt("sujood", 0);
        signal = text(panel, 11);
        LinearLayout row = new LinearLayout(this);
        manualRow = row;
        row.setGravity(Gravity.CENTER);
        panel.addView(row);
        button(row, "−", () -> setCount(count-1)).setContentDescription("Subtract rakat");
        dial = text(row, 38);
        dial.setTypeface(getResources().getFont(R.font.literata));
        count = prefs.getInt("count", 0);
        button(row, "+", () -> setCount(count+1)).setContentDescription("Add rakat");
        totals = metricsRow(panel);
        setPositionMetric(positionMetric(totals, R.drawable.ic_qiyam), -1, "Qiyam");
        bowTotal = positionMetric(totals, R.drawable.ic_bow);
        sujoodTotal = positionMetric(totals, R.drawable.ic_sujood);
        setPositionMetric(positionMetric(totals, R.drawable.ic_sitting), -1, "Sitting");
        updateTotals();
        status = text(panel, 12);
        last = text(panel, 13);
        buildSettings(gap);
        stop(calibrated() ? "Ready" : prefs.contains("pose22") ? "Recalibration required" : "Calibrate five positions");
    }

    private void buildSettings(int inset) {
        settingsDialog = new android.app.Dialog(this, R.style.IlmShelfWatch);
        ScrollView settingsScroll = new ScrollView(this);
        settingsScroll.setBackgroundColor(NibrasTile.INK);
        LinearLayout options = new LinearLayout(this);
        options.setOrientation(LinearLayout.VERTICAL);
        options.setGravity(Gravity.CENTER_HORIZONTAL);
        options.setPadding(dp(inset), dp(27), dp(inset), dp(35));
        settingsScroll.addView(options);
        settingsDialog.setContentView(settingsScroll);
        TextView heading = text(options, 15);
        heading.setText("Prayer settings");
        heading.setTextColor(NibrasTile.BRASS);
        heading.setAccessibilityHeading(true);

        nextTime = text(options, 12);
        auto = button(options, "Enable auto", this::toggle);
        train = button(options, "Calibrate", this::startCalibration);
        kind = button(options, "Prayer type · " + KINDS[type], () ->
                new android.app.AlertDialog.Builder(this)
                        .setTitle("Prayer type")
                        .setSingleChoiceItems(KINDS, type, (dialog, selected) -> {
                            type = selected;
                            prefs.edit().putInt("type", type).apply();
                            kind.setText("Prayer type · " + KINDS[type]);
                            dialog.dismiss();
                        }).setNegativeButton("Cancel", null).show());
        allDay = button(options, "Detect for 12 hours", () -> {
            if (!calibrated()) {
                nextTime.setText("Calibrate first");
                return;
            }
            launchSession(new Intent(this, Session.class)
                    .putExtra("continuous", true).putExtra("name", "Auto"));
        });
        trial = button(options, "Test in 1 min", () -> {
            if (active || Session.running) return;
            boolean pending = prefs.getLong("trial", 0) > System.currentTimeMillis();
            prefs.edit().putLong("trial", pending ? 0 : System.currentTimeMillis() + 60_000).apply();
            Plan.schedule(this);
            refresh();
        });
        missedAlert = button(options, "", () -> {
            prefs.edit().putBoolean(Session.MISSED_ALERT, !prefs.getBoolean(Session.MISSED_ALERT, false)).apply();
            refresh();
        });
        if (Session.traceAvailable(this)) {
            recordTrace = button(options, "Record trace", () -> {
                if (prefs.contains("pose22") && !active && !Session.running) beginSession(true);
            });
            traceStatus = text(options, 11);
        }
        button(options, "Prayer help", this::showHelp);
        button(options, "Done", settingsDialog::dismiss);
    }

    private void buildSessionFace(int inset) {
        sessionFace = new FrameLayout(this);
        int screen = Math.min(getResources().getConfiguration().screenWidthDp,
                getResources().getConfiguration().screenHeightDp);
        int diameter = dp(Math.round(screen * .98f));
        LinearLayout.LayoutParams faceSize = new LinearLayout.LayoutParams(-1, diameter);
        faceSize.setMargins(-dp(inset), 0, -dp(inset), 0);
        panel.addView(sessionFace, faceSize);
        sessionFace.setOnClickListener(view -> {
            if (!Session.running && !active) startActivity(new Intent(this, PrayerHistory.class).putExtra(PrayerHistory.NEWEST, true));
        });
        sessionRing = new WatchRing(this, 6);
        sessionFace.addView(sessionRing, new FrameLayout.LayoutParams(diameter, diameter, Gravity.CENTER));

        LinearLayout content = new LinearLayout(this);
        content.setOrientation(LinearLayout.VERTICAL);
        content.setGravity(Gravity.CENTER_HORIZONTAL);
        int contentWidth = dp(Math.round(screen * .74f));
        sessionFace.addView(content, new FrameLayout.LayoutParams(contentWidth, -2, Gravity.CENTER));
        sessionHeading = text(content, 13);
        sessionHeading.setTextColor(NibrasTile.BRASS);
        sessionHeading.setMaxLines(1);
        sessionHeading.setEllipsize(android.text.TextUtils.TruncateAt.END);
        sessionCount = text(content, screen < 205 ? 36 : 40);
        sessionCount.setTypeface(getResources().getFont(R.font.literata));
        sessionCount.setIncludeFontPadding(false);
        sujoodDots = text(content, 15);
        sujoodDots.setTextColor(NibrasTile.BRASS);
        sujoodDots.setLetterSpacing(.25f);
        sessionPhase = text(content, 15);
        sessionPhase.setMaxLines(2);
        sessionPhase.setTextColor(NibrasTile.CREAM);
        sessionPhase.setCompoundDrawablePadding(dp(3));
        stopAuto = button(content, "Stop", () -> stopService(new Intent(this, Session.class)));
        stopAuto.setLayoutParams(new LinearLayout.LayoutParams(dp(96), dp(48)));
        pill(stopAuto, NibrasTile.TRACK);
        stopAuto.setTextColor(NibrasTile.CREAM);
    }

    /** Shows each position to hold while calibrating, how long, and which ones are left. */
    private void buildGuide() {
        guide = new LinearLayout(this);
        guide.setOrientation(LinearLayout.VERTICAL);
        guide.setGravity(Gravity.CENTER_HORIZONTAL);
        guide.setVisibility(View.GONE);
        panel.addView(guide, new LinearLayout.LayoutParams(-1, -2));
        poseTime = text(guide, 13);
        poseTime.setTextColor(NibrasTile.BRASS);
        pose = new android.widget.ImageView(this);
        guide.addView(pose, new LinearLayout.LayoutParams(dp(62), dp(62)));
        poseName = text(guide, 22);
        poseName.setTypeface(getResources().getFont(R.font.literata));
        poseName.setIncludeFontPadding(false);
        poseName.setAccessibilityLiveRegion(View.ACCESSIBILITY_LIVE_REGION_POLITE);
        poseHow = text(guide, 12);
        // Every position and the Stop button fit on one screen, also with large text.
        float unit = getResources().getDisplayMetrics().widthPixels / 227f;
        poseTime.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 13 * unit);
        poseName.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 22 * unit);
        poseHow.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 12 * unit);
        pose.getLayoutParams().width = pose.getLayoutParams().height = Math.round(58 * unit);
        steps = metricsRow(guide);
        for (int icon : STEP_ICONS) {
            android.widget.ImageView step = new android.widget.ImageView(this);
            step.setImageResource(icon);
            step.setPadding(dp(3), dp(3), dp(3), dp(3));
            LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(dp(26), dp(26));
            size.setMargins(dp(2), 0, dp(2), 0);
            steps.addView(step, size);
        }
        steps.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
    }

    private void showGuide(double t) {
        String left = "Hold still · " + calibration.seconds(t) + " s";
        if (!left.contentEquals(poseTime.getText())) poseTime.setText(left);
        if (calibration.name().contentEquals(poseName.getText()) && guide.getVisibility() == View.VISIBLE) return;
        guide.setVisibility(View.VISIBLE);
        status.setVisibility(View.GONE);
        signal.setVisibility(View.GONE);
        pose.setImageResource(STEP_ICONS[calibration.step]);
        poseName.setText(calibration.name());
        poseHow.setText(calibration.how());
        for (int i = 0; i < steps.getChildCount(); i++) {
            android.widget.ImageView step = (android.widget.ImageView) steps.getChildAt(i);
            android.graphics.drawable.GradientDrawable mark = new android.graphics.drawable.GradientDrawable();
            mark.setCornerRadius(dp(13));
            mark.setColor(i == calibration.step ? NibrasTile.BRASS : i < calibration.step ? NibrasTile.TRACK : 0);
            step.setBackground(mark);
            step.setImageTintList(android.content.res.ColorStateList.valueOf(i == calibration.step ? NibrasTile.FOREGROUND : i < calibration.step ? NibrasTile.BRASS : NibrasTile.MUTED));
        }
    }

    private void buildPrayerSummary() {
        prayersToday = new LinearLayout(this);
        prayersToday.setOrientation(LinearLayout.VERTICAL);
        prayersToday.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.addView(prayersToday, new LinearLayout.LayoutParams(-1, -2));
        currentPrayerLabel = text(prayersToday, 14);
        currentPrayerLabel.setTextColor(NibrasTile.BRASS);
        currentPrayerLabel.setAccessibilityHeading(true);

        FrameLayout dial = new FrameLayout(this);
        prayersToday.addView(dial, new LinearLayout.LayoutParams(dp(86), dp(86)));
        dailyRings = new WatchRing(this, 1);
        dial.addView(dailyRings, new FrameLayout.LayoutParams(-1, -1));
        prayersLogged = new TextView(this);
        prayersLogged.setGravity(Gravity.CENTER);
        prayersLogged.setTextSize(21);
        prayersLogged.setTextColor(NibrasTile.CREAM);
        prayersLogged.setTypeface(getResources().getFont(R.font.literata));
        dial.addView(prayersLogged, new FrameLayout.LayoutParams(-2, -2, Gravity.CENTER));

        LinearLayout markers = metricsRow(prayersToday);
        markers.setPadding(0, 0, 0, dp(3));
        for (int i = 0; i < prayerMarks.length; i++) {
            TextView mark = text(markers, 10);
            mark.setLayoutParams(new LinearLayout.LayoutParams(0, -2, 1));
            prayerMarks[i] = mark;
        }
    }

    private void updatePrayerSummary() {
        JSONObject current = Plan.currentPrayer(this);
        String currentName = current == null ? "" : current.optString("name");
        currentPrayerLabel.setText(currentName.isEmpty() ? "Prayers today" : currentName + " · now");

        boolean[] logged = Reports.prayersToday(prefs);
        int now = java.util.Arrays.asList(Reports.PRAYERS).indexOf(currentName);
        dailyRings.showDailyPrayers(logged, now);
        int count = 0;
        for (int i = 0; i < logged.length; i++) {
            String name = Reports.PRAYERS[i];
            String shortName = "Maghrib".equals(name) ? "Magh" : name;
            TextView mark = prayerMarks[i];
            mark.setText(shortName + "\n" + (logged[i] ? "✓" : name.equals(currentName) ? "•" : "–"));
            mark.setTextColor(logged[i] ? WatchRing.prayerColor(i) : NibrasTile.MUTED);
            mark.setContentDescription(name + (logged[i] ? ", logged" : ", not logged")
                    + (name.equals(currentName) ? ", current prayer" : ""));
            if (logged[i]) count++;
        }
        prayersLogged.setText(count + "/" + logged.length);
        prayersLogged.setContentDescription(count + " of " + logged.length + " prayers logged on watch");
    }

    private static final String BETA = "The rakat counter is a beta. It can miss a rakat or count one too many. Do not rely on it for your prayer.";

    /** Says once that the counter can be wrong, before it is set up or starts by itself. */
    private boolean warned(Runnable next) {
        if (prefs.getBoolean("betaKnown", false)) return true;
        new android.app.AlertDialog.Builder(this).setTitle("Beta").setMessage(BETA)
                .setPositiveButton("I understand", (dialog, which) -> {
                    prefs.edit().putBoolean("betaKnown", true).apply();
                    next.run();
                }).show();
        return false;
    }

    private void showHelp() {
        new android.app.AlertDialog.Builder(this)
                .setTitle("Prayer help")
                .setMessage(BETA + "\n\nCalibrate on your prayer wrist. Change position at each vibration. Two pulses mean ready.\n\n"
                        + "Start in Qiyam. Rakats are counted from your movements. Review any marked uncertain.\n\n"
                        + "With the missed position alert on, three long pulses mean a ruku or sujood was not seen. The watch can be wrong, so trust what you remember.\n\n"
                        + "With Auto on, raise your hands for takbir and counting starts. Two pulses confirm it. Opening this screen also makes the watch listen for 20 minutes.\n\n"
                        + "Auto listens through each synced prayer time, or 45 min when the battery is low. It stops soon after your prayer. The 12-hour mode uses more battery.")
                .setPositiveButton("Done", null).show();
    }

    @Override protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
    }

    @Override protected void onResume() {
        super.onResume();
        Intent intent = getIntent();
        // Older launcher entries can still target the former app entry point.
        if (Intent.ACTION_MAIN.equals(intent.getAction())
                && !intent.getBooleanExtra("startSession", false)) {
            startActivity(new Intent(this, WatchHome.class));
            finish();
            return;
        }
        prefs.registerOnSharedPreferenceChangeListener(changed);
        refresh();
        updatePrayerTime.run();
        Plan.schedule(this);
        if (intent.getBooleanExtra("settings", false)) {
            intent.removeExtra("settings");
            if (!Session.running && !active) {
                settingsDialog.show();
                settingsDialog.getWindow().setLayout(-1, -1);
            }
        }
        boolean fromTile = intent.getBooleanExtra("startSession", false);
        intent.removeExtra("startSession");
        if (fromTile && !Session.running && !active) {
            if (calibrated()) beginSession(false);
            else startCalibration();
        } else if (prefs.getBoolean("auto",false)) {
            if (!prefs.getBoolean("askedMotion",false)) permissionReady();
            // First, because it needs less proof than listening that nobody asked for.
            if (opened) Plan.listenNow(this);
            Plan.armCurrent(this);
        }
        opened = false;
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
        setPositionMetric(bowTotal, bows, "Ruku");
        setPositionMetric(sujoodTotal, sujood, "Sujood");
        boolean enabled = prefs.getBoolean("auto",false);
        JSONObject row = Plan.next(this);
        String upcoming = row==null ? "Sync prayer times" : row.optString("name")+" · "+
                android.text.format.DateFormat.format("EEE HH:mm",row.optLong("at"));
        boolean pending = prefs.getLong("trial",0)>System.currentTimeMillis();
        trial.setVisibility(calibrated() && enabled && Plan.allowed(this) && !Session.running && !active ? View.VISIBLE : View.GONE);
        trial.setText(pending ? "Cancel test" : "Test in 1 min");
        missedAlert.setText(prefs.getBoolean(Session.MISSED_ALERT, false) ? "Missed position alert: on" : "Missed position alert: off");
        String blocker = Plan.autoBlocker(this);
        nextTime.setText(blocker != null && !"Off".equals(blocker) ? blocker : upcoming);
        if (enabled && blocker != null && !active) status.setText("Auto needs: " + blocker);
        auto.setText(enabled ? "Disable auto" : "Enable auto");
        boolean running = Session.running;
        allDay.setVisibility(running || active ? View.GONE : View.VISIBLE);
        String stopLabel = Session.tracing ? "Stop & save trace"
                : "Stop";
        if (!stopLabel.contentEquals(stopAuto.getContentDescription() == null ? "" : stopAuto.getContentDescription())) {
            actionLabel(stopAuto, stopLabel, R.drawable.ic_prayer_stop);
        }
        if (recordTrace != null) {
            recordTrace.setVisibility(!running && !active && prefs.contains("pose22") ? View.VISIBLE : View.GONE);
            String traceMessage = prefs.getString(Session.TRACE_STATUS, "");
            traceStatus.setText(traceMessage);
            traceStatus.setVisibility(!running && !active && !traceMessage.isEmpty() ? View.VISIBLE : View.GONE);
        }
        CounterSnapshot snapshot = new CounterSnapshot(prefs, running);
        panel.setKeepScreenOn(active || snapshot.live);
        String title = prefs.getString("sessionTitle", "");
        boolean showSession = !active && (running || !prefs.getBoolean("showDial", false)) && !title.isEmpty();
        sessionFace.setVisibility(showSession ? View.VISIBLE : View.GONE);
        boolean plain = running || active;
        // Nothing but the count is on the screen while someone prays.
        if (plain) scroll.setBackgroundColor(NibrasTile.INK);
        else if (!skyShown) Sky.behind(scroll, Sky.READ);
        skyShown = !plain;
        prayersToday.setVisibility(running || active ? View.GONE : View.VISIBLE);
        if (prayersToday.getVisibility() == View.VISIBLE) updatePrayerSummary();
        boolean armed = snapshot.armed;
        String prayer = prefs.getString("sessionPrayer", "");
        String sessionLabel = prayer.isEmpty() || prayer.equals(title) ? title : prayer + " · " + title;
        sessionHeading.setText(running ? sessionLabel.replace(" · Fard", "") + " · est. rakats" : "Last · " + sessionLabel);
        int detected = prefs.getInt("sessionRakats", 0);
        int target = prefs.getInt(Session.RAKAT_TARGET, 0);
        if (target > 0) {
            sessionRing.setProgress(detected, target, target);
            sessionCount.setText(detected + " / " + target);
            sessionCount.setContentDescription(detected + " of " + target + " estimated rakats");
        } else {
            sessionRing.setProgress(running ? prefs.getInt("progress", 0) : 0, 6, 6);
            sessionCount.setText(Integer.toString(detected));
            sessionCount.setContentDescription(detected + " estimated rakats");
        }
        updateSessionPositions();
        String phase = prefs.getString("sessionPhase", "");
        if (!running && phase.equals("Review estimate")) phase = "Tap for details";
        int extra = prefs.getInt("sessionExtra",0);
        int uncertain = prefs.getInt("sessionUncertain",0);
        String next = prefs.getString("sessionNext", "");
        String after = next.isEmpty() || next.equals(phase) ? "" : "Next: " + next;
        String cue = armed && "Ruku".equals(next) ? "Raise your hands for takbir" : phase;
        String warning = extra > 0 ? "+" + extra + " Sujood" : "";
        String missed = prefs.getString("sessionMissed", "");
        if (running && !missed.isEmpty()) warning += (warning.isEmpty() ? "" : " · ") + missed + " missed?";
        else if (uncertain > 0) warning += (warning.isEmpty() ? "" : " · ") + uncertain + " uncertain";
        String below = !warning.isEmpty() ? warning : armed || !running ? "" : after;
        android.text.SpannableString shown = new android.text.SpannableString(
                below.isEmpty() ? cue : cue + "\n" + below);
        int second = shown.toString().indexOf('\n');
        if (second > 0) shown.setSpan(new android.text.style.RelativeSizeSpan(.8f), second, shown.length(), 0);
        sessionPhase.setText(shown);
        showPosition(running ? phase : "");
        prayerTools.setVisibility(running || active ? View.GONE : View.VISIBLE);
        if (running && settingsDialog.isShowing()) settingsDialog.dismiss();
        String result = prefs.getString("last", "");
        last.setText(result);
        last.setVisibility(title.isEmpty() && !result.isEmpty() && !active ? View.VISIBLE : View.GONE);
        stopAuto.setVisibility(running ? View.VISIBLE : View.GONE);
        auto.setVisibility(running || active ? View.GONE : View.VISIBLE);
        nextTime.setVisibility(running || active ? View.GONE : View.VISIBLE);
        int visibility = Session.running ? View.GONE : View.VISIBLE;
        for (View view : new View[]{manualRow,action,status}) view.setVisibility(visibility);
        signal.setVisibility(active ? View.VISIBLE : View.GONE);
        totals.setVisibility(View.GONE);
        train.setText(calibrated() || prefs.contains("pose22") ? "Recalibrate" : "Calibrate");

        if (showSession && running && !liveShown) scroll.post(() -> scroll.smoothScrollTo(0, sessionFace.getTop()));
        liveShown = showSession && running;

    }

    private static int positionIcon(String phase) {
        if (phase.contains("Ruku")) return R.drawable.ic_bow;
        if (phase.contains("ujood")) return R.drawable.ic_sujood;
        if (phase.startsWith("Jalsah") || phase.startsWith("Tashahhud")) return R.drawable.ic_sitting;
        return R.drawable.ic_qiyam;
    }

    private void showPosition(String phase) {
        android.graphics.drawable.Drawable icon = phase.isEmpty() ? null : getDrawable(positionIcon(phase)).mutate();
        if (icon != null) {
            icon.setBounds(0, 0, dp(26), dp(26));
            icon.setTint(NibrasTile.BRASS);
        }
        sessionPhase.setCompoundDrawables(null, icon, null, null);
    }

    private void stylePosition(TextView metric, boolean highlighted) {
        android.graphics.drawable.GradientDrawable background = new android.graphics.drawable.GradientDrawable();
        background.setColor(highlighted ? NibrasTile.COPPER : NibrasTile.TRACK);
        background.setCornerRadius(dp(11));
        metric.setBackground(background);
        metric.setTextColor(highlighted ? NibrasTile.FOREGROUND : NibrasTile.CREAM);
        metric.getCompoundDrawables()[1].mutate().setTint(highlighted ? NibrasTile.FOREGROUND : NibrasTile.BRASS);
    }

    private void updateSessionPositions() {
        int bowed = prefs.getInt("sessionBows", 0), down = prefs.getInt("sessionSujood", 0);
        int stage = Session.running ? prefs.getInt("progress", 0) : 0;
        int inRakat = stage >= 5 ? 2 : stage >= 3 ? 1 : 0;
        sujoodDots.setText(!Session.running ? bowed + " ruku · " + down + " sujood"
                : inRakat == 0 ? "○○" : inRakat == 1 ? "●○" : "●●");
        sujoodDots.setTextSize(Session.running ? 15 : 12);
        sujoodDots.setLetterSpacing(Session.running ? .25f : 0);
        sujoodDots.setContentDescription(inRakat + " of 2 sujood in this rakat");
    }

    private LinearLayout metricsRow(LinearLayout parent) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        row.setPadding(0, dp(5), 0, dp(6));
        parent.addView(row, new LinearLayout.LayoutParams(-1, -2));
        return row;
    }

    private TextView positionMetric(LinearLayout row, int icon) {
        TextView metric = text(row, 10);
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(0, -2, 1);
        size.setMargins(dp(1), 0, dp(1), 0);
        metric.setLayoutParams(size);
        metric.setPadding(0, dp(3), 0, dp(3));
        metric.setIncludeFontPadding(false);
        android.graphics.drawable.Drawable artwork = getDrawable(icon);
        artwork.setBounds(0, 0, dp(20), dp(20));
        metric.setCompoundDrawables(null, artwork, null, null);
        metric.setCompoundDrawablePadding(dp(2));
        stylePosition(metric, false);
        return metric;
    }

    private static void setPositionMetric(TextView metric, int count, String name) {
        metric.setText((count < 0 ? "—" : Integer.toString(count)) + "\n" + name);
        metric.setContentDescription(count < 0 ? name + " unavailable" : count + " detected " + name);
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
        if (code != 17 && code != 18) return;
        Intent pending = pendingSession;
        pendingSession = null;
        if (code == 18) {
            if (pending != null) launchSession(pending);
            return;
        }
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
        if(!warned(this::toggle)) return;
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
        setPositionMetric(bowTotal, bows, "Ruku");
        setPositionMetric(sujoodTotal, sujood, "Sujood");
        prefs.edit().putInt("bows", bows).putInt("sujood", sujood).apply();
    }

    private boolean calibrated() { return Session.calibrated(prefs); }

    private void stop(String message) {
        active = false;
        manual = false;
        guide.setVisibility(View.GONE);
        if (motion != null) motion.stop();
        panel.removeCallbacks(watchdog);
        panel.setKeepScreenOn(false);
        signal.setText(KINDS[type] + " · Off");
        status.setText(message);
        if (calibrated()) actionLabel(action, "Start prayer", R.drawable.ic_prayer_start);
        else actionLabel(action, prefs.contains("pose22") ? "Recalibrate" : "Calibrate", R.drawable.ic_prayer_settings);
        refresh();
    }

    private void startCalibration() {
        if(Session.running || !warned(this::startCalibration)) return;
        motion = new MotionInput(manager, this::sample);
        if (!motion.start()) {
            if (settingsDialog.isShowing()) nextTime.setText("Sensor unavailable");
            else stop("Sensor unavailable");
            return;
        }
        settingsDialog.dismiss();
        active = true;
        TasbeehService.yieldToPrayer();
        manual = true;
        panel.setKeepScreenOn(true);
        trial.setVisibility(View.GONE);
        allDay.setVisibility(View.GONE);
        if (recordTrace != null) {
            recordTrace.setVisibility(View.GONE);
            traceStatus.setVisibility(View.GONE);
        }
        sessionFace.setVisibility(View.GONE);
        prayersToday.setVisibility(View.GONE);
        totals.setVisibility(View.GONE);
        last.setVisibility(View.GONE);
        prayerTools.setVisibility(View.GONE);
        scroll.scrollTo(0,0);
        actionLabel(action, "Stop", R.drawable.ic_prayer_stop);
        signal.setVisibility(View.VISIBLE);
        auto.setVisibility(View.GONE);
        nextTime.setVisibility(View.GONE);
        signal.setText("Connecting…");
        lastSample = SystemClock.elapsedRealtime();
        panel.postDelayed(watchdog, 1000);
        calibration = new Calibration(lastSample/1000.0);

        scroll.setBackgroundColor(NibrasTile.INK);
        skyShown = false;
        showGuide(lastSample/1000.0);
    }

    @Override protected void onDestroy() {
        if (settingsDialog != null) settingsDialog.dismiss();
        super.onDestroy();
    }

    @Override protected void onPause() {
        prefs.unregisterOnSharedPreferenceChangeListener(changed);
        panel.removeCallbacks(updatePrayerTime);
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
            calibration.sample(moving ? null : v, motion.altitude(t), t);
            if (calibration.error != null) {
                stop(calibration.error);
                vibrate(3);
                return;
            }
            if (calibration.complete()) {
                SharedPreferences.Editor editor = prefs.edit();
                for (int i = 0; i < Pair.POSE_COUNT; i++) {
                    for (int j = 0; j < 3; j++)
                        editor.putFloat("pose"+i+j, (float)calibration.poses[i][j]);
                    String heightKey = "poseHeight" + i;
                    if (Double.isFinite(calibration.heightDrops[i]))
                        editor.putFloat(heightKey, (float) calibration.heightDrops[i]);
                    else editor.remove(heightKey);
                }
                editor.putInt(Calibration.VERSION_KEY, Calibration.VERSION).apply();
                stop("Ready · return to Qiyam");
                Plan.schedule(this);
                // Offer automatic counting once. Turning it off later is remembered.
                if (!prefs.contains("auto") && Plan.next(this) != null) toggle();
                CounterSnapshot.refresh(this);
                vibrate(2);
                return;
            }
            if (previous != calibration.step) vibrate(1);
            showGuide(t);
            return;
        }
    }
    private void launchSession(Intent intent) {
        if (!permissionReady()) {
            pendingSession = intent;
            return;
        }
        // The counter runs without this, but then nothing shows on the watch that it is running.
        if (Build.VERSION.SDK_INT >= 33 && !prefs.getBoolean("askedNotice", false)
                && checkSelfPermission(android.Manifest.permission.POST_NOTIFICATIONS)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) {
            prefs.edit().putBoolean("askedNotice", true).apply();
            pendingSession = intent;
            requestPermissions(new String[]{android.Manifest.permission.POST_NOTIFICATIONS}, 18);
            return;
        }
        try {
            startForegroundService(intent);
        } catch (IllegalStateException | SecurityException denied) {
            android.widget.Toast.makeText(this, "Could not start detection. Check watch permissions and retry.",
                    android.widget.Toast.LENGTH_LONG).show();
        }
    }
    private void beginSession(boolean trace) {
        if (trace) {
            launchSession(new Intent(this, Session.class).putExtra("name", "Motion trace")
                    .putExtra("manual", true).putExtra(Session.TRACE_EXTRA, true));
            return;
        }
        // Counting starts at once. The time of day gives the prayer, and its type is chosen in Settings.
        JSONObject current = Plan.currentPrayer(this);
        Intent session = new Intent(this, Session.class).putExtra("name", KINDS[type]).putExtra("manual", true);
        if (current != null) session.putExtra("prayer", current.optString("name"));
        launchSession(session);
    }
}
