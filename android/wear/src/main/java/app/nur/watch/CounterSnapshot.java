package app.nur.watch;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.wear.tiles.TileService;

/** The tile and complication must agree about which set of counts is visible. */
final class CounterSnapshot {
    final int rakats, bows, sujood;
    final String title;
    final boolean armed, live;

    CounterSnapshot(SharedPreferences prefs, boolean running) {
        boolean dial = !running && prefs.getBoolean("showDial", false);
        rakats = dial ? prefs.getInt("count", 0) : prefs.getInt("sessionRakats", prefs.getInt("count", 0));
        bows = dial ? prefs.getInt("bows", 0) : prefs.getInt("sessionBows", prefs.getInt("bows", 0));
        sujood = dial ? prefs.getInt("sujood", 0) : prefs.getInt("sessionSujood", prefs.getInt("sujood", 0));
        armed = running && !prefs.getBoolean("raised",false) && bows == 0 && !prefs.getBoolean("sessionManual", false);
        live = running && !armed;
        title = dial ? "Manual" : prefs.getString("sessionTitle", "");
    }

    static void refresh(Context context) {
        TileService.getUpdater(context).requestUpdate(PrayerTile.class);
        RakatComplication.refresh(context);
    }
}
