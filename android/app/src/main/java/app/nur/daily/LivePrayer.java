package app.nur.daily;

import com.google.android.gms.wearable.*;
import android.content.Context;
import com.getcapacitor.JSObject;

public class LivePrayer extends WearableListenerService {
    static JSObject read(Context context) {
        var prefs = context.getSharedPreferences("live", MODE_PRIVATE);
        long age = System.currentTimeMillis() - prefs.getLong("updated", 0);
        JSObject result = new JSObject();
        if (age < -10000 || age > 90000) return result;
        result.put("active", prefs.getBoolean("active",false));
        result.put("start", prefs.getLong("start",0));
        result.put("name", prefs.getString("name",""));
        result.put("prayer", prefs.getString("prayer",""));
        for (String key : new String[]{"bows","sujood","rakats","extraSujood"})
            result.put(key, prefs.getInt(key,0));
        return result;
    }

    @Override public void onDataChanged(DataEventBuffer events) {
        var prefs = getSharedPreferences("live",MODE_PRIVATE);
        for (DataEvent event : events) {
            if (event.getType()!=DataEvent.TYPE_CHANGED ||
                    !"/nibras/live".equals(event.getDataItem().getUri().getPath())) continue;
            DataMap data = DataMapItem.fromDataItem(event.getDataItem()).getDataMap();
            long updated = data.getLong("updated");
            if (updated < prefs.getLong("updated",0)) continue;
            var editor = prefs.edit().putLong("updated",updated)
                    .putLong("start",data.getLong("start"))
                    .putString("name",data.getString("name"))
                    .putString("prayer",data.getString("prayer"))
                    .putBoolean("active",data.getBoolean("active"));
            for (String key : new String[]{"bows","sujood","rakats","extraSujood"})
                editor.putInt(key,data.getInt(key));
            editor.apply();
            PrayerWidget.refresh(this);
        }
    }
}
