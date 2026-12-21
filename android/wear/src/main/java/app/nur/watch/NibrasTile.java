package app.nur.watch;

import androidx.concurrent.futures.CallbackToFutureAdapter;
import androidx.wear.protolayout.ResourceBuilders;
import androidx.wear.protolayout.ActionBuilders.AndroidActivity;
import androidx.wear.protolayout.ActionBuilders.LaunchAction;
import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.ModifiersBuilders.*;
import androidx.wear.protolayout.TimelineBuilders.*;
import androidx.wear.tiles.*;
import com.google.common.util.concurrent.ListenableFuture;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.*;
import static androidx.wear.protolayout.LayoutElementBuilders.*;

/** The visual treatment and launch behavior shared by the readings and Tasbeeh tiles. */
abstract class NibrasTile extends TileService {
    static final int BACKGROUND = 0xff0b2527;
    static final int SURFACE = 0xff183739;
    static final int GOLD = 0xffffd888;
    static final int MINT = 0xffb7e2d4;
    static final int CREAM = 0xfffff7e4;
    private static final String VERSION = "1";

    ListenableFuture<TileBuilders.Tile> tile(String id, Class<?> screen, Box.Builder face,
                                            long refreshMillis) {
        Clickable open = new Clickable.Builder().setId(id)
                .setOnClick(new LaunchAction.Builder().setAndroidActivity(new AndroidActivity.Builder()
                        .setPackageName(getPackageName()).setClassName(screen.getName()).build()).build())
                .build();
        face.setWidth(expand()).setHeight(expand())
                .setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(VERTICAL_ALIGN_CENTER)
                .setModifiers(new Modifiers.Builder().setClickable(open)
                        .setBackground(new Background.Builder().setColor(argb(BACKGROUND)).build()).build());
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
