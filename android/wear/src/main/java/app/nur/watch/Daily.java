package app.nur.watch;

import android.content.SharedPreferences;
import org.json.*;
import java.time.LocalDate;

final class Daily {
    static String read(SharedPreferences prefs) {
        String today = LocalDate.now().toString();
        try {
            JSONArray days = new JSONArray(prefs.getString("daily","[]"));
            for(int i=0;i<days.length();i++) {
                JSONObject day=days.getJSONObject(i);
                if (!today.equals(day.getString("date"))) continue;
                JSONArray cards=day.getJSONArray("cards");
                StringBuilder result = new StringBuilder("Today · ").append(today);
                for(int j=0;j<cards.length();j++) {
                    JSONObject card=cards.getJSONObject(j);
                    result.append("\n\n").append(card.getString("label")).append(" · ")
                        .append(card.getString("source")).append("\n").append(card.getString("body"));
                }
                return result.toString();
            }
        } catch(JSONException ignored) {}
        return "";
    }
}
