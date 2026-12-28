package app.nur.daily;
import android.app.PendingIntent;
import android.appwidget.*;
import android.content.*;
import android.widget.RemoteViews;
import java.util.*;

public class PrayerWidget extends AppWidgetProvider {
    @Override public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        refresh(c);
    }
    static void refresh(Context c) {
        var widgets = AppWidgetManager.getInstance(c);
        if (widgets == null) return; // Headsets have no home screen widgets.
        var p = c.getSharedPreferences("prayer", Context.MODE_PRIVATE);
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String text = today.equals(p.getString("day","")) ? p.getString("text","") : "";
        String hijri = today, ayah = "Open IlmShelf for today’s reading", hadith = "";
        try {
            var day = new org.json.JSONObject(p.getString("days","{}")).optJSONObject(today);
            if (day!=null) {
                hijri = day.getString("hijri");
                ayah = day.getString("ayah");
                hadith = day.getString("hadith");
            }
        } catch (org.json.JSONException ignored) {}
        var live = LivePrayer.read(c);
        if (live.optBoolean("active")) {
            text = live.optString("name")+" · "+live.optInt("rakats")+" rakats · "+
                    live.optInt("bows")+" bows · "+live.optInt("sujood")+" sujood";
        }
        RemoteViews view = new RemoteViews(c.getPackageName(), R.layout.prayer_widget);
        view.setTextViewText(R.id.hijri, hijri);
        view.setTextViewText(R.id.ayah, ayah);
        view.setTextViewText(R.id.hadith, hadith);
        view.setTextViewText(R.id.counts, text);
        view.setOnClickPendingIntent(R.id.records, PendingIntent.getActivity(c, 0,
            new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        widgets.updateAppWidget(new ComponentName(c, PrayerWidget.class), view);
    }
}
