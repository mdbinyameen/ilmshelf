package app.nur.watch;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.database.sqlite.SQLiteException;
import android.os.Bundle;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.widget.CursorAdapter;
import android.widget.LinearLayout;
import android.widget.ListView;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.text.NumberFormat;
import java.util.Date;

public class PrayerHistory extends Activity {
    private static final String SESSION_ID = "sessionId";
    static final String NEWEST = "newest";
    private static final String[] POSITIONS = {
            "Qiyam", "Ruku", "Iʿtidal", "First sujood",
            "Jalsah", "Second or extra sujood", "Sitting or rising after sujood"
    };
    private static final int[] ICONS = {R.drawable.ic_qiyam, R.drawable.ic_bow, R.drawable.ic_itidal, R.drawable.ic_sujood,
            R.drawable.ic_sitting, R.drawable.ic_sujood, R.drawable.ic_sitting};
    private PrayerHistoryStore store;
    private CursorAdapter sessions;
    private TextView empty;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        store = new PrayerHistoryStore(this);
        try {
            store.importRecent(this, true);
            long rowId = getIntent().getBooleanExtra(NEWEST, false) ? store.newest() : getIntent().getLongExtra(SESSION_ID, -1);
            if (rowId == -1) showHistory();
            else showSession(rowId);
        } catch (SQLiteException error) {
            android.util.Log.w("IlmShelf", "Could not open prayer history", error);
            setContentView(message("Prayer history unavailable"));
        }
    }

    private void showHistory() {
        ListView list = new ListView(this);
        Sky.behind(list, Sky.READ);
        list.setPadding(horizontalInset(), dp(16), horizontalInset(), dp(38));
        list.setClipToPadding(false);
        list.setDividerHeight(dp(1));
        list.setVerticalScrollBarEnabled(false);
        list.addHeaderView(heading("Prayer history"), null, false);
        empty = message("No sessions yet");
        list.addFooterView(empty, null, false);
        sessions = new CursorAdapter(this, null, 0) {
            @Override public View newView(Context context, Cursor cursor, ViewGroup parent) {
                LinearLayout row = column();
                row.setPadding(dp(5), dp(7), dp(5), dp(7));
                row.setMinimumHeight(dp(54));
                row.addView(label("", 14, NibrasTile.CREAM));
                row.addView(label("", 11, NibrasTile.MUTED));
                return row;
            }

            @Override public void bindView(View view, Context context, Cursor cursor) {
                LinearLayout row = (LinearLayout) view;
                JSONObject report = parse(cursor.getString(1));
                ((TextView) row.getChildAt(0)).setText(title(report));
                ((TextView) row.getChildAt(1)).setText(date(report) + " · " + rakats(report));
            }
        };
        list.setAdapter(sessions);
        list.setOnItemClickListener((parent, view, position, id) ->
                startActivity(new Intent(this, PrayerHistory.class).putExtra(SESSION_ID, id)));
        setContentView(list);
    }

    @Override protected void onResume() {
        super.onResume();
        if (sessions == null) return;
        try {
            Cursor cursor = store.sessions();
            sessions.changeCursor(cursor);
            empty.setVisibility(sessions.getCount() == 0 ? View.VISIBLE : View.GONE);
        } catch (SQLiteException error) {
            sessions.changeCursor(null);
            empty.setText("Prayer history unavailable");
            empty.setVisibility(View.VISIBLE);
            android.util.Log.w("IlmShelf", "Could not load prayer history", error);
        }
    }

    private void showSession(long rowId) {
        JSONObject report = parse(store.payload(rowId));
        ScrollView scroll = new ScrollView(this);
        scroll.setVerticalScrollBarEnabled(false);
        Sky.behind(scroll, Sky.READ);
        LinearLayout panel = column();
        panel.setPadding(horizontalInset(), dp(29), horizontalInset(), dp(42));
        scroll.addView(panel);
        setContentView(scroll);
        if (report.length() == 0) {
            panel.addView(message("Session unavailable"));
            return;
        }

        panel.addView(heading(title(report)));
        panel.addView(label(date(report), 12, NibrasTile.MUTED));
        TextView total = label(duration(report.optDouble("seconds", -1)), 29, NibrasTile.CREAM);
        total.setTypeface(getResources().getFont(R.font.literata));
        total.setPadding(0, dp(8), 0, 0);
        panel.addView(total);
        panel.addView(label("Total time · " + rakats(report), 11, NibrasTile.MUTED));
        if (report.optBoolean("interrupted")) panel.addView(label("Interrupted", 11, NibrasTile.BRASS));
        JSONArray entered = report.optJSONArray("times");
        LinearLayout counts = new LinearLayout(this);
        counts.setPadding(0, dp(12), 0, dp(4));
        count(counts, "Qiyam", R.drawable.ic_qiyam, entered == null ? -1 : entered.optInt(0));
        count(counts, "Ruku", R.drawable.ic_bow, report.optInt("bows", -1));
        count(counts, "Sujood", R.drawable.ic_sujood, report.optInt("sujood", -1));
        panel.addView(counts, new LinearLayout.LayoutParams(-1, -2));
        int extra = report.optInt("extraSujood"), unsure = report.optInt("uncertainRakats");
        if (extra > 0) panel.addView(label(extra + " extra sujood", 11, NibrasTile.BRASS));
        if (unsure > 0) panel.addView(label(unsure + (unsure == 1 ? " rakat" : " rakats") + " to check", 11, NibrasTile.BRASS));
        TextView section = heading("Positions");
        section.setPadding(0, dp(14), 0, dp(5));
        panel.addView(section);
        JSONArray times = report.optJSONArray("positions");
        if (times == null || times.length() == 0) {
            panel.addView(message("Position times unavailable"));
            return;
        }
        for (int i = 0; i < POSITIONS.length; i++) {
            LinearLayout row = new LinearLayout(this);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(0, dp(6), 0, dp(6));
            android.widget.ImageView icon = new android.widget.ImageView(this);
            icon.setImageResource(ICONS[i]);
            row.addView(icon, new LinearLayout.LayoutParams(dp(22), dp(22)));
            TextView position = label(POSITIONS[i], 12, NibrasTile.CREAM);
            position.setPadding(dp(6), 0, 0, 0);
            position.setGravity(Gravity.START);
            row.addView(position, new LinearLayout.LayoutParams(0, -2, 1));
            // Prayers saved before 2.0.2 have no numbers.
            if (entered != null) {
                TextView number = label(entered.optInt(i) + "×", 14, NibrasTile.CREAM);
                number.setPadding(dp(5), 0, dp(3), 0);
                row.addView(number);
            }
            double seconds = times.optDouble(i, -1);
            TextView time = label(duration(seconds), 12, NibrasTile.BRASS);
            time.setPadding(dp(5), 0, 0, 0);
            row.addView(time);
            panel.addView(row, new LinearLayout.LayoutParams(-1, -2));
        }
        TextView note = label("Times are estimated. Movement can leave some time unassigned.", 11, NibrasTile.MUTED);
        note.setPadding(0, dp(10), 0, 0);
        panel.addView(note);
    }

    /** How many times one position was seen. A dash for prayers saved before it was kept. */
    private void count(LinearLayout row, String name, int icon, int times) {
        LinearLayout cell = column();
        android.widget.ImageView picture = new android.widget.ImageView(this);
        picture.setImageResource(icon);
        cell.addView(picture, new LinearLayout.LayoutParams(dp(26), dp(26)));
        cell.addView(label(times < 0 ? "—" : Integer.toString(times), 20, NibrasTile.CREAM));
        cell.addView(label(name, 11, NibrasTile.MUTED));
        row.addView(cell, new LinearLayout.LayoutParams(0, -2, 1));
    }

    private static JSONObject parse(String payload) {
        if (payload != null) {
            try {
                return new JSONObject(payload);
            } catch (JSONException ignored) { }
        }
        return new JSONObject();
    }

    private static String title(JSONObject report) {
        String prayer = report.optString("prayer", "");
        String kind = report.optString("name", "");
        if (prayer.isEmpty()) return kind.isEmpty() ? "Prayer session" : kind;
        return kind.isEmpty() || kind.equalsIgnoreCase(prayer) ? prayer : prayer + " · " + kind;
    }

    private String date(JSONObject report) {
        long timestamp = report.optLong("start");
        if (timestamp <= 0) return "Date unavailable";
        Date date = new Date(timestamp);
        return android.text.format.DateFormat.getMediumDateFormat(this).format(date)
                + " · " + android.text.format.DateFormat.getTimeFormat(this).format(date);
    }

    private static String rakats(JSONObject report) {
        int count = report.optInt("rakats");
        return count + (count == 1 ? " rakat" : " rakats");
    }

    private static String duration(double seconds) {
        if (!Double.isFinite(seconds) || seconds < 0) return "—";
        NumberFormat format = NumberFormat.getNumberInstance();
        format.setMaximumFractionDigits(1);
        long tenths = Math.round(seconds * 10);
        long minutes = tenths / 600;
        String remainder = format.format((tenths % 600) / 10.0) + " s";
        return minutes == 0 ? remainder : minutes + " m " + remainder;
    }

    private LinearLayout column() {
        LinearLayout layout = new LinearLayout(this);
        layout.setOrientation(LinearLayout.VERTICAL);
        layout.setGravity(Gravity.CENTER_HORIZONTAL);
        return layout;
    }

    private TextView heading(String title) {
        TextView heading = label(title, 16, NibrasTile.BRASS);
        heading.setAccessibilityHeading(true);
        return heading;
    }

    private TextView message(String message) {
        TextView text = label(message, 13, NibrasTile.MUTED);
        text.setPadding(dp(16), dp(12), dp(16), dp(12));
        return text;
    }

    private TextView label(String value, int size, int color) {
        TextView text = new TextView(this);
        text.setGravity(Gravity.CENTER);
        text.setText(value);
        text.setTextSize(size);
        text.setTextColor(color);
        text.setTypeface(getResources().getFont(R.font.figtree));
        return text;
    }

    private int horizontalInset() {
        return dp(getResources().getConfiguration().screenWidthDp / 8);
    }

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }

    @Override protected void onDestroy() {
        if (sessions != null) sessions.changeCursor(null);
        if (store != null) store.close();
        super.onDestroy();
    }
}
