package app.nur.daily;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(PrayerBridge.class);
        registerPlugin(ScanReader.class);
        super.onCreate(state);
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript(
                    "window.dispatchEvent(new Event('nibrasBack', {cancelable:true}))",
                    result -> { if ("true".equals(result)) moveTaskToBack(true); });
            }
        });
    }
}
