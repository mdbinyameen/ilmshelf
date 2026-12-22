package app.nur.watch;

import android.content.SharedPreferences;
import android.text.format.DateFormat;
import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.ModifiersBuilders.*;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONObject;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.dp;
import static androidx.wear.protolayout.LayoutElementBuilders.*;

public class PrayerTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        SharedPreferences prefs = Plan.store(this);
        CounterSnapshot state = new CounterSnapshot(prefs, Session.running);
        Box.Builder face = face(INK);
        if (state.live || state.armed) {
            int progress = state.live ? prefs.getInt("progress", 0) : 0;
            for (int i = 0; i < 6; i++) {
                face.addContent(arc(i * 60f + 4f, 52f, i < progress ? COPPER : TRACK, 5));
            }
            String phase = prefs.getString("sessionPhase", "");
            face.addContent(centeredColumn().setWidth(dp(Math.min(160, faceWidth(request) - 34)))
                    .addContent(text(state.title.isEmpty() ? "Prayer session" : state.title, 14, BRASS, 1))
                    .addContent(text(state.rakats + " estimated rakats", 18, CREAM, 1))
                    .addContent(text(state.armed ? "Waiting for first Ruku"
                            : phase.isEmpty() ? "Counting live" : "Next · " + phase, 12, MUTED, 1))
                    .addContent(gap(3))
                    .addContent(text(prefs.getInt("sessionQiyam", 0) + " Qiyam · "
                            + state.bows + " Ruku · " + state.sujood + " Sujood", 11, CREAM, 1))
                    .addContent(action("session", "View session", counter(false), 118, true))
                    .build());
        } else {
            boolean[] logged = Reports.prayersToday(prefs);
            int total = 0;
            Row.Builder status = new Row.Builder().setVerticalAlignment(VERTICAL_ALIGN_CENTER);
            String[] shortNames = {"Fajr", "Dhuhr", "Asr", "Magh", "Isha"};
            for (int i = 0; i < logged.length; i++) {
                if (logged[i]) total++;
                status.addContent(marker(shortNames[i], Reports.PRAYERS[i], logged[i]));
            }
            JSONObject next = Plan.next(this);
            String detail = next == null ? "Sync prayer times on phone"
                    : next.optString("name") + " · " + DateFormat.format("HH:mm", next.optLong("at"));
            face.addContent(centeredColumn()
                    .addContent(text("Prayers today", 14, BRASS, 1)).addContent(gap(6))
                    .addContent(status.build()).addContent(gap(6))
                    .addContent(text(total + " of 5 logged on watch", 11, CREAM, 1))
                    .addContent(text(detail, 11, MUTED, 1))
                    .addContent(action("counter", Session.calibrated(prefs) ? "Start prayer" : "Calibrate",
                            counter(true), 118, true)).build());
        }
        return tile(face, 60_000);
    }

    private static Column marker(String label, String name, boolean logged) {
        return centeredColumn().setWidth(dp(29))
                .setModifiers(new Modifiers.Builder()
                        .setSemantics(new Semantics.Builder()
                                .setContentDescription(name + (logged ? ", logged" : ", no watch log")).build()).build())
                .addContent(new Box.Builder().setWidth(dp(23)).setHeight(dp(23))
                        .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                        .setModifiers(new Modifiers.Builder()
                                .setBackground(background(logged ? COPPER : INK, 14))
                                .setBorder(new Border.Builder().setWidth(dp(1))
                                        .setColor(argb(logged ? COPPER : 0xff8b735c)).build()).build())
                        .addContent(text(logged ? "✓" : "", 13, FOREGROUND, 1)).build())
                .addContent(gap(2)).addContent(text(label, 10, MUTED, 1)).build();
    }
}
