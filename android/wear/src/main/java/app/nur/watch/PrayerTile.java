package app.nur.watch;

import android.content.SharedPreferences;
import androidx.wear.tiles.*;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.ActionBuilders.AndroidActivity;
import androidx.wear.protolayout.ActionBuilders.LaunchAction;
import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.ModifiersBuilders.*;
import androidx.wear.protolayout.TimelineBuilders.*;
import androidx.concurrent.futures.CallbackToFutureAdapter;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONObject;
import static androidx.wear.protolayout.DimensionBuilders.*;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.LayoutElementBuilders.*;

public class PrayerTile extends TileService {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        SharedPreferences prefs = Plan.store(this);
        JSONObject next = Plan.next(this);
        String time = next == null ? "" : next.optString("name") + " · "
                + android.text.format.DateFormat.format("HH:mm", next.optLong("at"));
        String status = Session.running ? "Counting" : prefs.getInt("count",0) + " rakats";
        if (Session.running) {
            String last = prefs.getString("last","");
            int begin = last.indexOf(" · ");
            int end = last.indexOf(" · ",begin + 3);
            if (begin >= 0 && end > begin) status = last.substring(begin + 3,end);
        }
        Column column = new Column.Builder()
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .addContent(text("Nibras",15,0xffffdd88))
                .addContent(text(status,28,0xffffffff))
                .addContent(text(time,12,0xffa9cec6))
                .addContent(new Text.Builder().setText(Session.running ? "View counter" : "Open counter")
                    .setFontStyle(new FontStyle.Builder().setSize(sp(16)).setColor(argb(0xffb8ffdd)).build())
                    .setModifiers(new Modifiers.Builder().setClickable(new Clickable.Builder()
                        .setId("counter").setMinimumClickableHeight(dp(44)).setMinimumClickableWidth(dp(120))
                        .setOnClick(new LaunchAction.Builder().setAndroidActivity(new AndroidActivity.Builder()
                            .setPackageName(getPackageName()).setClassName(Counter.class.getName()).build()).build())
                        .build()).build()).build())
                .build();
        Layout layout = new Layout.Builder().setRoot(new Box.Builder()
            .setWidth(expand()).setHeight(expand())
            .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
            .addContent(column).build()).build();
        Timeline timeline = new Timeline.Builder().addTimelineEntry(new TimelineEntry.Builder()
            .setLayout(layout).build()).build();
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion("1")
            .setFreshnessIntervalMillis(60000).setTileTimeline(timeline).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion("1").build());
    }

    private static <T> ListenableFuture<T> completed(T value) {
        return CallbackToFutureAdapter.getFuture(completer -> {
            completer.set(value);
            return "Nibras tile";
        });
    }

    private static Text text(String value,int size,int color) {
        return new Text.Builder().setText(value).setFontStyle(new FontStyle.Builder()
            .setSize(sp(size)).setColor(argb(color)).build()).build();
    }
}
