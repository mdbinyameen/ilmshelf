package app.nur.watch;
import android.app.Activity;
import android.os.*;
import android.content.SharedPreferences;
import android.hardware.*;
import android.view.*;
import android.widget.*;

public class Counter extends Activity implements SensorEventListener {
    SensorManager manager;
    SharedPreferences prefs;
    TextView dial,status;
    Button action,train,reset,kind;
    LinearLayout panel;
    int count,n,type;
    String[] kinds={"Fard","Sunnah","Nafl","Witr"};
    boolean active;
    float x,y,z;
    double end;
    Pair pair;
    int dp(int v){return Math.round(getResources().getDisplayMetrics().density*v);}
    Button button(LinearLayout row,String label,Runnable run){
        Button b=new Button(this);
        b.setText(label);b.setAllCaps(false);b.setMinWidth(0);b.setMinimumWidth(0);
        b.setPadding(0,0,0,0);b.setTextSize(14);b.setOnClickListener(v->run.run());
        row.addView(b,new LinearLayout.LayoutParams(row==panel?-1:0,dp(38),row==panel?0:1));
        return b;
    }
    TextView text(LinearLayout row,int size){
        TextView label=new TextView(this);label.setGravity(Gravity.CENTER);
        label.setTextSize(size);label.setTextColor(0xffa5f1d6);row.addView(label);return label;
    }
    public void onCreate(Bundle state){
        super.onCreate(state);
        prefs=getPreferences(0);manager=getSystemService(SensorManager.class);
        ScrollView scroll=new ScrollView(this);
        panel=new LinearLayout(this);panel.setGravity(Gravity.CENTER_HORIZONTAL);
        panel.setOrientation(LinearLayout.VERTICAL);
        int gap=getResources().getConfiguration().screenWidthDp/7;
        panel.setPadding(dp(gap),dp(20),dp(gap),dp(36));
        scroll.addView(panel);setContentView(scroll);
        LinearLayout row=new LinearLayout(this);row.setGravity(Gravity.CENTER);
        panel.addView(row);
        button(row,"−",()->setCount(count-1));
        dial=text(row,33);setCount(prefs.getInt("count",0));
        button(row,"+",()->setCount(count+1));
        status=text(panel,12);
        action=button(panel,"Start",()->{if(active) stop("Review count");else start(!prefs.contains("x"));});
        train=button(panel,"Calibrate",()->start(true));
        type=prefs.getInt("type",0);
        kind=button(panel,kinds[type],()->{
            type=(type+1)%4;prefs.edit().putInt("type",type).apply();kind.setText(kinds[type]);
        });
        reset=button(panel,"Reset",()->setCount(0));
        text(panel,12).setText("Practice first. Tap Calibrate and hold sujood until vibration. Stand and tap Start. Two detected prostrations add one. Review the estimate.");
        stop("Nibras · "+kinds[type]);
    }
    void setCount(int value){
        count=Math.max(0,value);dial.setText(" "+count+" ");prefs.edit().putInt("count",count).apply();
    }
    void stop(String message){
        active=false;manager.unregisterListener(this);panel.setKeepScreenOn(false);
        status.setText(message);action.setText(prefs.contains("x")?"Start":"Calibrate");
        train.setVisibility(prefs.contains("x")?0:8);kind.setVisibility(0);reset.setVisibility(0);
    }
    void start(boolean calibrate){
        Sensor sensor=manager.getDefaultSensor(Sensor.TYPE_ACCELEROMETER);
        if(sensor==null || !manager.registerListener(this,sensor,50000)){stop("Sensor unavailable");return;}
        active=true;pair=new Pair();panel.setKeepScreenOn(true);
        train.setVisibility(8);reset.setVisibility(8);kind.setVisibility(8);
        action.setText("Stop");n=0;
        end=calibrate?SystemClock.elapsedRealtime()/1000.0+8:0;
        x=calibrate?0:prefs.getFloat("x",0);
        y=calibrate?0:prefs.getFloat("y",0);
        z=calibrate?0:prefs.getFloat("z",0);
        status.setText("Waiting for motion");
    }
    protected void onPause(){if(active)stop("Paused · review");super.onPause();}
    public void onAccuracyChanged(Sensor sensor,int accuracy){}
    public void onSensorChanged(SensorEvent e){
        if(!active)return;
        double t=e.timestamp/1e9;
        float a=e.values[0],b=e.values[1],c=e.values[2];
        double g=Math.sqrt(a*a+b*b+c*c);
        if(end>0){
            status.setText("Hold sujood · "+Math.max(0,(int)Math.ceil(end-t))+"s");
            if(t>=end-1 && Math.abs(g-9.81)<1.2){x+=a/g;y+=b/g;z+=c/g;n++;}
            if(t>=end){
                float length=(float)Math.sqrt(x*x+y*y+z*z);
                if(n<10 || length/n<0.99){stop("Unsteady · retry");return;}
                prefs.edit().putFloat("x",x/length).putFloat("y",y/length).putFloat("z",z/length).apply();
                stop("Ready · stand up");
                getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(200,-1));
            }
        } else if(Math.abs(g-9.81)<1.4){
            if(pair.sample((a*x+b*y+c*z)/g,t))setCount(count+1);
            status.setText(kinds[type]+(pair.first<0?" · 1st sujood":" · 2nd sujood"));
        } else pair.since=-1;
    }
}
