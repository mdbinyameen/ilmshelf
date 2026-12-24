package app.nur.watch;

import android.content.Context;
import androidx.health.services.client.HealthServices;
import androidx.health.services.client.PassiveListenerService;
import androidx.health.services.client.PassiveMonitoringClient;
import androidx.health.services.client.data.PassiveListenerConfig;
import androidx.health.services.client.data.DataType;
import androidx.health.services.client.data.UserActivityInfo;
import androidx.health.services.client.data.UserActivityState;
import com.google.common.util.concurrent.ListenableFuture;

public class PrayerActivityListener extends PassiveListenerService {
    private static volatile long passiveAt;

    @Override public void onUserActivityInfoReceived(UserActivityInfo info) {
        passiveAt = UserActivityState.USER_ACTIVITY_PASSIVE.equals(info.getUserActivityState())
                ? System.currentTimeMillis() : 0;
    }

    static boolean recentPassive() { return System.currentTimeMillis() - passiveAt < 60000; }

    static void listen(Context context, boolean enabled) {
        passiveAt = 0;
        try {
            PassiveMonitoringClient client = HealthServices.getClient(context).getPassiveMonitoringClient();
            ListenableFuture<Void> result = enabled
                    ? client.setPassiveListenerServiceAsync(PrayerActivityListener.class,
                        new PassiveListenerConfig.Builder()
                                .setDataTypes(java.util.Collections.singleton(DataType.STEPS))
                                .setShouldUserActivityInfoBeRequested(true).build())
                    : client.clearPassiveListenerServiceAsync();
            result.addListener(() -> {
                try { result.get(); }
                catch (Exception e) { android.util.Log.w("IlmShelf","Passive activity update unavailable", e); }
            }, context.getMainExecutor());
        } catch (RuntimeException e) {
            android.util.Log.w("IlmShelf","Health Services unavailable",e);
        }
    }
}
