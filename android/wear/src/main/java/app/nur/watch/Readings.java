package app.nur.watch;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import org.json.JSONArray;
import org.json.JSONObject;
import org.json.JSONException;

public class Readings extends Activity {
    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        int padding = Math.round(getResources().getDisplayMetrics().density * 22);
        panel.setPadding(padding, padding, padding, padding);
        scroll.addView(panel);
        setContentView(scroll);
        showReadings(panel);
    }

    private void showReadings(LinearLayout panel) {
        android.content.SharedPreferences prefs = Plan.store(this);
        JSONArray cards = Daily.cards(prefs);
        String requested = getIntent().getStringExtra("section");
        String[] labels = {"Ayah", "Hadith summary", "Fact"};
        String[] titles = {"Daily ayah", "Daily hadith", "Today’s fact"};
        for (int i = 0; i < labels.length; i++) {
            if (labels[i].equals(requested)) section(panel, titles[i], body(Daily.card(cards, labels[i])));
        }
        for (int i = 0; i < labels.length; i++) {
            if (!labels[i].equals(requested)) section(panel, titles[i], body(Daily.card(cards, labels[i])));
        }
        try {
            JSONObject sent = new JSONObject(prefs.getString("reading", ""));
            section(panel, "From your phone", sent.optString("source") + "\n" + sent.optString("body"));
        } catch (JSONException ignored) {}
    }

    private static String body(JSONObject reading) {
        return reading == null ? "" : reading.optString("source") + "\n" + reading.optString("body");
    }

    private void section(LinearLayout panel, String title, String body) {
        TextView heading = new TextView(this);
        heading.setText(title);
        heading.setTextColor(0xffffd888);
        heading.setTextSize(15);
        heading.setPadding(0, 18, 0, 8);
        panel.addView(heading);
        TextView content = new TextView(this);
        content.setTextDirection(View.TEXT_DIRECTION_FIRST_STRONG);
        content.setText(body.isEmpty() ? "Open IlmShelf on your phone to sync." : body);
        panel.addView(content);
    }
}
