package app.nur.watch;

import android.app.*;
import android.content.*;
import android.hardware.*;
import android.os.*;

public class Session extends Service implements SensorEventListener {
    static boolean running;
    private String name;
    private SensorManager manager;
    private Pair pair;
    private PowerManager.WakeLock lock;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private long lastSample;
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
        NotificationChannel channel=new NotificationChannel("count","Prayer counter",NotificationManager.IMPORTANCE_LOW);
        getSystemService(NotificationManager.class).createNotificationChannel(channel);
        startForeground(10,notification("Starting counter"));
        SharedPreferences prefs=Plan.store(this);
        if(!prefs.getBoolean("auto",false) || !prefs.contains("pose22") || Counter.manual) {
            stopSelf();
            return START_NOT_STICKY;
        }
        pair=load(prefs);
        manager=getSystemService(SensorManager.class);
        Sensor sensor=manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if(sensor==null || !manager.registerListener(this,sensor,50000)) {
            finish("Sensor unavailable");
            stopSelf();
            return START_NOT_STICKY;
        }
        running=true;
        lock=getSystemService(PowerManager.class).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK,"Nibras:Prayer");
        int duration="Test".equals(name) ? 3*60000 : 20*60000;
        lock.acquire(duration+5000L);
        lastSample=SystemClock.elapsedRealtime();
        handler.postDelayed(check,3000);
        handler.postDelayed(()->stopSelf(),duration);
        report();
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
        Plan.store(this).edit().putString("last",name+" · "+counts()).apply();
        getSystemService(NotificationManager.class).notify(10,notification(counts()));
    }
    @Override public void onAccuracyChanged(Sensor sensor,int accuracy) {}
    @Override public void onSensorChanged(SensorEvent e) {
        if(!running) return;
        lastSample=SystemClock.elapsedRealtime();
        int previous=pair.bows+pair.sujood;
        pair.sample(Pair.unit(e.values[0],e.values[1],e.values[2]),e.timestamp/1e9);
        if(previous!=pair.bows+pair.sujood) report();
    }
    private void finish(String status) {
        running=false;
        Plan.store(this).edit().putString("last",name+" · "+status).apply();
    }
    @Override public void onDestroy() {
        if(running) finish(counts()+" · Review");
        if(manager!=null)manager.unregisterListener(this);
        handler.removeCallbacksAndMessages(null);
        if(lock!=null && lock.isHeld())lock.release();
        super.onDestroy();
    }
}
