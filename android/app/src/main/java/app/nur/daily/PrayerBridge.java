package app.nur.daily;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.view.WindowManager;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.*;
import android.graphics.drawable.Drawable;
import android.net.Uri;
import androidx.core.view.WindowCompat;
import android.hardware.*;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.DataItem;
import com.google.android.gms.wearable.DataMapItem;
import org.json.JSONArray;
import org.json.JSONException;
import com.google.android.gms.wearable.Wearable;

@CapacitorPlugin(name="PrayerBridge")
public class PrayerBridge extends Plugin implements SensorEventListener {
    private static String wanted;
    private static PrayerBridge running;

    /** Remembers which part to open until the web page asks, as the app may still be starting. */
    static void open(String place) {
        wanted = place;
        if (running != null) running.notifyListeners("openRequest", new JSObject());
    }
    @Override public void load() { running = this; }
    @PluginMethod public void openRequest(PluginCall call) {
        call.resolve(new JSObject().put("place", wanted == null ? "" : wanted));
        wanted = null;
    }
    @PluginMethod public void openWatchStore(PluginCall call) {
        String appId = getContext().getPackageName();
        getActivity().runOnUiThread(() -> {
            Intent store = new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + appId))
                    .setPackage("com.android.vending");
            try {
                getActivity().startActivity(store);
                call.resolve();
            } catch (ActivityNotFoundException unavailable) {
                Intent web = new Intent(Intent.ACTION_VIEW,
                        Uri.parse("https://play.google.com/store/apps/details?id=" + appId));
                try {
                    getActivity().startActivity(web);
                    call.resolve();
                } catch (ActivityNotFoundException noBrowser) {
                    call.reject("Could not open Google Play", noBrowser);
                }
            }
        });
    }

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
    /** The name of a Wear OS watch in reach, or an empty string. */
    @PluginMethod public void watchStatus(PluginCall call) {
        Wearable.getNodeClient(getContext()).getConnectedNodes()
                .addOnSuccessListener(nodes -> call.resolve(new JSObject().put("name", nodes.isEmpty() ? "" : nodes.get(0).getDisplayName())))
                .addOnFailureListener(error -> call.reject("Wear OS is unavailable", error));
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
                                android.util.Log.w("IlmShelf", "Skipped a malformed watch report", malformed);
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

    private SensorEventListener compassListener;
    private void stopCompass() {
        if (compassListener != null) {
            getContext().getSystemService(SensorManager.class).unregisterListener(compassListener);
            compassListener = null;
        }
    }

    @PluginMethod public void compass(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            stopCompass();
            if (!call.getBoolean("on", false)) { call.resolve(); return; }
            SensorManager manager = getContext().getSystemService(SensorManager.class);
            Sensor sensor = manager.getDefaultSensor(Sensor.TYPE_ROTATION_VECTOR);
            if (sensor == null) sensor = manager.getDefaultSensor(Sensor.TYPE_GEOMAGNETIC_ROTATION_VECTOR);
            float correction = new GeomagneticField(call.getDouble("lat", 0.0).floatValue(),
                    call.getDouble("lon", 0.0).floatValue(), 0, System.currentTimeMillis()).getDeclination();
            compassListener = new SensorEventListener() {
                final float[] matrix = new float[9];
                long last;
                @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
                @Override public void onSensorChanged(SensorEvent event) {
                    if (event.timestamp - last < 80000000L) return;
                    last = event.timestamp;
                    SensorManager.getRotationMatrixFromVector(matrix, event.values);
                    JSObject reading = new JSObject();
                    int rotation = getActivity().getWindowManager().getDefaultDisplay().getRotation();
                    // Some phones always report this sensor as unreliable, so the reader is warned instead of losing the arrow.
                    reading.put("weak", event.accuracy <= SensorManager.SENSOR_STATUS_UNRELIABLE);
                    reading.put("heading", (CompassHeading.of(matrix, rotation) + correction + 360) % 360);
                    notifyListeners("heading", reading);
                }
            };
            if (sensor == null || !manager.registerListener(compassListener, sensor, SensorManager.SENSOR_DELAY_UI)) {
                compassListener = null;
                call.reject("Compass unavailable");
                return;
            }
            call.resolve();
        });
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
    @Override protected void handleOnPause() { stopMotion(); stopCompass(); }
    @Override protected void handleOnDestroy() {
        if (running == this) running = null; stopMotion(); stopCompass(); }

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
    /** The strips behind Android's status and navigation bars. They show the window, not the web page. */
    @PluginMethod public void systemBars(PluginCall call) {
        final int top, bottom;
        try {
            top = Color.parseColor(call.getString("top", ""));
            bottom = Color.parseColor(call.getString("bottom", ""));
        } catch (IllegalArgumentException e) {
            call.reject("Unknown colour");
            return;
        }
        boolean darkTop = call.getBoolean("darkTop", false), darkBottom = call.getBoolean("darkBottom", false);
        getActivity().runOnUiThread(() -> {
            var window = getActivity().getWindow();
            window.getDecorView().setBackground(new Halves(top, bottom));
            var bars = WindowCompat.getInsetsController(window, window.getDecorView());
            bars.setAppearanceLightStatusBars(!darkTop);
            bars.setAppearanceLightNavigationBars(!darkBottom);
            call.resolve();
        });
    }
    private static final class Halves extends Drawable {
        private final Paint top = new Paint(), bottom = new Paint();
        Halves(int top, int bottom) { this.top.setColor(top); this.bottom.setColor(bottom); }
        @Override public void draw(Canvas canvas) {
            Rect area = getBounds();
            canvas.drawRect(area.left, area.top, area.right, area.centerY(), top);
            canvas.drawRect(area.left, area.centerY(), area.right, area.bottom, bottom);
        }
        @Override public void setAlpha(int alpha) {}
        @Override public void setColorFilter(ColorFilter filter) {}
        @Override public int getOpacity() { return PixelFormat.OPAQUE; }
    }
}
