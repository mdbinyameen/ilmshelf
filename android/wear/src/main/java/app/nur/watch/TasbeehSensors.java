package app.nur.watch;

import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

final class TasbeehSensors implements SensorEventListener {
    interface Receiver {
        void sample(double time, double acceleration, double rotation);
    }

    private final SensorManager manager;
    private final Receiver receiver;
    private double gyroTime = Double.NEGATIVE_INFINITY, rotation;
    private final TasbeehMotion.Sharp sharp = new TasbeehMotion.Sharp();
    private boolean active;

    TasbeehSensors(SensorManager manager, Receiver receiver) {
        this.manager = manager;
        this.receiver = receiver;
    }

    boolean start() {
        if (manager == null) return false;
        Sensor gyro = manager.getDefaultSensor(Sensor.TYPE_GYROSCOPE);
        Sensor linear = manager.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION);
        if (gyro == null || linear == null) return false;
        active = manager.registerListener(this, gyro, TasbeehMotion.SAMPLE_MICROS)
                && manager.registerListener(this, linear, TasbeehMotion.SAMPLE_MICROS);
        if (!active) stop();
        return active;
    }

    void stop() {
        active = false;
        if (manager != null) manager.unregisterListener(this);
    }

    @Override public void onSensorChanged(SensorEvent event) {
        if (!active) return;
        double time = event.timestamp / 1e9;
        double x = event.values[0], y = event.values[1], z = event.values[2];
        double magnitude = Math.sqrt(x * x + y * y + z * z);
        if (!Double.isFinite(magnitude)) return;
        if (event.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            gyroTime = time;
            rotation = magnitude;
        } else {
            receiver.sample(time, sharp.magnitude(time, x, y, z), Math.abs(time - gyroTime) < .12 ? rotation : Double.NaN);
        }
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) { }
}
