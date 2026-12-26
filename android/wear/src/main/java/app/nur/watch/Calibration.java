package app.nur.watch;

import java.util.Arrays;

/** Guides the user through quiet holds, saving wrist tilt and relative height when available. */
final class Calibration {
    static final String VERSION_KEY = "prayerCalibrationVersion";
    static final int VERSION = 2;
    private static final int[] ORDER = {Pair.STAND, Pair.BOW, Pair.ARMS_DOWN, Pair.DOWN, Pair.SIT};
    private static final int[] SECONDS = {5, 6, 5, 9, 6};
    private static final String[] LABELS = {Pair.QIYAM, "Ruku", "Iʿtidal · arms down", "Sujood", "Jalsah"};

    final double[][] poses = new double[Pair.POSE_COUNT][3];
    final double[] heightDrops = new double[Pair.POSE_COUNT];
    int step;
    String error;
    private double deadline, altitudeSum;
    private int samples, altitudeSamples;

    Calibration(double start) {
        deadline = start + SECONDS[0];
        Arrays.fill(heightDrops, Double.NaN);
    }

    boolean complete() { return step == ORDER.length; }
    int pose() { return ORDER[step]; }

    private static final String[] HOW = {"Stand as when you recite", "Bow, hands on your knees", "Stand up, arms at your sides",
            "Forehead and hands down", "Sit, hands on your thighs"};

    String name() { return LABELS[step].split(" · ")[0]; }
    String how() { return HOW[step]; }
    int seconds(double t) { return Math.max(0, (int)Math.ceil(deadline-t)); }

    void sample(double[] v, double altitude, double t) {
        if (complete() || error != null || t < deadline-1.2) return;
        int pose = pose();
        double[] sum = poses[pose];
        if (v != null) {
            for (int i = 0; i < 3; i++) sum[i] += v[i];
            samples++;
            if (Double.isFinite(altitude)) {
                altitudeSum += altitude;
                altitudeSamples++;
            }
        }
        if (t < deadline) return;
        double length = Math.sqrt(Pair.dot(sum, sum));
        if (samples < 8 || length/samples < .987) {
            error = LABELS[step] + " unsteady · retry";
            return;
        }
        for (int i = 0; i < 3; i++) sum[i] /= length;
        if (altitudeSamples >= 8) heightDrops[pose] = altitudeSum / altitudeSamples;
        samples = altitudeSamples = 0;
        altitudeSum = 0;
        step++;
        if (!complete()) {
            deadline = t + SECONDS[step];
            return;
        }
        if (!Pair.distinct(Arrays.copyOf(poses, 3))) error = "Qiyam, Ruku or Sujood too alike · retry";
        else if (Pair.dot(poses[Pair.SIT], poses[Pair.DOWN]) >= .99) error = "Jalsah and Sujood too alike · retry";

        // Normalize absolute readings to this user's calibrated Qiyam height.
        double reference = heightDrops[Pair.STAND];
        for (int i = 0; i < heightDrops.length; i++) heightDrops[i] = reference - heightDrops[i];
    }
}
