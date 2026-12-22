package app.nur.watch;

import android.content.*;
import com.google.android.gms.wearable.*;

public class Sync extends WearableListenerService {
    static void read(Context c, DataItem item) {
        String path = item.getUri().getPath();
        if (!"/nibras/reading".equals(path) && !"/nibras/plan".equals(path) && !"/nibras/daily".equals(path)) return;
        DataMap data = DataMapItem.fromDataItem(item).getDataMap();
        String payload = data.getString("payload");
        if (payload == null) return;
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
            androidx.wear.tiles.TileService.getUpdater(c).requestUpdate(PrayerTile.class);
        }
        if (key.equals("daily")) {
            androidx.wear.tiles.TileService.getUpdater(c).requestUpdate(ReadingsTile.class);
            androidx.wear.tiles.TileService.getUpdater(c).requestUpdate(FactTile.class);
        }
    }
    @Override public void onDataChanged(DataEventBuffer events) {
        for (DataEvent e:events)
            if (e.getType()==DataEvent.TYPE_CHANGED) read(this,e.getDataItem());
    }
}
