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
        var p = c.getSharedPreferences("prayer", Context.MODE_PRIVATE);
        String today = new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        String text = today.equals(p.getString("day", "")) ?
            p.getString("title", "Nibras") + "\n" + today + "\n" + p.getString("text", "") :
            "Nibras\nOpen Prayer to refresh";
        RemoteViews view = new RemoteViews(c.getPackageName(), R.layout.prayer_widget);
        view.setTextViewText(R.id.records, text);
        view.setOnClickPendingIntent(R.id.records, PendingIntent.getActivity(c, 0,
            new Intent(c, MainActivity.class), PendingIntent.FLAG_IMMUTABLE));
        AppWidgetManager.getInstance(c).updateAppWidget(new ComponentName(c, PrayerWidget.class), view);
    }
}
