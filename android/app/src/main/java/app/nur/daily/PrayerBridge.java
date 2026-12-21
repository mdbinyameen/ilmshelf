package app.nur.daily;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.view.WindowManager;
import android.hardware.*;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataMapItem;
import org.json.JSONArray;
import org.json.JSONException;
import com.google.android.gms.wearable.Wearable;

@CapacitorPlugin(name="PrayerBridge")
public class PrayerBridge extends Plugin implements SensorEventListener {
    @PluginMethod public void sendWatch(PluginCall call) {
        String kind = call.getString("kind", "");
        String payload = call.getString("payload", "");
        if (!(kind.equals("reading") || kind.equals("plan") || kind.equals("daily")) ||
                payload.isEmpty() || payload.getBytes(java.nio.charset.StandardCharsets.UTF_8).length > 90000) {
            call.reject("Invalid watch data");
            return;
        }
        PutDataMapRequest data = PutDataMapRequest.create("/nibras/" + kind);
        data.getDataMap().putString("payload", payload);
        data.getDataMap().putLong("updated", System.currentTimeMillis());
        Wearable.getDataClient(getContext()).putDataItem(data.asPutDataRequest().setUrgent())
            .addOnSuccessListener(item -> call.resolve())
            .addOnFailureListener(error -> call.reject("Wear OS sync unavailable", error));
    }
    @PluginMethod public void watchReports(PluginCall call) {
        Wearable.getDataClient(getContext()).getDataItems()
                .addOnSuccessListener(items -> {
                    JSArray reports = new JSArray();
                    try {
                        for (DataItem item : items) {
                            if (!"/nibras/reports".equals(item.getUri().getPath())) continue;
                            String payload = DataMapItem.fromDataItem(item).getDataMap().getString("payload");
                            if (payload == null) continue;
                            try {
                                JSONArray batch = new JSONArray(payload);
                                for (int i = 0; i < batch.length(); i++) reports.put(batch.getJSONObject(i));
                            } catch (JSONException malformed) {
                                android.util.Log.w("Nibras", "Skipped a malformed watch report", malformed);
                            }
                        }
                    } finally {
                        items.release();
                    }
                    JSObject result = new JSObject();
                    result.put("reports", reports);
                    call.resolve(result);
                }).addOnFailureListener(error -> call.reject("Watch report sync unavailable", error));
    }

    private SensorManager sensors;
    private void stopMotion() {
        if (sensors != null) sensors.unregisterListener(this);
    }
    @PluginMethod public void motion(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopMotion();
            if (!call.getBoolean("on", false)) { call.resolve(); return; }
            sensors = getContext().getSystemService(SensorManager.class);
            Sensor sensor = sensors.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
            if (sensor == null || !sensors.registerListener(this, sensor, 50000)) {
                call.reject("Accelerometer unavailable");
                return;
            }
            call.resolve();
        });
    }
    @Override public void onSensorChanged(SensorEvent event) {
        JSObject sample = new JSObject();
        sample.put("x", (double)event.values[0]);
        sample.put("y", (double)event.values[1]);
        sample.put("z", (double)event.values[2]);
        notifyListeners("accel", sample);
    }
    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
    @Override protected void handleOnPause() { stopMotion(); }
    @Override protected void handleOnDestroy() { stopMotion(); }

    @PluginMethod public void livePrayer(PluginCall call) {
        call.resolve(LivePrayer.read(getContext()));
    }
    @PluginMethod public void publish(PluginCall call) {
        var editor = getContext().getSharedPreferences("prayer", 0).edit();
        for (String k : new String[]{"title","day","text","hijri","ayah","hadith","days"}) editor.putString(k, call.getString(k,""));
        editor.apply();
        PrayerWidget.refresh(getContext());
        call.resolve();
    }
    @PluginMethod public void awake(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            var w = getActivity().getWindow();
            if (call.getBoolean("on",false)) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
