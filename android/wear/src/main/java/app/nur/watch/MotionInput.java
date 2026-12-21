package app.nur.watch;

import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

/** Orientation and motion sampled on the watch. */
final class MotionInput implements SensorEventListener {
    interface Receiver {
        void accept(double[] pose, double[] orientation, boolean moving, double seconds);
    }

    private final SensorManager manager;
    private final Receiver receiver;
    private final float[] quaternion = new float[4];
    private double angularSpeed, linearSpeed;
    private double gyroTime = -1, linearTime = -1, attitudeTime = -1;
    private double[] attitude, filtered;
    private boolean gravity;

    MotionInput(SensorManager manager, Receiver receiver) {
        this.manager = manager;
        this.receiver = receiver;
    }

    private boolean register(int type) {
        Sensor sensor = manager.getDefaultSensor(type);
        return sensor != null && manager.registerListener(this, sensor, 25000);
    }

    boolean start() {
        gravity = register(Sensor.TYPE_GRAVITY);
        if (!gravity && !register(Sensor.TYPE_ACCELEROMETER)) return false;
        register(Sensor.TYPE_GYROSCOPE);
        register(Sensor.TYPE_LINEAR_ACCELERATION);
        register(Sensor.TYPE_GAME_ROTATION_VECTOR);
        return true;
    }

    void stop() { manager.unregisterListener(this); }

    @Override public void onSensorChanged(SensorEvent event) {
        double time = event.timestamp / 1e9;
        float x = event.values[0], y = event.values[1], z = event.values[2];
        switch (event.sensor.getType()) {
            case Sensor.TYPE_GYROSCOPE:
                angularSpeed = length(x, y, z);
                gyroTime = time;
                return;
            case Sensor.TYPE_LINEAR_ACCELERATION:
                linearSpeed = length(x, y, z);
                linearTime = time;
                return;
            case Sensor.TYPE_GAME_ROTATION_VECTOR:
                SensorManager.getQuaternionFromVector(quaternion, event.values);
                attitude = new double[]{quaternion[0], quaternion[1], quaternion[2], quaternion[3]};
                attitudeTime = time;
                return;
            default:
                double[] pose = Pair.unit(x, y, z);
                if (pose != null && !gravity) {
                    if (filtered == null) filtered = new double[]{x, y, z};
                    else {
                        filtered[0] += .32 * (x - filtered[0]);
                        filtered[1] += .32 * (y - filtered[1]);
                        filtered[2] += .32 * (z - filtered[2]);
                    }
                    pose = Pair.unit(filtered[0], filtered[1], filtered[2]);
                }
                boolean turning = Math.abs(time - gyroTime) < .15 && angularSpeed > 1.5;
                boolean shifting = Math.abs(time - linearTime) < .15 && linearSpeed > 2.3;
                receiver.accept(pose, Math.abs(time - attitudeTime) < .15 ? attitude : null,
                        turning || shifting, time);
        }
    }

    private static double length(float x, float y, float z) {
        return Math.sqrt((double) x * x + (double) y * y + (double) z * z);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
