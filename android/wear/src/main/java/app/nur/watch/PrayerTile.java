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
        int count = prefs.getInt("sessionRakats", prefs.getInt("count",0));
        int bows = prefs.getInt("sessionBows", prefs.getInt("bows", 0));
        int sujood = prefs.getInt("sessionSujood", prefs.getInt("sujood", 0));
        String status = count + " rakats";
        Column column = new Column.Builder()
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .addContent(text("Nibras",15,0xffffdd88))
                .addContent(text(status,28,0xffffffff))
                 .addContent(new Row.Builder().setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                    .addContent(metric("bow", bows, "bows"))
                    .addContent(metric("sujood", sujood, "sujood")).build())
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
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion("2")
            .setFreshnessIntervalMillis(60000).setTileTimeline(timeline).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion("2")
            .addIdToImageMapping("bow", resource(R.drawable.ic_bow))
            .addIdToImageMapping("sujood", resource(R.drawable.ic_sujood)).build());
    }

    private static ResourceBuilders.ImageResource resource(int drawable) {
        return new ResourceBuilders.ImageResource.Builder().setAndroidResourceByResId(
            new ResourceBuilders.AndroidImageResourceByResId.Builder().setResourceId(drawable).build()).build();
    }

    private static Row metric(String icon, int count, String label) {
        return new Row.Builder().setVerticalAlignment(VERTICAL_ALIGN_CENTER)
            .setModifiers(new Modifiers.Builder()
                .setPadding(new Padding.Builder().setStart(dp(5)).setEnd(dp(5)).build())
                .setSemantics(new Semantics.Builder().setContentDescription(count + " " + label).build()).build())
            .addContent(new Image.Builder().setResourceId(icon).setWidth(dp(22)).setHeight(dp(22)).build())
            .addContent(text(Integer.toString(count), 14, 0xffffffff)).build();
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
