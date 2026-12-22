package app.nur.watch;

import android.content.Context;
import android.content.SharedPreferences;
import android.text.format.DateFormat;
import androidx.wear.protolayout.LayoutElementBuilders.Row;
import androidx.wear.protolayout.LayoutElementBuilders.Column;
import androidx.wear.protolayout.LayoutElementBuilders.Spacer;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONObject;
import static androidx.wear.protolayout.DimensionBuilders.dp;

public class ShortcutsTile extends NibrasTile {
    static void refresh(Context context) {
        TileService.getUpdater(context).requestUpdate(ShortcutsTile.class);
    }

    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        SharedPreferences prefs = Plan.store(this);
        int target = Tasbeeh.size(prefs);
        int step = TasbeehRules.step(Tasbeeh.count(prefs), target);
        int width = Math.min(84, Math.round(faceWidth(request) * .36f));
        String prayer = prayerDetail(prefs);
        Column.Builder shortcuts = centeredColumn()
                .addContent(text("IlmShelf", 16, BRASS, 1)).addContent(gap(4))
                .addContent(new Row.Builder()
                        .addContent(action("prayer", "Prayer", prayer, activity(Counter.class), width, COPPER))
                        .addContent(new Spacer.Builder().setWidth(dp(5)).build())
                        .addContent(action("tasbeeh", "Tasbeeh", step + " / " + target, activity(Tasbeeh.class), width, TRACK)).build())
                .addContent(new Row.Builder()
                        .addContent(action("ayah", "Ayah", "", reading("Ayah"), width, OLIVE))
                        .addContent(new Spacer.Builder().setWidth(dp(5)).build())
                        .addContent(action("fact", "Fact", "", reading("Fact"), width, TRACK)).build());
        if (!prayer.isEmpty()) {
            shortcuts.addContent(gap(3)).addContent(text(prayer, 10, MUTED, 1));
        }
        return tile(face(INK).addContent(shortcuts.build()), 60_000);
    }

    private String prayerDetail(SharedPreferences prefs) {
        CounterSnapshot state = new CounterSnapshot(prefs, Session.running);
        if (state.live) {
            int target = prefs.getInt(Session.RAKAT_TARGET, 0);
            return target > 0 ? state.rakats + " / " + target + " rakats"
                    : state.rakats + (state.rakats == 1 ? " rakat" : " rakats");
        }
        if (state.armed) return "Waiting";
        JSONObject current = Plan.currentPrayer(this);
        if (current != null) return current.optString("name") + " now";
        JSONObject next = Plan.next(this);
        return next == null ? "" : next.optString("name") + " " + DateFormat.format("HH:mm", next.optLong("at"));
    }
}
