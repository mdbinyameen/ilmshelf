package app.nur.watch;

import android.app.Activity;
import android.content.Intent;
import android.widget.Button;
import android.os.Bundle;
import android.view.View;
import android.view.Gravity;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;

public class Readings extends Activity {
    static final String EXTRA_SECTION = "section";
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        boolean ayah = "Ayah".equals(getIntent().getStringExtra(EXTRA_SECTION));
        scroll.setBackgroundColor(ayah ? NibrasTile.OLIVE : NibrasTile.INK);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER);
        int inset = getResources().getConfiguration().screenWidthDp / 8;
        panel.setPadding(dp(inset), dp(26), dp(inset), dp(26));
        scroll.addView(panel);
        setContentView(scroll);
        showReadings(panel);
    }

    private void showReadings(LinearLayout panel) {
        android.content.SharedPreferences prefs = Plan.store(this);
        JSONArray cards = Daily.cards(prefs);
        String requested = getIntent().getStringExtra(EXTRA_SECTION);
        String[] labels = {"Ayah", "Hadith summary", "Fact"};
        String[] titles = {"Daily ayah", "Daily hadith", "Today’s fact"};
        for (int i = 0; i < labels.length; i++) {
            if (labels[i].equals(requested)) {
                section(panel, titles[i], Daily.card(cards, labels[i]));
                Button all = new Button(this);
                all.setText("All readings");
                all.setAllCaps(false);
                all.setTextColor(NibrasTile.CREAM);
                all.setTypeface(getResources().getFont(R.font.dm_sans));
                all.setBackgroundTintList(android.content.res.ColorStateList.valueOf(NibrasTile.TRACK));
                all.setOnClickListener(view -> startActivity(new Intent(this, Readings.class)));
                panel.addView(all, new LinearLayout.LayoutParams(-1, dp(48)));
                return;
            }
        }
        for (int i = 0; i < labels.length; i++) {
            section(panel, titles[i], Daily.card(cards, labels[i]));
        }
        try {
            JSONObject sent = new JSONObject(prefs.getString("reading", ""));
            section(panel, "From your phone", sent);
        } catch (JSONException ignored) {}
    }

    private void section(LinearLayout panel, String title, JSONObject reading) {
        TextView heading = label(panel, title, 14, NibrasTile.BRASS);
        heading.setAccessibilityHeading(true);
        heading.setPadding(0, dp(10), 0, dp(8));
        String arabic = reading == null ? "" : reading.optString("arabic");
        String text = reading == null ? "" : reading.optString("text");
        String body = reading == null ? "" : reading.optString("body");
        String source = reading == null ? "" : reading.optString("source");
        if (!arabic.isEmpty()) {
            TextView verse = label(panel, arabic, 21, NibrasTile.CREAM);
            verse.setTextDirection(View.TEXT_DIRECTION_RTL);
            verse.setPadding(0, 0, 0, dp(5));
        }
        if (!body.isEmpty()) {
            int verseStart = arabic.isEmpty() ? -1 : body.indexOf(arabic);
            text = verseStart < 0 ? body : (body.substring(0, verseStart)
                    + body.substring(verseStart + arabic.length())).trim();
        }
        if (text.isEmpty() && arabic.isEmpty()) text = "Open IlmShelf on your phone to sync.";
        if (!text.isEmpty()) {
            TextView content = label(panel, text, 14, NibrasTile.CREAM);
            if ("Today’s fact".equals(title)) content.setTypeface(getResources().getFont(R.font.source_serif));
        }
        if (!source.isEmpty()) {
            TextView reference = label(panel, source, 11, NibrasTile.MUTED);
            reference.setPadding(0, dp(7), 0, dp(8));
        }
    }

    private TextView label(LinearLayout panel, String value, int size, int color) {
        TextView label = new TextView(this);
        label.setGravity(Gravity.CENTER);
        label.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        label.setText(value);
        label.setTextSize(size);
        label.setTextColor(color);
        label.setTypeface(getResources().getFont(R.font.dm_sans));
        panel.addView(label, new LinearLayout.LayoutParams(-1, -2));
        return label;
    }

    private int dp(int value) {
        return Math.round(getResources().getDisplayMetrics().density * value);
    }
}
