package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.Column;
import androidx.wear.tiles.RequestBuilders;
import androidx.wear.tiles.TileBuilders;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONObject;
import static androidx.wear.protolayout.DimensionBuilders.dp;

public class ReadingsTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        return dailyReading(request, "Ayah", "Ayah of the day", OLIVE);
    }

    protected ListenableFuture<TileBuilders.Tile> dailyReading(RequestBuilders.TileRequest request,
            String label, String heading, int color) {
        JSONObject card = Daily.card(Daily.cards(Plan.store(this)), label);
        int width = Math.min(166, Math.round(faceWidth(request) * .77f));
        Column.Builder content = centeredColumn().setWidth(dp(width))
                .addContent(text(heading, 14, BRASS, 1)).addContent(gap(5));
        if (card == null) {
            content.addContent(text("Open IlmShelf on your phone to sync", 13, CREAM, 3));
        } else {
            String arabic = card.optString("arabic");
            String excerpt = card.optString("text");
            if (excerpt.isEmpty()) {
                String body = card.optString("body").trim();
                String[] lines = body.split("\\R", 3);
                if ("Ayah".equals(label) && lines.length >= 2 && lines[0].matches(".*[\u0600-\u06ff].*")) {
                    arabic = lines[0];
                    excerpt = lines[1];
                } else {
                    excerpt = body.replaceAll("\\s+", " ");
                }
            }
            if (!arabic.isEmpty()) {
                content.addContent(text(arabic, 18, CREAM, 1)).addContent(gap(3));
            }
            content.addContent(text(excerpt, 13, CREAM, arabic.isEmpty() ? 3 : 2));
            String source = card.optString("source").trim();
            if (!source.isEmpty()) content.addContent(text(source, 10, MUTED, 1));
        }
        content.addContent(action("reading", "Read on watch", reading(label), 116, true));
        return tile(face(color).addContent(content.build()), 15 * 60_000L);
    }
}
