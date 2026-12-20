package app.nur.watch;

/** Hold standing, bow and sujood in order, with a vibration at each change. */
final class Calibration {
    final double[][] poses = new double[3][3];
    int step;
    private double deadline;
    private int samples;
    String error;
    private static final int[] SECONDS = {5, 6, 9};
    private static final String[] LABELS = {"Stand", "Bow", "Sujood"};

    Calibration(double start) { deadline = start + SECONDS[0]; }

    String prompt(double t) { return LABELS[step] + " · " + (int)Math.ceil(deadline-t) + "s"; }

    void sample(double[] v, double t) {
        if (t < deadline-1.2) return;
        double[] sum = poses[step];
        if (v != null) {
            for (int i=0; i<3; i++) sum[i] += v[i];
            samples++;
        }
        if (t < deadline) return;
        double length = Math.sqrt(Pair.dot(sum, sum));
        if (samples < 8 || length/samples < .987) {
            error = LABELS[step] + " unsteady · retry";
            return;
        }
        for (int i=0; i<3; i++) sum[i] /= length;
        samples = 0;
        step++;
        if (step == 3) {
            if (!Pair.distinct(poses)) error = "Angles too alike · retry";
        } else deadline = t + SECONDS[step];
    }
}
