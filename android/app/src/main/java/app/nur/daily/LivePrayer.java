package app.nur.daily;

import com.google.android.gms.wearable.*;
import android.content.Context;
import com.getcapacitor.JSObject;

public class LivePrayer extends WearableListenerService {
    private static final int MAX_NAME_BYTES = 256;
    private static final int MAX_PRAYER_BYTES = 128;
    private static final long MAX_CLOCK_SKEW_MS = 10 * 60 * 1000L;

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
            long now = System.currentTimeMillis();
            String name = data.getString("name", "");
            String prayer = data.getString("prayer", "");
            if (updated <= 0 || updated > now + MAX_CLOCK_SKEW_MS
                    || name.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_NAME_BYTES
                    || prayer.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > MAX_PRAYER_BYTES
                    || data.getInt("bows", 0) < 0 || data.getInt("bows", 0) > 1000
                    || data.getInt("sujood", 0) < 0 || data.getInt("sujood", 0) > 1000
                    || data.getInt("rakats", 0) < 0 || data.getInt("rakats", 0) > 1000
                    || data.getInt("extraSujood", 0) < 0 || data.getInt("extraSujood", 0) > 1000) {
                android.util.Log.w("IlmShelf", "Ignored invalid live prayer update");
                continue;
            }
            if (updated < prefs.getLong("updated",0)) continue;
            var editor = prefs.edit().putLong("updated",updated)
                    .putLong("start",data.getLong("start"))
                    .putString("name",name)
                    .putString("prayer",prayer)
                    .putBoolean("active",data.getBoolean("active"));
            for (String key : new String[]{"bows","sujood","rakats","extraSujood"})
                editor.putInt(key,data.getInt(key));
            editor.apply();
            PrayerWidget.refresh(this);
        }
    }
}
