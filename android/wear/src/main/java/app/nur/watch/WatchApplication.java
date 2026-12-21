package app.nur.watch;

public class WatchApplication extends android.app.Application {
    @Override public void onCreate() {
        super.onCreate();
        Plan.store(this).edit().putInt(TasbeehService.MODE, TasbeehService.OFF).apply();
    }
}
