package app.nur.watch;

import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import com.google.common.util.concurrent.ListenableFuture;

public class FactTile extends ReadingsTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        return dailyReading(request, "Fact", "Today’s fact", INK);
    }
}
