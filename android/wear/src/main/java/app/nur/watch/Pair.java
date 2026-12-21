package app.nur.watch;

/** Wrist orientation relative to gravity. All time values are sensor seconds. */
final class Pair {
    static final int STAND = 0, BOW = 1, DOWN = 2;
    // After the second sujood, wait for a distinct exit (6), then either
    // another sujood or a stand (7). A new bow requires that stand (8).
    private static final int[] EXPECT = {STAND, BOW, -1, DOWN, -1, DOWN, -1, DOWN, BOW};
    private static final double[] HOLD = {.25, .35, .14, .35, .17, .35, .17, .22, .24};
    private static final String[] PROMPT = {
        "Stand", "Bow", "Rise", "First sujood", "Sit", "Second sujood",
        "Rise or sit", "Stand or sujood", "Bow"
    };

    // Accumulate only observed intervals. Long gaps and movement are unattributed.
    final double[] seconds = new double[7];
    private static final int[] POSITION = {-1,0,1,2,3,4,5,6,0};
    private final double[] lastConfirmed = new double[7];

    void restoreAtLastMovement() {
        System.arraycopy(lastConfirmed,0,seconds,0,seconds.length);
    }

    int samples, stableSamples;
    private double baseline = Double.NaN, drop = Double.NaN;
    private double stableSince = -1, raiseUntil = -1, stillSince = -1;
    private double[] stationary;
    boolean takbir;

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

    int progress() {
        if (phase == 8) return 0;
        return Math.max(0, phase - 1);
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
        sample(v,orientation,moving,t,Double.NaN,false);
    }

    void sample(double[] v, double[] orientation, boolean moving, double t, double altitude, boolean passive) {
        if (t <= previous) return;
        double elapsed = t - previous;
        previous = t;
        samples++;
        if (v == null || moving) stableSince = -1;
        else {
            stableSamples++;
            if (stableSince < 0) stableSince = t;
            int position = POSITION[phase];
            if (position >= 0 && elapsed <= .18 && t > stableSince && (position != 0 || matchesPose(v, STAND)))
                seconds[position] += elapsed;
            if ((phase == 0 || phase == 1 || phase == 8) && matchesPose(v, STAND)
                    && Double.isFinite(altitude) && t - stableSince > .35) {
                baseline = Double.isFinite(baseline) ? baseline + .04*(altitude-baseline) : altitude;
            }
        }
        drop = baseline-altitude;
        if (armed && bows == 0 && !takbir && v != null) {
            if (stationary == null || moving || dot(stationary,v) < .94) {
                if (stationary != null && t-stillSince >= (passive ? .65 : 1.2)) raiseUntil=t+3;
                stationary=v;
                stillSince=t;
            }
            if (!moving && t < raiseUntil && t-stillSince > .36 && matchesPose(v,STAND)) takbir=true;
        }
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

        // Once standing is confirmed, a missed bow must never trigger an extra sujood alert.
        // Sitting may resemble a bow. After an unpaired descent, require a fresh stand.
        if (phase == 8 && !moving && v != null && matchesPose(v, DOWN)) {
            phase = 0;
            clearEvidence();
            return;
        }
        int alternative = phase == 7 ? STAND : -1;
        int found = v != null && alternative >= 0 && matchesPose(v, alternative)
                ? alternative : EXPECT[phase];
        boolean match = v != null && (found != EXPECT[phase] || matches(v));
        // Pressure is supporting evidence only. Device height and arm positions vary.
        if (!moving && v != null && Double.isFinite(drop)) {
            if (found == BOW && drop >= .3 && drop <= .6 && dot(v, poses[BOW]) > .68
                    && dot(v,poses[BOW]) > dot(v,poses[STAND])) match = true;
            if ((phase == 3 || phase == 5) && drop >= .9 && Math.abs(v[2]) > .72
                    && dot(v,poses[DOWN]) > .6) match = true;
            if (phase == 2 && Math.abs(drop)<.22 && matchesPose(v,STAND)) match = true;
            if (phase == 4 && drop >= .3 && drop <= .7 && !matchesPose(v,DOWN)) match = true;
        }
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
        double hold = HOLD[phase];
        if (Double.isFinite(drop)) {
            if (phase == 3 || phase == 5) hold = 2;
            if (phase == 4) hold = 1.5;
        }
        if (evidence + 1e-6 < hold) return;

        // Attribute the confirmation dwell to the pose just entered.
        int from = POSITION[phase];
        int to = phase >= 7 ? (found == DOWN ? 5 : found == BOW ? 1 : 0) : POSITION[phase+1];
        if (from > 0 && to >= 0) {
            double transfer = Math.min(seconds[from],evidence);
            seconds[from] -= transfer;
            seconds[to] += transfer;
        }
        System.arraycopy(seconds,0,lastConfirmed,0,seconds.length);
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
