package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.ModifiersBuilders.*;
import androidx.wear.tiles.*;
import com.google.common.util.concurrent.ListenableFuture;
import org.json.JSONArray;
import org.json.JSONObject;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.*;

public class ReadingsTile extends NibrasTile {
    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        JSONArray cards = Daily.cards(Plan.store(this));
        JSONObject ayah = Daily.card(cards, "Ayah");
        JSONObject hadith = Daily.card(cards, "Hadith summary");
        int screenWidth = request.getDeviceConfiguration().getScreenWidthDp();
        int width = screenWidth > 0 ? Math.min(172, Math.round(screenWidth * .78f)) : 144;
        Column.Builder content = centeredColumn().setWidth(dp(width))
                .addContent(text("Daily readings", 14, GOLD, 1)).addContent(gap(6));
        if (ayah == null && hadith == null) {
            content.addContent(text("Open IlmShelf on your phone to sync", 13, MINT, 3));
        } else {
            if (ayah != null) content.addContent(card("Ayah", ayah));
            if (ayah != null && hadith != null) content.addContent(gap(5));
            if (hadith != null) content.addContent(card("Hadith", hadith));
            content.addContent(gap(6)).addContent(text("Read on watch", 11, GOLD, 1));
        }
        return tile("readings", Readings.class, new Box.Builder().addContent(content.build()), 15 * 60_000L);
    }

    private static Column card(String label, JSONObject reading) {
        String source = reading.optString("source").trim();
        String title = source.isEmpty() ? label : label + " · " + source;
        return centeredColumn().setWidth(expand()).setModifiers(new Modifiers.Builder()
                    .setBackground(new Background.Builder().setColor(argb(SURFACE))
                            .setCorner(new Corner.Builder().setRadius(dp(12)).build()).build())
                    .setPadding(new Padding.Builder().setAll(dp(4)).build()).build())
                .addContent(text(title, 11, MINT, 1))
                .addContent(text(reading.optString("body").replaceAll("\\s+", " ").trim(), 12, CREAM, 2))
                .build();
    }
}
