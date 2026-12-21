package app.nur.watch;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.UUID;

final class Reports {
    private static final String KEY = "watchReports";

    static void record(Context context, long start, long seconds, String name,
                       Pair count, boolean manual, boolean interrupted) {
        SharedPreferences prefs = Plan.store(context);
        try {
            JSONArray saved = new JSONArray(prefs.getString(KEY, "[]"));
            JSONObject report = new JSONObject()
                    .put("id", UUID.randomUUID().toString())
                    .put("start", start).put("seconds", seconds)
                    .put("name", name).put("manual", manual).put("interrupted", interrupted)
                    .put("rakats", count.rakats).put("bows", count.bows)
                    .put("sujood", count.sujood).put("extraSujood", count.extraSujood)
                    .put("uncertainRakats", count.uncertainAtEnd());
            JSONArray positions = new JSONArray();
            for (double duration : count.seconds) positions.put(Math.round(duration*10)/10.0);
            report.put("positions",positions).put("samples",count.samples)
                    .put("stableSamples",count.stableSamples);
            JSONArray recent = new JSONArray().put(report);
            for (int i = 0; i < Math.min(saved.length(), 59); i++) recent.put(saved.getJSONObject(i));
            prefs.edit().putString(KEY, recent.toString()).apply();
            sync(context);
        } catch (JSONException malformed) {
            android.util.Log.w("Nibras", "Could not store watch report", malformed);
        }
    }

    static void sync(Context context) {
        String payload = Plan.store(context).getString(KEY, "[]");
        if ("[]".equals(payload)) return;
        PutDataMapRequest request = PutDataMapRequest.create("/nibras/reports");
        request.getDataMap().putString("payload", payload);
        Wearable.getDataClient(context).putDataItem(request.asPutDataRequest().setUrgent())
                .addOnFailureListener(error -> android.util.Log.w("Nibras", "Reports remain queued on watch", error));
    }
}
