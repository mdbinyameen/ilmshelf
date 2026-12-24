package app.nur.watch;

import android.app.Activity;
import android.app.AlertDialog;
import android.hardware.*;
import android.os.Bundle;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.WindowManager;
import android.widget.*;
import java.io.BufferedWriter;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;

public class TasbeehRecorder extends Activity implements SensorEventListener {
    private static final String[] LABELS = {"pinches", "slow", "normal", "fast", "walking", "typing", "drinking"};
    private SensorManager sensors;
    private BufferedWriter writer;
    private Path pending, destination;
    private Button start, mark, save;
    private TextView status;
    private String label;
    private char marker;
    private int samples, marks;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        if (!Session.traceAvailable(this)) {
            finish();
            return;
        }
        stopService(new android.content.Intent(this, TasbeehService.class));
        sensors = getSystemService(SensorManager.class);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(NibrasTile.BACKGROUND);
        LinearLayout panel = new LinearLayout(this);
        panel.setOrientation(LinearLayout.VERTICAL);
        panel.setGravity(Gravity.CENTER_HORIZONTAL);
        int inset = Math.round(getResources().getDisplayMetrics().density * 24);
        panel.setPadding(inset, inset, inset, inset);
        scroll.addView(panel);
        setContentView(scroll);

        status = new TextView(this);
        status.setGravity(Gravity.CENTER);
        status.setTextColor(NibrasTile.CREAM);
        status.setText("Tasbeeh motion trace");
        panel.addView(status);
        start = button(panel, "Choose recording", () -> new AlertDialog.Builder(this)
                .setTitle("Recording type")
                .setItems(LABELS, (dialog, index) -> begin(LABELS[index])).show());
        mark = button(panel, "Mark count", () -> {
            if (writer == null || !record(marker, SystemClock.elapsedRealtimeNanos(), "")) return;
            marks++;
            mark.setText("Mark " + (marker == 'p' ? "pinch" : "count") + " · " + marks);
        });
        save = button(panel, "Stop & save", () -> stop(true));
        refresh();
    }

    private Button button(LinearLayout panel, String label, Runnable action) {
        Button button = new Button(this);
        button.setText(label);
        button.setAllCaps(false);
        button.setOnClickListener(v -> action.run());
        panel.addView(button, new LinearLayout.LayoutParams(-1, -2));
        return button;
    }

    private boolean register(int type) {
        Sensor sensor = sensors.getDefaultSensor(type);
        return sensor != null && sensors.registerListener(this, sensor, 10_000, 0);
    }

    private void begin(String type) {
        label = type;
        marker = "pinches".equals(type) ? 'p'
                : "slow".equals(type) || "normal".equals(type) || "fast".equals(type) ? 'm' : '-';
        samples = marks = 0;
        destination = getFilesDir().toPath().resolve("tasbeeh-" + type + ".csv");
        pending = getFilesDir().toPath().resolve("tasbeeh-" + type + ".tmp");
        try {
            writer = Files.newBufferedWriter(pending);
            TasbeehMotion.Profile profile = Tasbeeh.profile(Plan.store(this));
            writer.write("# ilmshelf-tasbeeh-trace,1," + type + "," + profile.threshold + "," + profile.maximum
                    + "\nkind,sensor_ns,x,y,z\n");
        } catch (IOException failure) {
            stop(false);
            return;
        }
        if (!register(Sensor.TYPE_ACCELEROMETER) || !register(Sensor.TYPE_GYROSCOPE)) {
            stop(false);
            status.setText("Accelerometer or gyro unavailable");
            return;
        }
        register(Sensor.TYPE_LINEAR_ACCELERATION);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        mark.setText(marker == 'p' ? "Mark each pinch" : "Mark each count");
        status.setText("Recording · " + type);
        refresh();
    }

    private boolean record(char kind, long time, String axes) {
        try {
            writer.write(kind + "," + time + "," + axes + "\n");
            return true;
        } catch (IOException failure) {
            stop(false);
            return false;
        }
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (writer == null) return;
        char kind = event.sensor.getType() == Sensor.TYPE_ACCELEROMETER ? 'a'
                : event.sensor.getType() == Sensor.TYPE_GYROSCOPE ? 'g' : 'l';
        record(kind, event.timestamp, event.values[0] + "," + event.values[1] + "," + event.values[2]);
        if (++samples >= 100_000 && writer != null) stop(true);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }

    private void stop(boolean keep) {
        sensors.unregisterListener(this);
        BufferedWriter recording = writer;
        writer = null;
        try {
            if (recording != null) recording.close();
            if (keep && samples > 0) {
                Files.move(pending, destination, StandardCopyOption.ATOMIC_MOVE, StandardCopyOption.REPLACE_EXISTING);
                status.setText("Saved · " + label + (marker == '-' ? "" : " · " + marks + " marks"));
            } else {
                Files.deleteIfExists(pending);
                status.setText("Trace could not be saved");
            }
        } catch (IOException failure) {
            status.setText("Trace could not be saved");
        }
        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        refresh();
    }

    private void refresh() {
        start.setVisibility(writer == null ? android.view.View.VISIBLE : android.view.View.GONE);
        mark.setVisibility(writer != null && marker != '-' ? android.view.View.VISIBLE : android.view.View.GONE);
        save.setVisibility(writer != null ? android.view.View.VISIBLE : android.view.View.GONE);
    }

    @Override protected void onPause() {
        if (writer != null) stop(true);
        super.onPause();
    }
}
