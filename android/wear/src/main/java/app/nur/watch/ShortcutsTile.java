package app.nur.watch;

import android.content.Context;
import android.content.SharedPreferences;
import androidx.wear.protolayout.LayoutElementBuilders.Row;
import androidx.wear.protolayout.LayoutElementBuilders.Column;
import androidx.wear.protolayout.LayoutElementBuilders.Spacer;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import androidx.wear.tiles.TileService;
import com.google.common.util.concurrent.ListenableFuture;
import static androidx.wear.protolayout.DimensionBuilders.dp;

public class ShortcutsTile extends NibrasTile {
    static void refresh(Context context) {
        TileService.getUpdater(context).requestUpdate(ShortcutsTile.class);
    }

    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        SharedPreferences prefs = Plan.store(this);
        int target = Tasbeeh.size(prefs);
        String count = TasbeehRules.step(Tasbeeh.count(prefs), target) + " / " + target;
        int size = Math.max(48, Math.round(faceWidth(request) * .24f));
        String[] words = words(this);
        String counting = counting(prefs);
        if (!counting.isEmpty()) words = new String[] { counting, words[0] };
        Column.Builder page = centeredColumn()
                .addContent(text(words[0], 21, CREAM, 1)).addContent(text(words[1], 13, BRASS, 1)).addContent(gap(6))
                .addContent(new Row.Builder()
                        .addContent(action("ayah", "Ayah", "", reading("Ayah"), size, false)).addContent(space())
                        .addContent(action("prayer", "Prayer", counting, activity(Counter.class), size, true)).addContent(space())
                        .addContent(action("tasbeeh", "Tasbeeh", count, activity(Tasbeeh.class), size, false)).build())
                .addContent(gap(3))
                .addContent(action("fact", "Fact", "", reading("Fact"), 48, false));
        return tile(sky(activity(WatchHome.class), String.join(", ", words)).addContent(page.build()), counting.isEmpty() ? untilChange(this) : 60_000);
    }

    private static Spacer space() { return new Spacer.Builder().setWidth(dp(6)).build(); }

    /** What the prayer counter is doing, or nothing. */
    private static String counting(SharedPreferences prefs) {
        CounterSnapshot state = new CounterSnapshot(prefs, Session.running);
        if (state.live) {
            int target = prefs.getInt(Session.RAKAT_TARGET, 0);
            return target > 0 ? state.rakats + " / " + target + " rakats"
                    : state.rakats + (state.rakats == 1 ? " rakat" : " rakats");
        }
        return state.armed ? "Waiting" : "";
    }
}
