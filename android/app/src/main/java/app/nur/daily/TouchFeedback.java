package app.nur.daily;

import android.os.Build;
import android.view.HapticFeedbackConstants;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;

/** Vibrates through the view, so it needs no permission and follows the phone's touch feedback setting. */
@CapacitorPlugin(name="TouchFeedback")
public class TouchFeedback extends Plugin {
    static int effect(String kind, int sdk) {
        if ("done".equals(kind)) return sdk >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.LONG_PRESS;
        if ("tick".equals(kind)) return sdk >= 34 ? HapticFeedbackConstants.SEGMENT_FREQUENT_TICK : HapticFeedbackConstants.CLOCK_TICK;
        return HapticFeedbackConstants.CONTEXT_CLICK;
    }

    @PluginMethod public void feel(PluginCall call) {
        int effect = effect(call.getString("kind"), Build.VERSION.SDK_INT);
        getActivity().runOnUiThread(() -> getBridge().getWebView().performHapticFeedback(effect));
        call.resolve();
    }
}
