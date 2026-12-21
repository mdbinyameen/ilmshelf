package app.nur.watch;

import android.app.Activity;
import android.os.Bundle;
import android.view.View;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import java.time.LocalDate;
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
        String ayah = "", hadith = "";
        try {
            JSONArray days = new JSONArray(prefs.getString("daily", "[]"));
            for (int i = 0; i < days.length(); i++) {
                JSONObject day = days.getJSONObject(i);
                if (!LocalDate.now().toString().equals(day.optString("date"))) continue;
                JSONArray cards = day.getJSONArray("cards");
                for (int j = 0; j < cards.length(); j++) {
                    JSONObject card = cards.getJSONObject(j);
                    String body = card.optString("source") + "\n" + card.optString("body");
                    if ("Ayah".equals(card.optString("label"))) ayah = body;
                    if ("Hadith summary".equals(card.optString("label"))) hadith = body;
                }
                break;
            }
        } catch (JSONException ignored) {}
        section(panel, "Daily ayah", ayah);
        section(panel, "Daily hadith", hadith);
        try {
            JSONObject sent = new JSONObject(prefs.getString("reading", ""));
            section(panel, "From your phone", sent.optString("source") + "\n" + sent.optString("body"));
        } catch (JSONException ignored) {}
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
        content.setText(body.isEmpty() ? "Open Nibras on your phone to sync." : body);
        panel.addView(content);
    }
}
