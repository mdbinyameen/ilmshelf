package app.nur.daily;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import android.view.WindowManager;

@CapacitorPlugin(name="PrayerBridge")
public class PrayerBridge extends Plugin {
    @PluginMethod public void publish(PluginCall call) {
        var editor = getContext().getSharedPreferences("prayer", 0).edit();
        for (String k : new String[]{"title","day","text"}) editor.putString(k, call.getString(k,""));
        editor.apply();
        PrayerWidget.refresh(getContext());
        call.resolve();
    }
    @PluginMethod public void awake(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            var w = getActivity().getWindow();
            if (call.getBoolean("on",false)) w.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            else w.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            call.resolve();
        });
    }
}
