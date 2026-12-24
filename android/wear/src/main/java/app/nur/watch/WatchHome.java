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
    private TextView when, prayer, time, start, auto;
    private WatchRing ring;
    private SharedPreferences prefs;
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            refresh();
            ring.postDelayed(this, 60_000 - System.currentTimeMillis() % 60_000);
        }
    };

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        prefs = Plan.store(this);
        int width = getResources().getDisplayMetrics().widthPixels;
        int height = getResources().getDisplayMetrics().heightPixels;
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(NibrasTile.INK);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout page = new LinearLayout(this);
        page.setOrientation(LinearLayout.VERTICAL);
        page.setGravity(Gravity.CENTER_HORIZONTAL);
        scroll.addView(page);

        FrameLayout face = new FrameLayout(this);
        page.addView(face, new LinearLayout.LayoutParams(-1, height));
        ring = new WatchRing(this, 5);
        int edge = Math.min(width, height) - dp(4);
        face.addView(ring, new FrameLayout.LayoutParams(edge, edge, Gravity.CENTER));
        LinearLayout center = new LinearLayout(this);
        center.setOrientation(LinearLayout.VERTICAL);
        center.setGravity(Gravity.CENTER_HORIZONTAL);
        face.addView(center, new FrameLayout.LayoutParams(Math.round(width * .7f), -2, Gravity.CENTER));
        when = label(center, 13, NibrasTile.MUTED, R.font.dm_sans);
        prayer = label(center, 34, NibrasTile.CREAM, R.font.source_serif);
        prayer.setIncludeFontPadding(false);
        prayer.setAccessibilityHeading(true);
        time = label(center, 14, NibrasTile.BRASS, R.font.dm_sans);
        start = label(center, 15, NibrasTile.FOREGROUND, R.font.dm_sans);
        start.setGravity(Gravity.CENTER);
        start.setBackground(surface(NibrasTile.COPPER, 24));
        start.setOnClickListener(view -> startActivity(new Intent(this, Counter.class)
                .putExtra("startSession", !Session.running)));
        LinearLayout.LayoutParams pill = new LinearLayout.LayoutParams(dp(112), dp(48));
        pill.setMargins(0, dp(9), 0, 0);
        start.setLayoutParams(pill);

        auto = row(page, "Auto count", R.drawable.ic_prayer_start,
                new Intent(this, Counter.class).putExtra("settings", true));
        row(page, "Tasbeeh", R.drawable.ic_tile_tasbeeh, new Intent(this, Tasbeeh.class));
        row(page, "Daily ayah", R.drawable.ic_tile_ayah,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Ayah"));
        row(page, "Today’s fact", R.drawable.ic_tile_fact,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Fact"));
        row(page, "Prayer history", R.drawable.ic_prayer_history, new Intent(this, PrayerHistory.class));
        row(page, "Prayer counter", R.drawable.ic_tile_prayer, new Intent(this, Counter.class));
        page.addView(new View(this), new LinearLayout.LayoutParams(1, dp(44)));
        setContentView(scroll);
        scroll.requestFocus();
    }

    private void refresh() {
        JSONObject current = Plan.currentPrayer(this);
        JSONObject next = Plan.next(this);
        JSONObject shown = current != null ? current : next;
        when.setText(Session.running ? prefs.getInt("sessionBows", 0) > 0 ? "Counting" : "Listening" : current != null ? "Now" : next != null ? "Next" : "Welcome to");
        prayer.setText(shown == null ? "IlmShelf" : shown.optString("name"));
        if (current != null && next != null)
            time.setText(next.optString("name") + " " + clock(next.optLong("startsAt", next.optLong("at"))));
        else time.setText(next == null ? "Send times from phone" : clock(next.optLong("startsAt", next.optLong("at"))));
        start.setText(Session.running ? "Open" : Session.calibrated(prefs) ? "Start" : "Set up");
        boolean[] logged = Reports.prayersToday(prefs);
        int now = -1, count = 0;
        for (int i = 0; i < logged.length; i++) {
            if (logged[i]) count++;
            if (current != null && Reports.PRAYERS[i].equals(current.optString("name"))) now = i;
        }
        ring.showDailyPrayers(logged, now);
        ring.setContentDescription(count + " of 5 prayers recorded today");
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
        ring.removeCallbacks(tick);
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

    private TextView row(LinearLayout page, String title, int icon, Intent target) {
        TextView row = label(page, 15, NibrasTile.CREAM, R.font.dm_sans);
        row.setText(title);
        row.setGravity(Gravity.CENTER_VERTICAL | Gravity.START);
        row.setMinHeight(dp(52));
        row.setPadding(dp(16), dp(6), dp(12), dp(6));
        row.setBackground(surface(NibrasTile.SURFACE, 26));
        Drawable artwork = getDrawable(icon).mutate();
        artwork.setBounds(0, 0, dp(22), dp(22));
        artwork.setTint(NibrasTile.BRASS);
        row.setCompoundDrawables(artwork, null, null, null);
        row.setCompoundDrawablePadding(dp(12));
        row.setOnClickListener(view -> startActivity(target));
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(
                Math.round(getResources().getDisplayMetrics().widthPixels * .82f), -2);
        size.setMargins(0, 0, 0, dp(5));
        row.setLayoutParams(size);
        return row;
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
