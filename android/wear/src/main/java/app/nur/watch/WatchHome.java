package app.nur.watch;

import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.res.ColorStateList;
import android.graphics.drawable.Drawable;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Bundle;
import android.text.format.DateFormat;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONObject;

/** One glance for the prayer, one tap to start, and everything else one scroll away. */
public class WatchHome extends Activity {
    private TextView prayer, time, start, auto;
    private final TextView[] times = new TextView[5];
    private LinearLayout today;
    private ScrollView scroll;
    private FrameLayout face;
    private String sky = "";
    private SharedPreferences prefs;
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            refresh();
            scroll.postDelayed(this, 60_000 - System.currentTimeMillis() % 60_000);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = Plan.store(this);
        int width = getResources().getDisplayMetrics().widthPixels;
        int height = getResources().getDisplayMetrics().heightPixels;
        scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER_HORIZONTAL);
        scroll.addView(page);

        face = new FrameLayout(this);
        page.addView(face, new LinearLayout.LayoutParams(-1, height));
        // The words stand above the horizon of the ring, and what to do below it.
        LinearLayout above = half(face, width, Gravity.BOTTOM), center = half(face, width, Gravity.TOP);
        // The ring is a picture, so its words keep to its size. The card below has the times in large text.
        float unit = width / 227f;
        above.setPadding(0, 0, 0, Math.round(25 * unit));
        center.setPadding(0, Math.round(22 * unit), 0, 0);
        prayer = label(above, 25, NibrasTile.CREAM, R.font.literata);
        prayer.setIncludeFontPadding(false);
        prayer.setMaxLines(1);
        prayer.setAccessibilityHeading(true);
        time = label(center, 15, NibrasTile.BRASS, R.font.figtree);
        prayer.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 25 * unit);
        time.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 15 * unit);
        start = label(center, 15, NibrasTile.FOREGROUND, R.font.figtree);
        start.setGravity(Gravity.CENTER);
        start.setTextSize(android.util.TypedValue.COMPLEX_UNIT_PX, 15 * unit);
        // Lower than its touch area, so that it stays inside the ring.
        start.setBackground(new android.graphics.drawable.InsetDrawable(surface(NibrasTile.COPPER, 18), 0, dp(6), 0, dp(6)));
        start.setOnClickListener(view -> startActivity(new Intent(this, Counter.class)
                .putExtra("startSession", !Session.running)));
        LinearLayout.LayoutParams pill = new LinearLayout.LayoutParams(Math.round(96 * unit), dp(48));
        start.setLayoutParams(pill);

        today = new LinearLayout(this);
        today.setOrientation(LinearLayout.VERTICAL);
        today.setPadding(dp(18), dp(10), dp(18), dp(10));
        today.setBackground(surface(CARD, 26));
        for (int i = 0; i < 5; i++) {
            times[i] = label(today, 14, NibrasTile.CREAM, R.font.figtree);
            times[i].setPadding(0, dp(3), 0, dp(3));
        }
        page.addView(today, card(width, .82f));

        auto = wide(page, "Auto count", R.drawable.ic_prayer_start,
                new Intent(this, Counter.class).putExtra("settings", true));
        LinearLayout first = pair(page), second = pair(page);
        round(first, "Tasbeeh", R.drawable.ic_tile_tasbeeh, new Intent(this, Tasbeeh.class));
        round(first, "Counter", R.drawable.ic_tile_prayer, new Intent(this, Counter.class));
        round(second, "Ayah", R.drawable.ic_tile_ayah,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Ayah"));
        round(second, "Fact", R.drawable.ic_tile_fact,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Fact"));
        wide(page, "Prayer history", R.drawable.ic_prayer_history, new Intent(this, PrayerHistory.class));
        page.addView(new View(this), new LinearLayout.LayoutParams(1, dp(44)));
        setContentView(scroll);
        scroll.requestFocus();
    }

    private LinearLayout half(FrameLayout face, int width, int edge) {
        LinearLayout half = new LinearLayout(this);
        half.setOrientation(LinearLayout.VERTICAL);
        half.setGravity(Gravity.CENTER_HORIZONTAL | edge);
        int height = getResources().getDisplayMetrics().heightPixels;
        face.addView(half, new FrameLayout.LayoutParams(Math.round(width * .66f), height / 2, Gravity.CENTER_HORIZONTAL | (edge == Gravity.BOTTOM ? Gravity.TOP : Gravity.BOTTOM)));
        return half;
    }

    private void refresh() {
        String version = Sky.version(this);
        if (!sky.equals(version)) {
            Sky.behind(scroll, Sky.GLANCE);
            Sky.rimBehind(face);
        }
        sky = version;
        String[] words = NibrasTile.words(this);
        prayer.setText(words[0]);
        time.setText(Session.running ? prefs.getInt("sessionBows", 0) > 0 ? "Counting" : "Listening" : words[1]);
        start.setText(Session.running ? "Open" : Session.calibrated(prefs) ? "Start" : "Set up");
        JSONObject current = Plan.currentPrayer(this);
        int now = current == null ? -1 : Sky.index(current.optString("name"));
        boolean[] logged = Reports.prayersToday(prefs);
        long[] at = Sky.times(this);
        today.setVisibility(at[0] == 0 || at[4] == 0 ? View.GONE : View.VISIBLE);
        for (int i = 0; i < times.length; i++) {
            String name = Reports.PRAYERS[i], hour = clock(at[i]);
            // The time stands at the other end of the line, with a tick once the watch has recorded the prayer.
            android.text.SpannableString line = new android.text.SpannableString(name + (logged[i] ? "  \u2713" : "") + "\t" + hour);
            int end = Math.round(getResources().getDisplayMetrics().widthPixels * .82f) - dp(36);
            line.setSpan(new android.text.style.TabStopSpan.Standard(end - (int) Math.ceil(times[i].getPaint().measureText(hour))),
                    0, line.length(), android.text.Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            times[i].setGravity(Gravity.START);
            times[i].setText(line);
            times[i].setTextColor(i == now ? NibrasTile.BRASS : NibrasTile.CREAM);
            times[i].setContentDescription(name + " " + hour + (i == now ? ", now" : "") + (logged[i] ? ", recorded" : ""));
        }
        String blocker = Plan.autoBlocker(this);
        auto.setText("Auto count\n" + (blocker == null ? "On" : blocker));
    }

    private String clock(long at) {
        return DateFormat.getTimeFormat(this).format(new java.util.Date(at));
    }

    @Override protected void onResume() {
        super.onResume();
        Plan.schedule(this);
        Plan.armCurrent(this);
        tick.run();
    }

    @Override protected void onPause() {
        scroll.removeCallbacks(tick);
        super.onPause();
    }

    private TextView label(LinearLayout parent, int size, int color, int font) {
        TextView label = new TextView(this);
        label.setTextSize(size);
        label.setTextColor(color);
        label.setGravity(Gravity.CENTER);
        label.setTypeface(getResources().getFont(font));
        parent.addView(label, new LinearLayout.LayoutParams(-1, -2));
        return label;
    }

    private RippleDrawable surface(int color, int radius) {
        GradientDrawable shape = new GradientDrawable();
        shape.setColor(color);
        shape.setCornerRadius(dp(radius));
        return new RippleDrawable(ColorStateList.valueOf(0x35ffffff), shape, null);
    }

    private static final int CARD = 0xd91d2139;

    private LinearLayout.LayoutParams card(int width, float share) {
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(Math.round(width * share), -2);
        size.setMargins(0, 0, 0, dp(6));
        return size;
    }

    private TextView wide(LinearLayout page, String title, int icon, Intent target) {
        TextView row = label(page, 15, NibrasTile.CREAM, R.font.figtree);
        row.setText(title);
        row.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        row.setMinHeight(dp(52));
        row.setPadding(dp(18), dp(6), dp(12), dp(6));
        row.setBackground(surface(CARD, 26));
        row.setCompoundDrawables(artwork(icon), null, null, null);
        row.setCompoundDrawablePadding(dp(12));
        row.setOnClickListener(view -> startActivity(target));
        row.setLayoutParams(card(getResources().getDisplayMetrics().widthPixels, .82f));
        return row;
    }

    private LinearLayout pair(LinearLayout page) {
        LinearLayout row = new LinearLayout(this);
        page.addView(row, card(getResources().getDisplayMetrics().widthPixels, .82f));
        return row;
    }

    private void round(LinearLayout row, String title, int icon, Intent target) {
        TextView button = label(row, 14, NibrasTile.CREAM, R.font.figtree);
        button.setText(title);
        button.setPadding(0, dp(13), 0, dp(11));
        button.setBackground(surface(CARD, 26));
        button.setCompoundDrawables(null, artwork(icon), null, null);
        button.setCompoundDrawablePadding(dp(4));
        button.setOnClickListener(view -> startActivity(target));
        LinearLayout.LayoutParams half = new LinearLayout.LayoutParams(0, -2, 1);
        if (row.getChildCount() > 1) half.setMarginStart(dp(6));
        button.setLayoutParams(half);
    }

    private Drawable artwork(int icon) {
        Drawable artwork = getDrawable(icon).mutate();
        artwork.setBounds(0, 0, dp(22), dp(22));
        artwork.setTint(NibrasTile.BRASS);
        return artwork;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
