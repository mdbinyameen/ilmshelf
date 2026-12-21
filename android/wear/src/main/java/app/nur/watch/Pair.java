package app.nur.watch;

/** Wrist orientation relative to gravity. All time values are sensor seconds. */
final class Pair {
    static final int STAND = 0, BOW = 1, DOWN = 2;
    // After the second sujood, wait for a distinct exit (6), then either
    // another sujood or a stand (7). A new bow requires that stand (8).
    private static final int[] EXPECT = {STAND, BOW, -1, DOWN, -1, DOWN, -1, DOWN, DOWN};
    private static final double[] HOLD = {.25, .35, .14, .35, .17, .35, .17, .35, .35};
    private static final String[] PROMPT = {
        "Stand", "Bow", "Rise", "First sujood", "Sit", "Second sujood",
        "Rise or sit", "Stand or sujood", "Bow or sujood"
    };

    private final double[][] poses;
    int bows, sujood, rakats, extraSujood;
    private final boolean armed;
    private int phase;
    private double evidence, previous = -1, lastTransition = -1, matchedAt = -1;
    private boolean matchedPrevious;
    private double[] firstDownOrientation;
    private boolean needsWristReturn;
    private int previousPose = -1;

    // Equivalent to a rotation of approximately 28 degrees.
    private static final double WRIST_EXIT = .970;
    private static final double WRIST_RETURN = .980;
    private static final double BRIEF_GAP = .18;

    Pair(double[][] poses) { this(poses, false); }

    Pair(double[][] poses, boolean armed) {
        this.poses = poses;
        this.armed = armed;
        phase = armed ? 1 : 0;
    }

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
            return score < .89 || dot(v, poses[STAND]) > score + .035
                    || (last == DOWN && dot(v, poses[BOW]) > score + .035);
        }
        return matchesPose(v, wanted);
    }

    private boolean matchesPose(double[] v, int wanted) {
        double score = dot(v, poses[wanted]);
        if (score < (wanted == STAND ? .79 : .81)) return false;
        for (int i=0; i<poses.length; i++)
            if (i != wanted && dot(v, poses[i]) > score + (wanted == STAND ? -.02 : .025)) return false;
        return true;
    }

    private static double similarity(double[] a, double[] b) {
        if (a == null || b == null) return Double.NaN;
        // q and -q represent the same orientation.
        return Math.abs(a[0]*b[0] + a[1]*b[1] + a[2]*b[2] + a[3]*b[3]);
    }

    private void clearEvidence() {
        evidence = 0;
        matchedAt = -1;
        matchedPrevious = false;
        previousPose = -1;
    }

    void sample(double[] v, double t) {
        sample(v, null, false, t);
    }

    void sample(double[] v, double[] orientation, boolean moving, double t) {
        if (t <= previous) return;
        double elapsed = t - previous;
        previous = t;
        // Keep a sustained standing pose valid, but reject a later unrelated wrist tilt.
        if (!armed && phase == 1 && bows == 0) {
            if (!moving && v != null && matchesPose(v, STAND)) lastTransition = t;
            if (t - lastTransition > 8) {
                phase = 0;
                clearEvidence();
            }
        }
        if (elapsed > 2 || (phase >= 2 && phase != 8 && t-lastTransition > 90)) {
            phase = armed && bows == 0 ? 1 : 0;
            firstDownOrientation = null;
            clearEvidence();
        }
        if (elapsed > BRIEF_GAP || t - matchedAt > BRIEF_GAP) clearEvidence();

        int alternative = phase == 7 ? STAND : phase == 8 ? BOW : -1;
        int found = v != null && alternative >= 0 && matchesPose(v, alternative)
                ? alternative : EXPECT[phase];
        boolean match = v != null && (found != EXPECT[phase] || matches(v));
        double wrist = similarity(firstDownOrientation, orientation);
        boolean rotationOnlySit = (phase == 4 || phase == 6) && !match && wrist < WRIST_EXIT;
        if ((phase == 5 || phase >= 7 && found == DOWN) &&
                needsWristReturn && !(wrist >= WRIST_RETURN)) match = false;
        // A brief interruption freezes the window. It contributes zero dwell time.
        if (moving || (!match && !rotationOnlySit)) {
            matchedPrevious = false;
            return;
        }
        if (found != previousPose) clearEvidence();
        previousPose = found;
        if (matchedPrevious) evidence += Math.min(elapsed, .10);
        matchedAt = t;
        matchedPrevious = true;
        if (evidence < HOLD[phase]) return;

        clearEvidence();
        lastTransition = t;
        if (phase >= 7) {
            if (found == DOWN) {
                extraSujood++;
                sujood++;
                firstDownOrientation = orientation;
                phase = 6;
            } else if (found == BOW) {
                bows++;
                phase = 2;
            } else {
                phase = 8;
            }
            return;
        }
        if (phase == 1) bows++;
        if (phase == 3 || phase == 5) {
            sujood++;
            firstDownOrientation = orientation;
        }
        if (phase == 4 || phase == 6) needsWristReturn = rotationOnlySit;
        if (phase == 5) rakats++;
        phase++;
    }
}
