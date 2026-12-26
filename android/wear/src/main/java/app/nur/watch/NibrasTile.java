package app.nur.watch;

import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.ActionBuilders.AndroidActivity;
import androidx.wear.protolayout.ActionBuilders.AndroidStringExtra;
import androidx.wear.protolayout.ActionBuilders.LaunchAction;
import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.ModifiersBuilders.*;
import androidx.wear.protolayout.TimelineBuilders.*;
import androidx.wear.tiles.*;
import com.google.common.util.concurrent.ListenableFuture;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.*;
import static androidx.wear.protolayout.LayoutElementBuilders.*;
import static androidx.wear.protolayout.ModifiersBuilders.SEMANTICS_ROLE_BUTTON;

abstract class NibrasTile extends TileService {
    // Also used by the watch activities.
    static final int BACKGROUND = 0xff131629;
    static final int SURFACE = 0xff1d2139;
    static final int CREAM = 0xfff1eefc;

    static final int INK = 0xff131629;
    static final int OLIVE = 0xff1d2139;
    static final int TRACK = 0xff343956;
    static final int MUTED = 0xffb3afce;
    static final int BRASS = 0xfff8c46c;
    static final int COPPER = 0xfff8c46c;
    static final int FOREGROUND = 0xff2a1c05;
    private static final String VERSION = "10-";

    /** Whether the ring has the horizon and the time of every prayer. */
    boolean labels() { return false; }

    int faceWidth(RequestBuilders.TileRequest request) {
        int width = request.getDeviceConfiguration().getScreenWidthDp();
        return width > 0 ? width : 192;
    }

