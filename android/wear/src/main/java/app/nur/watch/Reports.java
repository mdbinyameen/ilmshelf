package app.nur.watch;

import android.content.Context;
import android.content.SharedPreferences;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;
import java.util.UUID;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;

final class Reports {
    private static final String KEY = "watchReports";

    static final String[] PRAYERS = {"Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"};

    static boolean[] prayersToday(SharedPreferences prefs) {
        boolean[] logged = new boolean[PRAYERS.length];
        ZoneId zone = ZoneId.systemDefault();
        long start = LocalDate.now(zone).atStartOfDay(zone).toInstant().toEpochMilli();
        long now = Instant.now().toEpochMilli();
        try {
            JSONArray reports = new JSONArray(prefs.getString(KEY, "[]"));
            for (int i = 0; i < reports.length(); i++) {
                JSONObject report = reports.optJSONObject(i);
                if (report == null || report.optLong("start") < start || report.optLong("start") > now
                        || report.optBoolean("interrupted") || report.optInt("rakats") <= 0) continue;
                for (int prayer = 0; prayer < PRAYERS.length; prayer++) {
                    if (PRAYERS[prayer].equalsIgnoreCase(report.optString("prayer", report.optString("name")))) logged[prayer] = true;
                }
            }
        } catch (JSONException ignored) { }
        return logged;
    }

    static void record(Context context, long start, long seconds, String name, String prayer,
                       Pair count, boolean manual, boolean interrupted) {
        SharedPreferences prefs = Plan.store(context);
        try {
            JSONArray saved = new JSONArray(prefs.getString(KEY, "[]"));
            JSONObject report = new JSONObject()
                    .put("id", UUID.randomUUID().toString())
                    .put("start", start).put("seconds", seconds)
                    .put("name", name).put("prayer", prayer).put("manual", manual).put("interrupted", interrupted)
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
