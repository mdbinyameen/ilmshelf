package app.nur.watch;

import android.app.*;
import android.content.*;
import android.hardware.*;
import android.os.*;
import androidx.wear.tiles.TileService;

public class Session extends Service  {
    static boolean running;
    private String name;
    private MotionInput motion;
    private boolean manual;
    private int baseCount, baseBows, baseSujood;
    private Pair pair;
    private PowerManager.WakeLock lock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long lastSample, startedAt, startElapsed;
    private final Runnable check = new Runnable() {
        public void run() {
            if(SystemClock.elapsedRealtime()-lastSample>5000) {
                finish("Sensor stopped");
                stopSelf();
            } else handler.postDelayed(this,3000);
        }
    };
    static Pair load(SharedPreferences prefs) {
        double[][] poses=new double[3][3];
        for(int i=0;i<3;i++)
            for(int j=0;j<3;j++) poses[i][j]=prefs.getFloat("pose"+i+j,0);
        return new Pair(poses);
    }
    @Override public IBinder onBind(Intent intent) {return null;}
    @Override public int onStartCommand(Intent intent,int flags,int id) {
        if("stop".equals(intent.getAction())) {stopSelf();return START_NOT_STICKY;}
        if(running) return START_NOT_STICKY;
        name=intent.getStringExtra("name");
        manual=intent.getBooleanExtra("manual",false);
        NotificationChannel channel=new NotificationChannel("count","Prayer counter",NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        startForeground(10,notification("Starting counter"));
        SharedPreferences prefs=Plan.store(this);
        if((!manual && !prefs.getBoolean("auto",false)) || !prefs.contains("pose22") || Counter.manual) {
            stopSelf();
            return START_NOT_STICKY;
        }
        pair=load(prefs);
        baseCount=prefs.getInt("count",0);
        baseBows=prefs.getInt("bows",0);
        baseSujood=prefs.getInt("sujood",0);
        motion=new MotionInput(getSystemService(SensorManager.class),this::sample);
        if(!motion.start()) {
            finish("Sensor unavailable");
            stopSelf();
            return START_NOT_STICKY;
        }
        startedAt = System.currentTimeMillis();
        startElapsed = SystemClock.elapsedRealtime();
        running=true;
        TileService.getUpdater(this).requestUpdate(PrayerTile.class);
        lock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Nibras:Prayer");
        int duration="Test".equals(name) ? 3*60000 : 20*60000;
        lock.acquire(duration+5000L);
        lastSample=SystemClock.elapsedRealtime();
        handler.postDelayed(check,3000);
        handler.postDelayed(()->stopSelf(),duration);
        report();
        RakatComplication.refresh(this);
        return START_NOT_STICKY;
    }
    private Notification notification(String message) {
        int flags=PendingIntent.FLAG_IMMUTABLE;
        PendingIntent open=PendingIntent.getActivity(this,0,new Intent(this,Counter.class),flags);
        PendingIntent stop=PendingIntent.getService(this,1,new Intent(this,Session.class).setAction("stop"),flags);
        return new Notification.Builder(this,"count").setSmallIcon(R.drawable.nibras)
            .setContentTitle("Nibras · "+name).setContentText(message).setContentIntent(open)
            .setOngoing(true).setOnlyAlertOnce(true)
            .addAction(new Notification.Action.Builder(null,"Stop",stop).build()).build();
    }
    private String counts() {
        return pair.rakats+" rakats · "+pair.bows+" bows · "+pair.sujood+" sujood";
    }
    private void report() {
        String progress=counts()+" · Next "+pair.next();
        storeSession(progress, pair.next());
        getSystemService(NotificationManager.class).notify(10,notification(progress));
        TileService.getUpdater(this).requestUpdate(PrayerTile.class);
    }
    private void sample(double[] pose, double[] orientation, boolean moving, double time) {
        if(!running) return;
        lastSample=SystemClock.elapsedRealtime();
        int previous=pair.bows+pair.sujood;
        int previousRakats = pair.rakats;
        String next=pair.next();
        pair.sample(pose, orientation, moving, time);
        if (previous != pair.bows + pair.sujood) {
            if (manual) Plan.store(this).edit()
                    .putInt("count", baseCount + pair.rakats)
                    .putInt("bows", baseBows + pair.bows)
                    .putInt("sujood", baseSujood + pair.sujood).apply();
            report();
            if (pair.rakats != previousRakats) RakatComplication.refresh(this);
        } else if (!next.equals(pair.next())) report();
    }
    private void finish(String status) {
        running=false;
        boolean completed = status.endsWith("Review");
        storeSession(status, completed ? "Review estimate" : status);
        if (startedAt > 0) {
            Reports.record(this, startedAt, (SystemClock.elapsedRealtime() - startElapsed) / 1000,
                    name, pair, manual, !completed);
            startedAt = 0;
        }
    }
    private void storeSession(String status, String phase) {
        SharedPreferences.Editor edit = Plan.store(this).edit()
                .putString("sessionTitle", name)
                .putString("sessionPhase", phase)
                .putString("last", name + " · " + status);
        if (pair != null) edit.putInt("sessionRakats", pair.rakats)
                .putInt("sessionBows", pair.bows).putInt("sessionSujood", pair.sujood);
        edit.apply();
    }

    @Override public void onDestroy() {
        if(running) finish(counts()+" · Review");
        if(motion!=null)motion.stop();
        RakatComplication.refresh(this);
        TileService.getUpdater(this).requestUpdate(PrayerTile.class);
        handler.removeCallbacksAndMessages(null);
        if(lock!=null && lock.isHeld())lock.release();
        super.onDestroy();
    }
}