    /** A face filled with the sky of the hour. A tap outside the buttons opens the given screen. */
    Box.Builder sky(AndroidActivity.Builder target, String description) {
        Clickable open = new Clickable.Builder().setId("sky")
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(target.build()).build()).build();
        return new Box.Builder().setWidth(expand()).setHeight(expand())
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setClickable(open).setBackground(background(INK, 0))
                        .setSemantics(new Semantics.Builder().setContentDescription(description).build()).build())
                .addContent(new Image.Builder().setResourceId("sky").setWidth(expand()).setHeight(expand())
                        .setContentScaleMode(CONTENT_SCALE_MODE_CROP).build());
    }

    /** The current prayer with the next below it, or only the next one between sunrise and Dhuhr. */
    static String[] words(android.content.Context context) {
        org.json.JSONObject current = Plan.currentPrayer(context), next = nextPrayer(context);
        if (next == null) return new String[] { "IlmShelf", "Send times from phone" };
        String at = android.text.format.DateFormat.getTimeFormat(context).format(new java.util.Date(start(next)));
        return current == null ? new String[] { next.optString("name"), "at " + at }
                : new String[] { current.optString("name") + " now", next.optString("name") + " " + at };
    }

    /** The next prayer by its own time. Plan.next uses the time when counting begins, which can be later. */
    static org.json.JSONObject nextPrayer(android.content.Context context) {
        try {
            org.json.JSONArray plan = new org.json.JSONArray(Plan.store(context).getString("plan", "[]"));
            for (int i = 0; i < plan.length(); i++)
                if (start(plan.getJSONObject(i)) > System.currentTimeMillis()) return plan.getJSONObject(i);
        } catch (org.json.JSONException ignored) { }
        return null;
    }

    static long start(org.json.JSONObject row) { return row.optLong("startsAt", row.optLong("at")); }

    /** The sun moves every ten minutes, and the words change when a prayer begins or ends. */
    static long untilChange(android.content.Context context) {
        long now = System.currentTimeMillis(), wait = 600_000;
        try {
            org.json.JSONArray plan = new org.json.JSONArray(Plan.store(context).getString("plan", "[]"));
            for (int i = 0; i < Math.min(12, plan.length()); i++)
                for (long at : new long[] { start(plan.getJSONObject(i)), plan.getJSONObject(i).optLong("endsAt") })
                    if (at > now) wait = Math.min(wait, at - now + 1000);
        } catch (org.json.JSONException ignored) { }
        return wait;
    }

    AndroidActivity.Builder activity(Class<?> screen) {
        return new AndroidActivity.Builder().setPackageName(getPackageName())
                .setClassName(screen.getName());
    }

    AndroidActivity.Builder reading(String section) {
        return activity(Readings.class).addKeyToExtraMapping(Readings.EXTRA_SECTION,
                new AndroidStringExtra.Builder().setValue(section).build());
    }

    static Background background(int color, int radius) {
        return new Background.Builder().setColor(argb(color))
                .setCorner(new Corner.Builder().setRadius(dp(radius)).build()).build();
    }

    Box action(String id, String label, String detail, AndroidActivity.Builder target, int size, boolean primary) {
        Clickable open = new Clickable.Builder().setId(id)
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(target.build()).build()).build();
        return new Box.Builder().setWidth(dp(size)).setHeight(dp(size))
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setClickable(open)
                        .setBackground(background(primary ? COPPER : 0xd92b3052, size / 2))
                        .setSemantics(new Semantics.Builder().setContentDescription(detail.isEmpty() ? label : label + ", " + detail)
                                .setRole(SEMANTICS_ROLE_BUTTON).build()).build())
                .addContent(centeredColumn()
                        .addContent(new Image.Builder().setResourceId(id).setWidth(dp(18)).setHeight(dp(18))
                                .setColorFilter(new ColorFilter.Builder().setTint(argb(primary ? FOREGROUND : BRASS)).build()).build())
                        .addContent(text(label, getResources().getConfiguration().fontScale > 1.1f ? 9 : 10, primary ? FOREGROUND : CREAM, 1)).build())
                .build();
    }

    ListenableFuture<TileBuilders.Tile> tile(Box.Builder face, long refreshMillis) {
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion(VERSION + Sky.version(this))
                .setFreshnessIntervalMillis(refreshMillis)
                .setTileTimeline(new Timeline.Builder().addTimelineEntry(new TimelineEntry.Builder()
                        .setLayout(new Layout.Builder().setRoot(face.build()).build()).build()).build()).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(
            RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion(request.getVersion())
                .addIdToImageMapping("sky", new ResourceBuilders.ImageResource.Builder().setInlineResource(
                        new ResourceBuilders.InlineImageResource.Builder().setData(Sky.file(this, labels())).setWidthPx(454).setHeightPx(454)
                                .setFormat(ResourceBuilders.IMAGE_FORMAT_UNDEFINED).build()).build())
                .addIdToImageMapping("prayer", tileIcon(R.drawable.ic_tile_prayer))
                .addIdToImageMapping("tasbeeh", tileIcon(R.drawable.ic_tile_tasbeeh))
                .addIdToImageMapping("ayah", tileIcon(R.drawable.ic_tile_ayah))
                .addIdToImageMapping("fact", tileIcon(R.drawable.ic_tile_fact))
                .build());
    }

    private static ResourceBuilders.ImageResource tileIcon(int drawable) {
        return new ResourceBuilders.ImageResource.Builder()
                .setAndroidResourceByResId(new ResourceBuilders.AndroidImageResourceByResId.Builder()
                        .setResourceId(drawable).build())
                .build();
    }

    static Column.Builder centeredColumn() {
        return new Column.Builder().setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER);
    }

    static Text text(String value, float size, int color, int lines) {
        return new Text.Builder().setText(value).setMaxLines(lines)
                .setMultilineAlignment(TEXT_ALIGN_CENTER).setOverflow(TEXT_OVERFLOW_ELLIPSIZE_END)
                .setFontStyle(new FontStyle.Builder().setSize(sp(size)).setColor(argb(color)).build()).build();
    }

    static Spacer gap(int height) {
        return new Spacer.Builder().setHeight(dp(height)).build();
    }

    private static <T> ListenableFuture<T> completed(T value) {
        return CallbackToFutureAdapter.getFuture(completer -> {
            completer.set(value);
            return "IlmShelf tile";
        });
    }
}
