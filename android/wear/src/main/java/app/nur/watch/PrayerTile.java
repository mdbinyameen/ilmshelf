package app.nur.watch;

import android.content.SharedPreferences;
import androidx.wear.tiles.*;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.ActionBuilders.AndroidActivity;
import androidx.wear.protolayout.ActionBuilders.AndroidBooleanExtra;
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
        CounterSnapshot state = new CounterSnapshot(prefs, Session.running);
        String heading = state.title.isEmpty() ? "IlmShelf" : state.title;
        String status = state.armed ? "Awaiting Ruku" : state.live ? "Live" :
                state.title.isEmpty() ? "Counter" : "Last count";
        boolean idle = !state.live && !state.armed;
        String footer = idle ? (Session.calibrated(prefs) ? "▶ Start prayer" : "Calibrate")
                : time.isEmpty() ? "View session" : "Next · " + time;
        int width = request.getDeviceConfiguration().getScreenWidthDp();
        boolean compact = width > 0 && width < 200;
        Column column = new Column.Builder()
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .addContent(text(heading, compact ? 14 : 16, 0xffffdfa3))
                .addContent(text(status, 11, 0xffaad7c7))
                .addContent(text(state.rakats + (state.rakats == 1 ? " rakat" : " rakats"),
                        compact ? 22 : 26, 0xfffff7e4))
                .addContent(new Row.Builder().setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                    .addContent(metric("bow", state.bows, "Ruku"))
                    .addContent(metric("sujood", state.sujood, "sujood")).build())
                .addContent(text(footer, idle ? 13 : compact ? 10 : 11, idle ? 0xffffd888 : 0xffc0ded1))
                .build();
        Clickable open = new Clickable.Builder().setId("counter")
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(new AndroidActivity.Builder()
                        .addKeyToExtraMapping("startSession", new AndroidBooleanExtra.Builder().setValue(idle).build())
                        .setPackageName(getPackageName()).setClassName(Counter.class.getName()).build()).build())
                .build();
        Box.Builder face = new Box.Builder()
            .setWidth(expand()).setHeight(expand())
            .setModifiers(new Modifiers.Builder().setClickable(open).build())
            .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
            .addContent(new Image.Builder().setResourceId("arch").setWidth(expand()).setHeight(expand()).build())
            .addContent(column);
        if (state.live) {
            float degrees = Math.max(6, prefs.getInt("progress",0)*60);
            face.addContent(new Arc.Builder()
                    .setAnchorType(ARC_ANCHOR_START)
                    .addContent(new ArcLine.Builder().setLength(degrees(degrees)).setThickness(dp(4))
                            .setColor(argb(0xffffd888)).build())
                    .build());
        }
        Layout layout = new Layout.Builder().setRoot(face.build()).build();
        Timeline timeline = new Timeline.Builder().addTimelineEntry(new TimelineEntry.Builder()
            .setLayout(layout).build()).build();
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion("3")
            .setFreshnessIntervalMillis(60000).setTileTimeline(timeline).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion("3")
            .addIdToImageMapping("arch", resource(R.drawable.prayer_arch))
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
            return "IlmShelf tile";
        });
    }

    private static Text text(String value,int size,int color) {
        return new Text.Builder().setText(value).setFontStyle(new FontStyle.Builder()
            .setSize(sp(size)).setColor(argb(color)).build()).build();
    }
}
