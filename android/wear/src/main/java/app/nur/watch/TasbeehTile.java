package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.Box;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import com.google.common.util.concurrent.ListenableFuture;

public class TasbeehTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        android.content.SharedPreferences prefs = Plan.store(this);
        int count = Tasbeeh.count(prefs);
        int target = Tasbeeh.size(prefs);
        int step = TasbeehRules.step(count, target);
        boolean counting = TasbeehService.mode() == TasbeehService.COUNTING;
        Box.Builder face = face(INK).addContent(arc(0, 360, TRACK, 5));
        if (step > 0) face.addContent(arc(0, 360f * step / target, COPPER, 5));
        face.addContent(centeredColumn()
                .addContent(text(counting ? "Tasbeeh · Auto" : "Tasbeeh", 14, BRASS, 1))
                .addContent(text(Integer.toString(step), faceWidth(request) < 200 ? 38 : 44, CREAM, 1))
                .addContent(text("of " + target + " · " + Tasbeeh.roundLabel(count, target), 11, MUTED, 1))
                .addContent(gap(2))
                .addContent(action("tasbeeh", counting ? "View count"
                        : count == 0 ? "Start counting" : "Continue counting", activity(Tasbeeh.class), 132, true))
                .build());
        return tile(face, 0);
    }
}
