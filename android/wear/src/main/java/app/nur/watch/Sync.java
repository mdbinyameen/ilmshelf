package app.nur.watch;

import android.content.*;
import com.google.android.gms.wearable.*;

public class Sync extends WearableListenerService {
    private static final int MAX_PAYLOAD_BYTES = 90_000;

    static void read(Context c, DataItem item) {
        String path = item.getUri().getPath();
        if (!"/nibras/reading".equals(path) && !"/nibras/plan".equals(path) && !"/nibras/daily".equals(path)) return;
        DataMap data = DataMapItem.fromDataItem(item).getDataMap();
        String payload = data.getString("payload");
        if (payload == null || payload.isEmpty()
                || payload.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_PAYLOAD_BYTES) {
            android.util.Log.w("IlmShelf", "Ignored invalid or oversized watch sync payload");
            return;
        }
        SharedPreferences prefs = Plan.store(c);
        String key = path.substring(8);
        if (payload.equals(prefs.getString(key,""))) return;
        SharedPreferences.Editor edit = prefs.edit().putString(key,payload);
        if (key.equals("plan") && payload.equals("[]")) {
            edit.putBoolean("auto",false).remove("trial");
            Session.cancelSchedule(c);
        }
        edit.apply();
        if (key.equals("plan")) {
            Plan.schedule(c);
            ShortcutsTile.refresh(c);
            androidx.wear.tiles.TileService.getUpdater(c).requestUpdate(PrayerTile.class);
            PrayerComplication.refresh(c);
        }
    }
    @Override public void onDataChanged(DataEventBuffer events) {
        for (DataEvent e:events)
            if (e.getType()==DataEvent.TYPE_CHANGED) read(this,e.getDataItem());
    }
}
