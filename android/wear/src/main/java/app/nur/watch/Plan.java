package app.nur.watch;

import android.app.*;
import android.content.*;
import android.os.BatteryManager;
import android.os.Build;
import org.json.*;

public class Plan extends BroadcastReceiver {
    static final String START = "app.nur.watch.START", FACE = "app.nur.watch.FACE";
    static SharedPreferences store(Context c) {
        return c.getSharedPreferences("Counter",Context.MODE_PRIVATE);
    }
    static boolean allowed(Context c) {
        return c.checkSelfPermission(android.Manifest.permission.ACTIVITY_RECOGNITION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            && (Build.VERSION.SDK_INT<31 || c.getSystemService(AlarmManager.class).canScheduleExactAlarms())
            && c.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }
    static JSONObject next(Context c) {
        try {
            JSONArray list=new JSONArray(store(c).getString("plan","[]"));
            long now=System.currentTimeMillis();
            long test = store(c).getLong("trial",0);
            JSONObject trial = test>now ? new JSONObject().put("name","Test").put("at",test) : null;
            for(int i=0;i<list.length();i++) {
                JSONObject row=list.getJSONObject(i);
                if(row.getLong("at")>now) return trial!=null && test<row.getLong("at") ? trial : row;
            }
            return trial;
        } catch(JSONException ignored) {}
        return null;
    }
    static JSONObject currentPrayer(Context context) {
        long now = System.currentTimeMillis();
        JSONObject current = null;
        long endsAt = 0;
        try {
            JSONArray schedule = new JSONArray(store(context).getString("plan", "[]"));
            for (int i = 0; i < schedule.length(); i++) {
                JSONObject row = schedule.getJSONObject(i);
                long startsAt = row.optLong("startsAt", row.optLong("at"));
                if (startsAt > now) {
                    if (current != null && endsAt == 0) endsAt = startsAt;
                    break;
                }
                current = row;
                endsAt = row.optLong("endsAt");
                if (endsAt == 0 && "Fajr".equals(row.optString("name"))) {
                    endsAt = startsAt + LISTEN_WINDOW_MS;
                }
            }
        } catch (JSONException ignored) {
            return null;
        }
        return now < endsAt ? current : null;
    }

    static final long LISTEN_WINDOW_MS = 45 * 60_000L;
    private static final long OPENED_WINDOW_MS = 20 * 60_000L;
    private static final long LONGEST_WINDOW_MS = 4 * 60 * 60_000L;

    /** Listens until the prayer time ends, because most people do not pray at its first minute. */
    static long listenUntil(Context context, JSONArray list, int index) {
        JSONObject prayer = list.optJSONObject(index);
        long at = prayer.optLong("at");
        long end = prayer.optLong("endsAt");
        JSONObject following = list.optJSONObject(index + 1);
        if (end <= at && following != null && !"Fajr".equals(prayer.optString("name"))) {
            end = following.optLong("startsAt", following.optLong("at"));
        }
        BatteryManager battery = context.getSystemService(BatteryManager.class);
        int level = battery == null ? 100 : battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY);
        if (level > 0 && level < 25) end = 0;
        return Math.min(at + LONGEST_WINDOW_MS, Math.max(at + LISTEN_WINDOW_MS, end));
    }

    /** The first thing that stops automatic counting, or null when it is ready. */
    static String autoBlocker(Context c) {
        SharedPreferences prefs = store(c);
        if (!Session.calibrated(prefs)) return "Calibrate first";
        if (c.checkSelfPermission(android.Manifest.permission.ACTIVITY_RECOGNITION)
                != android.content.pm.PackageManager.PERMISSION_GRANTED) return "Allow physical activity";
        if (!c.getSystemService(NotificationManager.class).areNotificationsEnabled()) return "Allow notifications";
        if (Build.VERSION.SDK_INT >= 31 && !c.getSystemService(AlarmManager.class).canScheduleExactAlarms())
            return "Allow alarms";
        if (next(c) == null) return "Send times from phone";
        return prefs.getBoolean("auto", false) ? null : "Off";
    }

