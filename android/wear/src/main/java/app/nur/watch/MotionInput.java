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
    private double gravityTime = -1, pressureTime = -1, rotationTime = -1;
    private double altitude = Double.NaN;
    private double[] rotationGravity;
    private final float[] matrix = new float[9];

    double altitude(double time) {
        return Math.abs(time-pressureTime) < 1 ? altitude : Double.NaN;
    }

    MotionInput(SensorManager manager, Receiver receiver) {
        this.manager = manager;
        this.receiver = receiver;
    }

    private boolean register(int type) {
        Sensor sensor = manager.getDefaultSensor(type);
        return sensor != null && manager.registerListener(this, sensor, SensorManager.SENSOR_DELAY_GAME, 0);
    }

    boolean start() {
        boolean gravity = register(Sensor.TYPE_GRAVITY);
        boolean accelerometer = register(Sensor.TYPE_ACCELEROMETER);
        if (!gravity && !accelerometer) return false;
        register(Sensor.TYPE_PRESSURE);
        register(Sensor.TYPE_GYROSCOPE);
        register(Sensor.TYPE_LINEAR_ACCELERATION);
        if (!register(Sensor.TYPE_ROTATION_VECTOR)) register(Sensor.TYPE_GAME_ROTATION_VECTOR);
        return true;
    }

    void stop() { manager.unregisterListener(this); }

    @Override public void onSensorChanged(SensorEvent event) {
        double time = event.timestamp / 1e9;
        if (event.sensor.getType() == Sensor.TYPE_PRESSURE) {
            float hPa = event.values[0];
            if (hPa > 300 && hPa < 1100 && time > pressureTime) {
                double raw = SensorManager.getAltitude(SensorManager.PRESSURE_STANDARD_ATMOSPHERE, hPa);
                double alpha = 1 - Math.exp(-(time-pressureTime)/.32);
                altitude = Double.isFinite(altitude) ? altitude + alpha*(raw-altitude) : raw;
                pressureTime = time;
            }
            return;
        }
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
            case Sensor.TYPE_ROTATION_VECTOR:
            case Sensor.TYPE_GAME_ROTATION_VECTOR:
                SensorManager.getRotationMatrixFromVector(matrix, event.values);
                // The third row encodes forearm tilt independently of magnetic heading.
                double pitch = Math.asin(Math.max(-1, Math.min(1, -matrix[7])));
                double roll = Math.atan2(-matrix[6], matrix[8]);
                rotationGravity = new double[]{-Math.sin(roll)*Math.cos(pitch),
                        -Math.sin(pitch), Math.cos(roll)*Math.cos(pitch)};
                rotationTime = time;
                SensorManager.getQuaternionFromVector(quaternion, event.values);
                attitude = new double[]{quaternion[0], quaternion[1], quaternion[2], quaternion[3]};
                attitudeTime = time;
                return;
            default:
                double[] pose = Pair.unit(x, y, z);
                if (event.sensor.getType() == Sensor.TYPE_GRAVITY && pose != null) gravityTime = time;
                if (event.sensor.getType() == Sensor.TYPE_ACCELEROMETER) {
                    if (time-gravityTime < .18 || pose == null) return;
                    if (filtered == null) filtered = new double[]{x, y, z};
                    else {
                        filtered[0] += .32 * (x - filtered[0]);
                        filtered[1] += .32 * (y - filtered[1]);
                        filtered[2] += .32 * (z - filtered[2]);
                    }
                    pose = Pair.unit(filtered[0], filtered[1], filtered[2]);
                }
                if (rotationGravity != null && Math.abs(time-rotationTime)<.12) {
                    if (pose == null) pose = rotationGravity;
                    else if (Pair.dot(pose, rotationGravity) > .8) {
                        pose = Pair.unit(7*pose[0]+3*rotationGravity[0], 7*pose[1]+3*rotationGravity[1],
                                7*pose[2]+3*rotationGravity[2]);
                    }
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
