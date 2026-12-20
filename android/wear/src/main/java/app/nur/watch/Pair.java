package app.nur.watch;

/** Wrist orientation relative to gravity. All time values are sensor seconds. */
final class Pair {
    static final int STAND = 0, BOW = 1, DOWN = 2;
    private static final int[] EXPECT = {STAND, BOW, -1, DOWN, -1, DOWN};
    private static final double[] HOLD = {.45, .60, .23, .55, .25, .55};
    private static final String[] PROMPT = {
        "Stand", "Bow", "Rise", "First sujood", "Sit", "Second sujood"
    };

    private final double[][] poses;
    int bows, sujood, rakats;
    private int phase;
    private double since = -1, previous = -1, lastTransition = -1;

    Pair(double[][] poses) { this.poses = poses; }

    String next() { return PROMPT[phase]; }

    static double dot(double[] a, double[] b) {
        return a[0]*b[0] + a[1]*b[1] + a[2]*b[2];
    }

    static double[] unit(double x, double y, double z) {
        double length = Math.sqrt(x*x + y*y + z*z);
        if (length < 8 || length > 11.6 || !Double.isFinite(length)) return null;
        return new double[]{x/length, y/length, z/length};
    }

    static boolean distinct(double[][] poses) {
        for (int i = 0; i < poses.length; i++)
            for (int j = 0; j < i; j++)
                if (dot(poses[i], poses[j]) > .94) return false;
        return true;
    }

    private boolean matches(double[] v) {
        int wanted = EXPECT[phase];
        if (wanted == -1) {
            // A sitting wrist may resemble a bow. Only require leaving the last pose.
            int last = EXPECT[phase-1];
            double score = dot(v, poses[last]);
            return score < .85 || dot(v, poses[STAND]) > score + .035
                    || (last == DOWN && dot(v, poses[BOW]) > score + .035);
        }
        double score = dot(v, poses[wanted]);
        if (score < .88) return false;
        for (int i=0; i<poses.length; i++)
            if (i != wanted && dot(v, poses[i]) + .02 > score) return false;
        return true;
    }

    void sample(double[] v, double t) {
        if (t <= previous) return;
        if (t-previous > .2) since = -1;
        if (t-previous > 2 || (phase >= 2 && t-lastTransition > 90)) {
            phase = 0;
            since = -1;
        }
        previous = t;
        if (v == null || !matches(v)) { since = -1; return; }
        if (since < 0) since = t;
        if (t-since < HOLD[phase]) return;
        since = -1;
        lastTransition = t;
        if (phase == 1) bows++;
        if (phase == 3 || phase == 5) sujood++;
        if (++phase == EXPECT.length) {
            rakats++;
            phase = 0;
        }
    }
}
