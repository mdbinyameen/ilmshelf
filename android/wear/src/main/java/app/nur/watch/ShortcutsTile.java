package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.Row;
import androidx.wear.protolayout.LayoutElementBuilders.Spacer;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import com.google.common.util.concurrent.ListenableFuture;
import static androidx.wear.protolayout.DimensionBuilders.dp;

public class ShortcutsTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        int width = Math.min(81, Math.round(faceWidth(request) * .39f));
        return tile(face(INK).addContent(centeredColumn()
                .addContent(text("IlmShelf", 16, BRASS, 1)).addContent(gap(3))
                .addContent(new Row.Builder()
                        .addContent(action("prayer", "Prayer", counter(false), width, true))
                        .addContent(new Spacer.Builder().setWidth(dp(5)).build())
                        .addContent(action("tasbeeh", "Tasbeeh", activity(Tasbeeh.class), width, false)).build())
                .addContent(new Row.Builder()
                        .addContent(action("ayah", "Daily ayah", reading("Ayah"), width, false))
                        .addContent(new Spacer.Builder().setWidth(dp(5)).build())
                        .addContent(action("fact", "Daily fact", reading("Fact"), width, false)).build())
                .build()), 0);
    }
}
