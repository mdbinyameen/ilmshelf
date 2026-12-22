package app.nur.watch;

import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.ActionBuilders.AndroidActivity;
import androidx.wear.protolayout.ActionBuilders.AndroidBooleanExtra;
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
    static final int BACKGROUND = 0xff0b2527;
    static final int SURFACE = 0xff183739;
    static final int MINT = 0xffb7e2d4;
    static final int GOLD = 0xffffd888;
    static final int CREAM = 0xfffff4e4;

    static final int INK = 0xff131210;
    static final int TRACK = 0xff30271f;
    static final int MUTED = 0xffc9b9a4;
    static final int BRASS = 0xffe9bb7e;
    static final int COPPER = 0xffeea583;
    static final int OLIVE = 0xff232c24;
    static final int FOREGROUND = 0xff241810;
    private static final String VERSION = "4";

    int faceWidth(RequestBuilders.TileRequest request) {
        int width = request.getDeviceConfiguration().getScreenWidthDp();
        return width > 0 ? width : 192;
    }

    Box.Builder face(int color) {
        return new Box.Builder().setWidth(expand()).setHeight(expand())
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setBackground(background(color, 0)).build());
    }

    AndroidActivity.Builder activity(Class<?> screen) {
        return new AndroidActivity.Builder().setPackageName(getPackageName())
                .setClassName(screen.getName());
    }

    AndroidActivity.Builder reading(String section) {
        return activity(Readings.class).addKeyToExtraMapping("section",
                new AndroidStringExtra.Builder().setValue(section).build());
    }

    AndroidActivity.Builder counter(boolean start) {
        return activity(Counter.class).addKeyToExtraMapping("startSession",
                new AndroidBooleanExtra.Builder().setValue(start).build());
    }

    static Background background(int color, int radius) {
        return new Background.Builder().setColor(argb(color))
                .setCorner(new Corner.Builder().setRadius(dp(radius)).build()).build();
    }

    Box action(String id, String label, AndroidActivity.Builder target, int width, boolean primary) {
        Clickable open = new Clickable.Builder().setId(id)
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(target.build()).build()).build();
        return new Box.Builder().setWidth(dp(width)).setHeight(dp(48))
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setClickable(open)
                        .setSemantics(new Semantics.Builder().setContentDescription(label).setRole(SEMANTICS_ROLE_BUTTON).build())
                        .build())
                .addContent(new Box.Builder().setWidth(expand()).setHeight(dp(40))
                        .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                        .setModifiers(new Modifiers.Builder().setBackground(
                                background(primary ? COPPER : TRACK, 22)).build())
                        .addContent(text(label, 13, primary ? FOREGROUND : CREAM, 1)).build())
                .build();
    }

    static Arc arc(float start, float sweep, int color, int thickness) {
        return new Arc.Builder().setAnchorType(ARC_ANCHOR_START).setAnchorAngle(degrees(start))
                .addContent(new ArcLine.Builder().setLength(degrees(sweep)).setThickness(dp(thickness))
                        .setColor(argb(color)).build()).build();
    }

    ListenableFuture<TileBuilders.Tile> tile(Box.Builder face, long refreshMillis) {
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion(VERSION)
                .setFreshnessIntervalMillis(refreshMillis)
                .setTileTimeline(new Timeline.Builder().addTimelineEntry(new TimelineEntry.Builder()
                        .setLayout(new Layout.Builder().setRoot(face.build()).build()).build()).build()).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(
            RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion(VERSION).build());
    }

    static Column.Builder centeredColumn() {
        return new Column.Builder().setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER);
    }

    static Text text(String value, int size, int color, int lines) {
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
