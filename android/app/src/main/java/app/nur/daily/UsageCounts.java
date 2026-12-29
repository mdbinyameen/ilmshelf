package app.nur.daily;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.analytics.FirebaseAnalytics;
import com.google.firebase.installations.FirebaseInstallations;

/**
 * Sends anonymous counts to Google Analytics, only after the reader says yes. Firebase does not start by itself:
 * the manifest removes its start-up provider, and nothing here touches it before the first count.
 */
@CapacitorPlugin(name="UsageCounts")
public class UsageCounts extends Plugin {
    private SharedPreferences kept() { return getContext().getSharedPreferences("usage", Context.MODE_PRIVATE); }

    /** The google-services plugin adds these values from android/app/google-services.json. */
    private boolean available() {
        return !BuildConfig.QUEST && getContext().getResources()
            .getIdentifier("google_app_id", "string", getContext().getPackageName()) != 0;
    }

    private FirebaseAnalytics analytics() {
        if (FirebaseApp.getApps(getContext()).isEmpty()) FirebaseApp.initializeApp(getContext());
        return FirebaseAnalytics.getInstance(getContext());
    }

    static boolean plain(String value) { return value != null && value.matches("[a-z0-9_-]{1,36}"); }

    @PluginMethod public void state(PluginCall call) {
        call.resolve(new JSObject().put("available", available()));
    }

    @PluginMethod public void count(PluginCall call) {
        String tab = call.getString("tab"), translation = call.getString("translation"), second = call.getString("second");
        if (!available() || !plain(tab) || !plain(translation) || !plain(second)) { call.reject("Not counted"); return; }
        kept().edit().putBoolean("on", true).apply();
        FirebaseAnalytics analytics = analytics();
        analytics.setAnalyticsCollectionEnabled(true);
        analytics.setUserProperty("translation", translation);
        analytics.setUserProperty("second_translation", second);
        // Not a screen_view: Analytics starts after the app is open, takes it for a background app and drops those.
        analytics.logEvent("open_" + tab, null);
        call.resolve();
    }

    /** Stops counting and forgets the random IDs. Does nothing, and does not start Firebase, if counting never began. */
    @PluginMethod public void stop(PluginCall call) {
        if (available() && kept().getBoolean("on", false)) {
            FirebaseAnalytics analytics = analytics();
            analytics.setAnalyticsCollectionEnabled(false);
            analytics.resetAnalyticsData();
            FirebaseInstallations.getInstance().delete(); // tried once: offline, Google keeps an ID that no longer counts anything
            kept().edit().remove("on").apply();
        }
        call.resolve();
    }
}
