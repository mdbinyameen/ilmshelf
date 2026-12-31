package app.nur.daily;

import android.content.Intent;
import android.content.ActivityNotFoundException;
import android.os.Build;
import android.os.PowerManager;
import android.provider.Settings;
import android.view.HapticFeedbackConstants;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Vibrates through the view, so it needs no permission and follows the phone's touch feedback setting. */
@CapacitorPlugin(name="TouchFeedback")
public class TouchFeedback extends Plugin {
    static int effect(String kind, int sdk) {
        if ("done".equals(kind)) return sdk >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
        if ("tick".equals(kind)) return sdk >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
        return HapticFeedbackConstants.VIRTUAL_KEY; // a full click. The lighter ones cannot be felt on many phones.
    }

    @PluginMethod public void feel(PluginCall call) {
        int effect = effect(call.getString("kind"), Build.VERSION.SDK_INT);
        getActivity().runOnUiThread(() -> getBridge().getWebView().performHapticFeedback(effect));
        call.resolve();
    }

    /** Why the phone keeps still: "setting", "battery" or "". Android does not report it when it leaves a vibration out. */
    @PluginMethod public void blocked(PluginCall call) {
        boolean saving = getContext().getSystemService(PowerManager.class).isPowerSaveMode();
        String why = !allowed("haptic_feedback_enabled") || !allowed("vibrate_on") ? "setting" : saving ? "battery" : "";
        call.resolve(new JSObject().put("why", why));
    }
    private boolean allowed(String name) {
        try { return Settings.System.getInt(getContext().getContentResolver(), name, 1) != 0; }
        catch (SecurityException hidden) { return true; } // some phones do not let apps read it
    }

    @PluginMethod public void openSettings(PluginCall call) {
        try {
            getActivity().startActivity(new Intent(Settings.ACTION_SOUND_SETTINGS));
            call.resolve();
        } catch (ActivityNotFoundException missing) {
            call.reject("Open this screen from your phone’s Settings.", missing);
        }
    }
}