    /** The newest prayer whose listening window is open, as {name, at, until}, or null. */
    static JSONObject openWindow(Context context, long now) {
        try {
            JSONArray list = new JSONArray(store(context).getString("plan", "[]"));
            for (int i = list.length() - 1; i >= 0; i--) {
                JSONObject prayer = list.getJSONObject(i);
                long at = prayer.getLong("at");
                if (at > now) continue;
                long until = listenUntil(context, list, i);
                return now < until ? new JSONObject().put("name", prayer.getString("name"))
                        .put("at", at).put("until", until) : null;
            }
        } catch (JSONException error) {
            android.util.Log.w("IlmShelf", "Cannot read prayer schedule", error);
        }
        return null;
    }

    // Enabling Auto from the open app can still catch a recently started prayer window.
    static void armCurrent(Context context) {
        SharedPreferences prefs = store(context);
        if (!prefs.getBoolean("auto", false) || !allowed(context) || Session.running || Counter.manual) return;
        JSONObject prayer = openWindow(context, System.currentTimeMillis());
        if (prayer != null) arm(context, prayer.optString("name"), prayer.optLong("at"), prayer.optLong("until"), false);
    }

    /** Opening the counter means a prayer is near, so wait for takbir even if this prayer was already listened for. */
    static void listenNow(Context context) {
        SharedPreferences prefs = store(context);
        if (!prefs.getBoolean("auto", false) || !allowed(context) || Session.running || Counter.manual) return;
        JSONObject prayer = currentPrayer(context);
        long now = System.currentTimeMillis();
        arm(context, prayer == null ? "Prayer" : prayer.optString("name"), now, now + OPENED_WINDOW_MS, true);
    }

    private static void arm(Context context, String name, long at, long until, boolean opened) {
        SharedPreferences prefs = store(context);
        if (!Session.calibrated(prefs) || at == prefs.getLong("lastArmedAt", 0)) return;
        try {
            context.startForegroundService(new Intent(context, Session.class)
                    .putExtra("name", name).putExtra("scheduledAt", at).putExtra("until", until).putExtra("opened", opened));
        } catch (IllegalStateException | SecurityException denied) {
            store(context).edit().putString("last", "Auto-start blocked · check watch permissions").apply();
        }
    }

    static synchronized void schedule(Context c) {
        AlarmManager alarms=c.getSystemService(AlarmManager.class);
        Intent intent=new Intent(c,Plan.class).setAction(START);
        int flags=PendingIntent.FLAG_IMMUTABLE;
        PendingIntent old=PendingIntent.getBroadcast(c,1,intent,flags|PendingIntent.FLAG_NO_CREATE);
        if(old!=null) alarms.cancel(old);
        JSONObject next=next(c);
        SharedPreferences prefs = store(c);
        if (next == null || !Session.calibrated(prefs) || !prefs.getBoolean("auto",false) || !allowed(c)) return;
        long at=next.optLong("at");
        intent.putExtra("at",at).putExtra("name",next.optString("name"));
        PendingIntent pending=PendingIntent.getBroadcast(c,1,intent,flags|PendingIntent.FLAG_UPDATE_CURRENT);
        try {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP,at,pending);
        } catch(SecurityException denied) {
            store(c).edit().putBoolean("auto",false).apply();
        }
    }
    @Override public void onReceive(Context c,Intent intent) {
        if (FACE.equals(intent.getAction())) {
            PrayerComplication.refresh(c);
            return;
        }
        if ("keepTasbeeh".equals(intent.getAction())) {
            c.getSystemService(NotificationManager.class).cancel(42);
            return;
        }
        if (START.equals(intent.getAction()) && "Test".equals(intent.getStringExtra("name")))
            store(c).edit().remove("trial").apply();
        if(START.equals(intent.getAction()) && allowed(c) && store(c).getBoolean("auto",false)
                && !Counter.manual) {
            long at = intent.getLongExtra("at", 0);
            long age = System.currentTimeMillis() - at;
            if (age >= 0 && "Test".equals(intent.getStringExtra("name"))) {
                if (age < LISTEN_WINDOW_MS) arm(c, "Test", at, at + LISTEN_WINDOW_MS, false);
            } else if (age >= 0) armCurrent(c);
        } else if (!START.equals(intent.getAction())) {
            armCurrent(c);
        }
        schedule(c);
    }
}
