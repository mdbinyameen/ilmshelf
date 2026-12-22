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
    static final int BACKGROUND = 0xff172324;
    static final int SURFACE = 0xff223231;
    static final int MINT = 0xffc6decf;
    static final int GOLD = 0xffeac193;
    static final int CREAM = 0xfff7efdf;

    static final int INK = 0xff172324;
    static final int OLIVE = 0xff223231;
    static final int TRACK = 0xff314440;
    static final int MUTED = 0xffb7c7c3;
    static final int BRASS = 0xffeac193;
    static final int COPPER = 0xffeac193;
    static final int FOREGROUND = 0xff30241a;
    private static final String VERSION = "8";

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
        return activity(Readings.class).addKeyToExtraMapping(Readings.EXTRA_SECTION,
                new AndroidStringExtra.Builder().setValue(section).build());
    }

    static Background background(int color, int radius) {
        return new Background.Builder().setColor(argb(color))
                .setCorner(new Corner.Builder().setRadius(dp(radius)).build()).build();
    }

    Box action(String id, String label, String detail, AndroidActivity.Builder target, int width, int surface) {
        boolean primary = surface == COPPER;
        int labelColor = primary ? FOREGROUND : CREAM;
        Column.Builder content = centeredColumn()
                .addContent(new Image.Builder().setResourceId(id).setWidth(dp(16)).setHeight(dp(16))
                        .setColorFilter(new ColorFilter.Builder().setTint(argb(primary ? FOREGROUND : BRASS)).build())
                        .build())
                .addContent(gap(2))
                .addContent(text(label, 12, labelColor, 1));
        if ("tasbeeh".equals(id) && !detail.isEmpty()) {
            content.addContent(text(detail, 9, MUTED, 1));
        }
        String description = detail.isEmpty() ? label : label + ", " + detail;
        Clickable open = new Clickable.Builder().setId(id)
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(target.build()).build()).build();
        return new Box.Builder().setWidth(dp(width)).setHeight(dp(49))
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setClickable(open)
                        .setSemantics(new Semantics.Builder().setContentDescription(description).setRole(SEMANTICS_ROLE_BUTTON).build())
                        .build())
                .addContent(new Box.Builder().setWidth(expand()).setHeight(dp(46))
                        .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER).setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                        .setModifiers(new Modifiers.Builder().setBackground(
                                background(surface, 21)).build())
                        .addContent(content.build()).build())
                .build();
    }

    ListenableFuture<TileBuilders.Tile> tile(Box.Builder face, long refreshMillis) {
        return completed(new TileBuilders.Tile.Builder().setResourcesVersion(VERSION)
                .setFreshnessIntervalMillis(refreshMillis)
                .setTileTimeline(new Timeline.Builder().addTimelineEntry(new TimelineEntry.Builder()
                        .setLayout(new Layout.Builder().setRoot(face.build()).build()).build()).build()).build());
    }

    @Override protected ListenableFuture<ResourceBuilders.Resources> onTileResourcesRequest(
            RequestBuilders.ResourcesRequest request) {
        return completed(new ResourceBuilders.Resources.Builder().setVersion(VERSION)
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
