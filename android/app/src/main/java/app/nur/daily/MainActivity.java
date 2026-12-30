package app.nur.daily;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        ProblemReport.watchForCrashes(getApplicationContext());
        registerPlugin(PrayerBridge.class);
        registerPlugin(ProblemReport.class);
        registerPlugin(ScanReader.class);
        registerPlugin(XRBridge.class);
        registerPlugin(QuranVoice.class);
        registerPlugin(LensDevices.class);
        registerPlugin(BackupFile.class);
        registerPlugin(UsageCounts.class);
        registerPlugin(TouchFeedback.class);
        if (BuildConfig.NIBRAS_PLAY_DELIVERY) registerPlugin(LibraryPacks.class);
        super.onCreate(state);
        if (BuildConfig.NIBRAS_PLAY_DELIVERY) {
            getBridge().setWebViewClient(new LibraryPackClient(getBridge()));
        }
        XRSpatialHost.install(this, getBridge().getWebView());
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override public void handleOnBackPressed() {
                getBridge().getWebView().evaluateJavascript(
                    "window.dispatchEvent(new Event('nibrasBack', {cancelable:true}))",
                    result -> { if ("true".equals(result)) moveTaskToBack(true); });
            }
        });
    }
}
