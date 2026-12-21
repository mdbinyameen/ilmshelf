package app.nur.watch;

import android.content.SharedPreferences;
import org.json.*;
import java.time.LocalDate;

final class Daily {
    static JSONArray cards(SharedPreferences prefs) {
        String today = LocalDate.now().toString();
        try {
            JSONArray days = new JSONArray(prefs.getString("daily", "[]"));
            for (int i = 0; i < days.length(); i++) {
                JSONObject day = days.optJSONObject(i);
                if (day == null || !today.equals(day.optString("date"))) continue;
                JSONArray cards = day.optJSONArray("cards");
                if (cards != null) return cards;
            }
        } catch (JSONException ignored) { }
        return new JSONArray();
    }

    static JSONObject card(JSONArray cards, String label) {
        for (int i = 0; i < cards.length(); i++) {
            JSONObject card = cards.optJSONObject(i);
            if (card != null && label.equals(card.optString("label"))) return card;
        }
        return null;
    }
}
