package app.nur.daily;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override public void onCreate(android.os.Bundle state) {
        registerPlugin(PrayerBridge.class);
        registerPlugin(ScanReader.class);
        super.onCreate(state);
    }
}
