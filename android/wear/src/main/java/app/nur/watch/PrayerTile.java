package app.nur.watch;

import androidx.wear.protolayout.LayoutElementBuilders.*;
import androidx.wear.protolayout.TypeBuilders.*;
import androidx.wear.protolayout.expression.DynamicBuilders.*;
import androidx.wear.tiles.*;
import com.google.common.util.concurrent.ListenableFuture;
import java.time.ZoneId;
import static androidx.wear.protolayout.ColorBuilders.argb;
import static androidx.wear.protolayout.DimensionBuilders.*;
import static androidx.wear.protolayout.LayoutElementBuilders.*;

/** The day as a ring: the horizon across the middle, and every prayer with its time where it stands. */
public class PrayerTile extends NibrasTile {
    @Override boolean labels() { return true; }

    @Override protected ListenableFuture<TileBuilders.Tile> onTileRequest(RequestBuilders.TileRequest request) {
        String[] words = words(this);
        long[] times = Sky.times(this);
        StringBuilder spoken = new StringBuilder(String.join(", ", words));
        for (int i = 0; i < 5; i++) if (times[i] > 0) spoken.append(", ").append(Reports.PRAYERS[i]).append(' ').append(Sky.clock(this, times[i]));
        String moon = Sky.moonWords(this);
        // The ring is a picture, so its words keep to its size. The app itself has the times in large text.
        float fit = faceWidth(request) / 227f / getResources().getConfiguration().fontScale;
        Column.Builder above = centeredColumn().addContent(now(13 * fit)).addContent(text(words[0], 21 * fit, CREAM, 1)).addContent(gap(Math.round(faceWidth(request) * .115f)));
        Column.Builder below = centeredColumn().addContent(gap(Math.round(faceWidth(request) * .135f))).addContent(text(words[1], 14 * fit, BRASS, 1));
        if (!moon.isEmpty()) below.addContent(gap(4)).addContent(text(moon, 11 * fit, 0xffc9d6ff, 1));
        return tile(sky(activity(WatchHome.class), spoken.toString()).addContent(new Column.Builder().setWidth(expand()).setHeight(expand())
                .addContent(half(above.build(), VERTICAL_ALIGN_BOTTOM)).addContent(half(below.build(), VERTICAL_ALIGN_TOP)).build()), untilChange(this));
    }

    private static Box half(LayoutElement content, int align) {
        return new Box.Builder().setWidth(expand()).setHeight(weight(1)).setHorizontalAlignment(HORIZONTAL_ALIGN_CENTER)
                .setVerticalAlignment(align).addContent(content).build();
    }

    /** The time now. The watch keeps it going, and one that cannot shows nothing instead of an old time. */
    private Text now(float size) {
        DynamicInstant now = DynamicInstant.platformTimeWithSecondsPrecision();
        DynamicInt32 hour = now.getHour(ZoneId.systemDefault());
        if (!android.text.format.DateFormat.is24HourFormat(this)) hour = hour.plus(11).rem(12).plus(1);
        DynamicString clock = hour.format().concat(DynamicString.constant(":"))
                .concat(now.getMinute(ZoneId.systemDefault()).format(new DynamicInt32.IntFormatter.Builder().setMinIntegerDigits(2).build()));
        return new Text.Builder().setText(new StringProp.Builder("").setDynamicValue(clock).build())
                .setLayoutConstraintsForDynamicText(new StringLayoutConstraint.Builder("00:00").build())
                .setFontStyle(new FontStyle.Builder().setSize(sp(size)).setColor(argb(MUTED)).build()).build();
    }
}
