package app.nur.watch;

import android.app.PendingIntent;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.RemoteException;
import androidx.wear.watchface.complications.data.*;
import androidx.wear.watchface.complications.datasource.*;

public class RakatComplication extends ComplicationDataSourceService {
    static void refresh(Context context) {
        ComplicationDataSourceUpdateRequester.create(context,
                new ComponentName(context, RakatComplication.class)).requestUpdateAll();
    }

    @Override public void onComplicationRequest(ComplicationRequest request,
                                                ComplicationRequestListener listener) {
        SharedPreferences prefs = Plan.store(this);
        CounterSnapshot state = new CounterSnapshot(prefs, Session.running);
        try {
            listener.onComplicationData(request.getComplicationType() == ComplicationType.SHORT_TEXT
                    ? data(state.rakats, state.armed ? "Armed" : state.live ? "Live" : "Rakats", true) : null);
        } catch (RemoteException error) {
            android.util.Log.w("IlmShelf", "Could not update watch face", error);
        }
    }

    @Override public ComplicationData getPreviewData(ComplicationType type) {
        return type == ComplicationType.SHORT_TEXT ? data(2, "Rakats", false) : null;
    }

    private ShortTextComplicationData data(int count, String label, boolean tappable) {
        ShortTextComplicationData.Builder builder = new ShortTextComplicationData.Builder(
                new PlainComplicationText.Builder(Integer.toString(count)).build(),
                new PlainComplicationText.Builder(count + " estimated rakats").build());
        builder.setTitle(new PlainComplicationText.Builder(label).build());
        if (tappable) builder.setTapAction(PendingIntent.getActivity(this, 2,
                new Intent(this, Counter.class), PendingIntent.FLAG_IMMUTABLE));
        return builder.build();
    }
}
