package app.nur.watch;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.*;
import android.os.Build;
import android.os.RemoteException;
import android.text.format.DateFormat;
import androidx.wear.watchface.complications.data.*;
import androidx.wear.watchface.complications.datasource.*;
import java.util.Date;
import org.json.JSONObject;

/** The next prayer and its time, on any watch face that has room for it. */
public class PrayerComplication extends ComplicationDataSourceService {
    static void refresh(Context context) {
        ComplicationDataSourceUpdateRequester.create(context, new ComponentName(context, PrayerComplication.class)).requestUpdateAll();
    }

    @Override public void onComplicationRequest(ComplicationRequest request, ComplicationRequestListener listener) {
        JSONObject next = NibrasTile.nextPrayer(this);
        String time = "--";
        if (next != null) {
            time = clock(NibrasTile.start(next));
            // Watch faces ignore a timeline of coming prayers, so this asks again when the time begins.
            PendingIntent again = PendingIntent.getBroadcast(this, 4, new Intent(this, Plan.class).setAction(Plan.FACE), PendingIntent.FLAG_IMMUTABLE);
            AlarmManager alarms = getSystemService(AlarmManager.class);
            // It does not wake the watch: nobody sees the face then.
            if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) alarms.setExact(AlarmManager.RTC, NibrasTile.start(next), again);
            else alarms.set(AlarmManager.RTC, NibrasTile.start(next), again);
        }
        try {
            listener.onComplicationData(data(request.getComplicationType(), next == null ? "Prayer" : next.optString("name"), time, true));
        } catch (RemoteException error) {
            android.util.Log.w("IlmShelf", "Could not update watch face", error);
        }
    }

    @Override public ComplicationData getPreviewData(ComplicationType type) {
        return data(type, "Asr", "3:25", false);
    }

    private String clock(long at) {
        return DateFormat.format(DateFormat.is24HourFormat(this) ? "H:mm" : "h:mm", new Date(at)).toString();
    }

    private ComplicationData data(ComplicationType type, String name, String time, boolean tappable) {
        PlainComplicationText prayer = new PlainComplicationText.Builder(name).build(), at = new PlainComplicationText.Builder(time).build();
        PlainComplicationText spoken = new PlainComplicationText.Builder("Next prayer: " + name + " " + time).build();
        PendingIntent open = tappable ? PendingIntent.getActivity(this, 3, new Intent(this, WatchHome.class), PendingIntent.FLAG_IMMUTABLE) : null;
        if (type == ComplicationType.SHORT_TEXT) return new ShortTextComplicationData.Builder(at, spoken).setTitle(prayer).setTapAction(open).build();
        if (type == ComplicationType.LONG_TEXT) return new LongTextComplicationData.Builder(
                new PlainComplicationText.Builder(name + " " + time).build(), spoken)
                .setTitle(new PlainComplicationText.Builder("Next prayer").build()).setTapAction(open).build();
        return null;
    }
}
