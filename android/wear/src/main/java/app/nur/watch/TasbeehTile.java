package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.tiles.*;
import com.google.common.util.concurrent.ListenableFuture;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.*;
import static androidx.wear.protolayout.LayoutElementBuilders.*;

public class TasbeehTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        android.content.SharedPreferences prefs = Plan.store(this);
        int count = Tasbeeh.count(prefs);
        int step = TasbeehRules.step(count, Tasbeeh.size(prefs));
        float progress = 360f * step / Tasbeeh.size(prefs);
        Arc.Builder ring = new Arc.Builder().setAnchorType(ARC_ANCHOR_START)
                .addContent(new ArcLine.Builder().setLength(degrees(360)).setThickness(dp(4))
                        .setColor(argb(SURFACE)).build());
        Box.Builder face = new Box.Builder()
                .addContent(ring.build());
        if (progress > 0) {
            face.addContent(new Arc.Builder().setAnchorType(ARC_ANCHOR_START)
                    .addContent(new ArcLine.Builder().setLength(degrees(progress)).setThickness(dp(4))
                            .setColor(argb(GOLD)).build()).build());
        }
        int mode = TasbeehService.mode();
        String action = mode == TasbeehService.COUNTING ? "Auto counting"
                : count == 0 ? "Start counting" : "Continue counting";
        face.addContent(centeredColumn()
                .addContent(text("Tasbeeh", 15, GOLD, 1)).addContent(gap(4))
                .addContent(text(step + " / " + Tasbeeh.size(prefs), 29, CREAM, 1))
                .addContent(text(Tasbeeh.roundLabel(count, Tasbeeh.size(prefs)), 13, MINT, 1)).addContent(gap(8))
                .addContent(text(action, 12, GOLD, 1))
                .build());
        return tile("tasbeeh", Tasbeeh.class, face, 0);
    }
}
