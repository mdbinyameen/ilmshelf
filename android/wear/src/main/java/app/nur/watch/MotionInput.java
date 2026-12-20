package app.nur.watch;

import android.hardware.Sensor;
import android.hardware.SensorEvent;
import android.hardware.SensorEventListener;
import android.hardware.SensorManager;

/** Use gravity when available and the gyroscope to reject samples during fast wrist motion. */
final class MotionInput implements SensorEventListener {
    interface Receiver { void accept(double[] pose, double seconds); }
    private final SensorManager manager;
    private final Receiver receiver;
    private boolean gravity;
    private double rotation, rotationTime = -1;
    private double[] filtered;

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
        return true;
    }

    void stop() { manager.unregisterListener(this); }

    @Override public void onSensorChanged(SensorEvent event) {
        double time = event.timestamp/1e9;
        float x = event.values[0], y = event.values[1], z = event.values[2];
        if (event.sensor.getType() == Sensor.TYPE_GYROSCOPE) {
            rotation = Math.sqrt(x*x + y*y + z*z);
            rotationTime = time;
            return;
        }
        double[] pose = Pair.unit(x, y, z);
        if (pose != null && !gravity) {
            if (filtered == null) filtered = new double[]{x,y,z};
            else {
                filtered[0] += .32*(x-filtered[0]);
                filtered[1] += .32*(y-filtered[1]);
                filtered[2] += .32*(z-filtered[2]);
            }
            pose = Pair.unit(filtered[0],filtered[1],filtered[2]);
        }
        boolean turning = Math.abs(time - rotationTime) < .15 && rotation > 1.5;
        receiver.accept(turning ? null : pose, time);
    }

    @Override public void onAccuracyChanged(Sensor sensor, int accuracy) {}
}
