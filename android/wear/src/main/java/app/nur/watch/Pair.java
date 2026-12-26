package app.nur.watch;

/** Wrist orientation relative to gravity. All time values are sensor seconds. */
final class Pair {
    static final int STAND = 0, BOW = 1, DOWN = 2, SIT = 3, ARMS_DOWN = 4;
    static final int POSE_COUNT = 5;
    static final String QIYAM = "Qiyam";
    // After the second sujood, wait for a distinct exit (6), then either
    // another sujood or a stand (7). A new bow requires that stand (8).
    private static final int[] EXPECT = {STAND, BOW, -1, DOWN, -1, DOWN, -1, DOWN, BOW};
    private static final double[] HOLD = {.25, .35, .14, .35, .17, .35, .17, .22, .24};
    private static final String[] PROMPT = {
        QIYAM, "Ruku", "Iʿtidal", "First sujood", "Jalsah", "Second sujood",
        null, null, "Ruku" // after the second sujood it depends on the rakat
    };
    /** Rakats in this prayer, or 0 when it is not known. */
    int target;
    /** The wearer opened the counter to pray, so less proof of takbir is needed. */
    boolean expectingPrayer;

    // Accumulate only observed intervals. Long gaps and movement are unattributed.
    final double[] seconds = new double[7];
    private static final int[] POSITION = {-1,0,1,2,3,4,5,6,0};
    private final double[] lastConfirmed = new double[7];
    /** How often each of these positions was entered. */
    final int[] entered = new int[7];

    void restoreAtLastMovement() {
        System.arraycopy(lastConfirmed,0,seconds,0,seconds.length);
    }

    int samples, stableSamples;
    private double baseline = Double.NaN, drop = Double.NaN;
    private double stableSince = -1, raiseUntil = -1, stillSince = -1, earSince = -1;
    private double foldedSeconds, awaySince = -1;
    private double[] stationary;
    boolean takbir;

    private final double[][] originalPoses;
    private double[][] poses;
    private double[] highPose, pendingBow;
    private double highAltitude, bowAltitude, openingSince = -1, pendingAt = -1;
    private double[] openingPose;
    private double[] observedStand, observedBow;
    private double observedStandAltitude = Double.NaN;
    private boolean returnedFromObservedBow;
    private double observedBowAt;
    private boolean learnedOpening;
    private double lastDownHeight;
    private double lastSeatHeight;

    // In a manual session, a long high hold followed by a distinct bow-and-rise
    // and then a substantial descent can recover a mismatched calibration.
    private boolean learnOpening(double[] v, double[] orientation, double altitude,
                                 boolean moving, double t) {
        if (!allowOpeningRecovery || armed || bows != 0 || phase > 1
                || !hasSeat() || !(heightDrop(DOWN) > .6)) return false;
        if (observedBow != null && t - observedBowAt > 12) {
            observedStand = observedBow = null;
            returnedFromObservedBow = false;
        }
        if (moving || v == null || !Double.isFinite(altitude) || openingSince < 0
                || dot(v, openingPose) < .985) return false;
        double held = t - openingSince;
        if (observedBow == null && held >= 2.0 &&
                (observedStand == null || altitude > observedStandAltitude + .25)) {
            observedStand = v;
            observedStandAltitude = altitude;
        }
        if (observedStand == null) return false;
        double descent = observedStandAltitude - altitude;
        double reach = heightDrop(DOWN);
        if (observedBow == null && held >= .65 && Math.abs(descent) < .45 * reach
                && dot(v, observedStand) < .70) {
            observedBow = v;
            observedBowAt = t;
        } else if (observedBow != null && Math.abs(descent) < .45 * reach
                && dot(v, observedStand) < .93 && dot(v, observedBow) < .94
                && dot(v, observedBow) > .72
                && held >= .30) {
            returnedFromObservedBow = true;
        }
        if (observedBow == null || !returnedFromObservedBow || held < .55
                || descent < .65 * reach || dot(v, observedBow) > .68
                || !matchesPose(v, DOWN)) return false;
        learnedOpening = true;
        learnedDownAltitude = lastDownHeight = altitude;
        confirmQiyam();
        confirmBow();
        sujood++;
        downTilt = v;
        downOrientation = orientation;
        matchedPose = DOWN;
        phase = 4;
        lastTransition = t;
        clearEvidence();
        return true;
    }
    private boolean relativeBow;
    private final boolean allowOpeningRecovery;
    private double learnedDownAltitude = Double.NaN;

    // Confirm an out-of-order opening only after a separate, sustained descent.
    private boolean opening(double[] v, double altitude, boolean moving, double t, double elapsed) {
        if (!allowOpeningRecovery || armed || bows != 0 || !hasSeat() || phase > 1) return false;
        if (elapsed > 2 || (pendingBow != null && t - pendingAt > 12)) {
            pendingBow = highPose = null;
            openingSince = -1;
        }
        if (moving || v == null || elapsed > BRIEF_GAP) { openingSince = -1; return false; }
        if (openingSince < 0 || dot(v, openingPose) < .985) {
            openingSince = t;
            openingPose = v;
            return false;
        }
        if (t - openingSince < .65) return false;
        if (pendingBow != null) {
            boolean lower = relativeBow && bowAltitude - altitude > .40 * heightDrop(DOWN)
                    && highAltitude - altitude > .8 * heightDrop(DOWN)
                    && dot(v,pendingBow) < .88;
            if (lower || (!relativeBow && matchesPose(v, DOWN) && !stayedUp(v, altitude, t))) {
                if (lower) {
                    poses = new double[][]{highPose, pendingBow, v};
                    learnedDownAltitude = altitude;
                }
                confirmBow();
                sujood++;
                downTilt = v;
                matchedPose = DOWN;
                phase = 4;
                lastTransition = t;
                clearEvidence();
                return true;
            }
        }
        if (phase != 0) return false;
        if (pendingBow == null && Double.isFinite(altitude) && (highPose == null || altitude >= highAltitude)) {
            highPose = v;
            highAltitude = altitude;
        }
        double descent = (highAltitude - altitude) / heightDrop(DOWN);
        boolean lowerBow = highPose != null && heightDrop(DOWN) > 0
                && descent > .25 && descent < .75 && dot(highPose,v) < .8;
        if (pendingBow == null && (matchesPose(v,BOW) || lowerBow)) {
            relativeBow = lowerBow && !matchesPose(v,BOW);
            pendingBow = v;
            pendingAt = t;
            bowAltitude = altitude;
        }
        return false;
    }
    private final double[] heightDrops;
    int qiyam, sitting, bows, sujood, rakats, extraSujood, uncertainRakats;
    private boolean countedQiyam;
    private double qiyamSince = -1;
    private boolean awaitingSeat;
    private double seatSince = -1;

    private void confirmQiyam() {
        if (!countedQiyam) qiyam++;
        countedQiyam = true;
    }

    private void confirmBow() {
        bows++;
        countedQiyam = false;
        qiyamSince = -1;
    }
    private int matchedPose = -1;
    private double recoverySince = -1;
    private boolean recoveryStanding, recoveryBowing;
    private final boolean armed;
    private int phase;
    private double evidence, previous = -1, lastTransition = -1, matchedAt = -1;
    private boolean matchedPrevious;
    private double[] downTilt, downOrientation, seatedTilt;
    private boolean wristOnlyExit;
    private int previousPose = -1;

    private static final double TILT_EXIT = .94;
    // Quaternion similarity for a wrist rotation of approximately 28 degrees.
    private static final double WRIST_EXIT = .970;
    private static final double WRIST_RETURN = .980;
    private static final double BRIEF_GAP = .18;

    Pair(double[][] poses) { this(poses, false); }

    Pair(double[][] poses, boolean armed) { this(poses, armed, null); }

    Pair(double[][] poses, boolean armed, double[] heightDrops) {
        this(poses, armed, heightDrops, true);
    }

    Pair(double[][] poses, boolean armed, double[] heightDrops, boolean allowOpeningRecovery) {
        this.allowOpeningRecovery = allowOpeningRecovery;
        this.originalPoses = poses;
        this.poses = poses;
        this.armed = armed;
        this.heightDrops = heightDrops;
        phase = armed ? 1 : 0;
    }

    // Prayer order repairs a rakat when one position was missed.
    private static final double FALSE_SEAT = .5, EXTRA_SEAT = .8, EXTRA_HOLD = 1.3, NEXT_RAKAT = 1.5, FINAL_SIT = 20;
    private double seatEntered = -1, lastBowAt = -1, skipSince = -1, longSitSince = -1;
    private boolean unitBowSeen, unitSat, unitCredited;
    private int skipKind = -1;

    /** Ruku or Sujood, when the order of prayer shows that the last one was not seen. */
    String missedPosition = "";
    int missedPositions;

    private void missed(String position) {
        missedPosition = position;
        missedPositions++;
    }

    private void startUnit(boolean bowSeen, double t) {
        if (!bowSeen) missed("Ruku");
        unitBowSeen = bowSeen;
        unitSat = unitCredited = false;
        longSitSince = -1;
        if (bowSeen) lastBowAt = t;
    }

    /** Counts a rakat that the order of prayer proves, and marks it for review unless both sujood were felt. */
    private void creditUnit() {
        if (unitCredited) return;
        rakats++;
        if (unitBowSeen && floorRests >= 3) {
            sujood++;
            entered[5]++;
            entered[6]++;
        }
        else {
            uncertainRakats++;
            if (unitBowSeen) missed("Sujood");
        }
        unitCredited = true;
    }

    // On the thighs a hand can lie almost as it did on the floor. The changes between still moments
    // then show sujood, sitting and sujood, even when no single position is clear.
    private int floorRests;
    private double[] restPose, shiftPose;
    private double restAltitude, shiftSince = -1;
    private static final double NEW_REST = Math.cos(Math.toRadians(2.6));

    private void countRests(double[] v, boolean moving, double altitude, double t) {
        if (phase != 4 && phase != 5) { floorRests = 0; restPose = shiftPose = null; return; }
        if (v == null || moving || standing(v) || rise(altitude) > .6) { shiftPose = null; return; }
        if (restPose != null) {
            boolean same = dot(v, restPose) > NEW_REST
                    && !(Double.isFinite(restAltitude) && Math.abs(altitude - restAltitude) > .16);
            if (same) {
                shiftPose = null;
                restPose = blend(restPose, v);
                if (Double.isFinite(altitude)) restAltitude += .03 * (altitude - restAltitude);
                return;
            }
        }
        if (shiftPose == null || dot(v, shiftPose) < NEW_REST) { shiftPose = v; shiftSince = t; return; }
        if (t - shiftSince < .4) return;
        floorRests++;
        restPose = v;
        restAltitude = altitude;
        shiftPose = null;
    }

    private static double[] blend(double[] mean, double[] v) {
        if (mean == null) return v;
        double[] sum = new double[3];
        for (int i = 0; i < 3; i++) sum[i] = mean[i] + .03 * (v[i] - mean[i]);
        double n = Math.sqrt(dot(sum, sum));
        for (int i = 0; i < 3; i++) sum[i] /= n;
        return sum;
    }

    /** True when the wrist is where this wearer's sujood was, not where they now sit. */
    private boolean backOnFloor(double[] v) {
        return downMean == null || seatMean == null || dot(v, downMean) > dot(v, seatMean) + .004;
    }
    private double[] downMean, seatMean, bowMean;

    /** Compares with the bow and sujood already seen in this prayer. */
    private boolean likeOwnBow(double[] v) {
        if (bowMean == null || downMean == null) return false;
        double bow = dot(v, bowMean);
        return bow > .92 && bow > dot(v, downMean) + .004 && !standing(v);
    }

    private boolean held(int kind, boolean matching, double hold, double elapsed, double t) {
        if (!matching) {
            if (skipKind == kind && t - skipSeen > BRIEF_GAP) skipSince = -1;
            return false;
        }
        if (skipKind != kind || skipSince < 0 || elapsed > BRIEF_GAP) skipSince = t;
        skipKind = kind;
        skipSeen = t;
        return t - skipSince >= hold;
    }
    private double skipSeen = -1;

    private boolean low() {
        double reach = heightDrop(DOWN);
        return !Double.isFinite(drop) || !Double.isFinite(reach) || reach < .5 || drop > .5 * reach;
    }

    // Height of this wearer's own sujood. It is compared within a rakat, so slow pressure drift is harmless.
    private double floorAltitude = Double.NaN;

    /** How far the wrist is above sujood: 0 on the floor and 1 when standing. NaN without a barometer. */
    private double rise(double altitude) {
        double reach = heightDrop(DOWN);
        return reach > .5 ? (altitude - floorAltitude) / reach : Double.NaN;
    }

    // Highest wrist in this and the previous ten seconds, so slow pressure drift is harmless.
    private double peak = Double.NaN, olderPeak = Double.NaN, peakSince = -1;
    private double likeFloorSince = -1;

    private void trackPeak(double altitude, double t) {
        if (!Double.isFinite(altitude)) return;
        if (peakSince < 0 || t - peakSince > 10) {
            olderPeak = t - peakSince > 20 ? Double.NaN : peak;
            peak = altitude;
            peakSince = t;
        }
        peak = Math.max(peak, altitude);
    }

    /** A standing hand can tilt like a hand on the floor. The barometer then shows that the wearer did not go down. */
    private boolean stayedUp(double[] v, double altitude, double t) {
        if (!Double.isFinite(altitude) || !Double.isFinite(peak)) return false;
        double reach = heightDrop(DOWN);
        double top = Double.isFinite(olderPeak) ? Math.max(peak, olderPeak) : peak;
        boolean up = top - altitude < .45 * (reach > .5 ? reach : 1);
        // A barometer that shows nothing must not stop the count for good. Standing after Ruku is short.
        if (!up || phase != 3 || !matchesPose(v, DOWN)) likeFloorSince = -1;
        else if (likeFloorSince < 0) likeFloorSince = t;
        return up && !(likeFloorSince >= 0 && t - likeFloorSince > 8);
    }

    /** The wrist is back in the sujood of this rakat, whatever the calibration said. */
    private boolean ownSujood(double[] v, double altitude, double t) {
        if (downMean == null || seatMean == null || t - seatEntered < FALSE_SEAT || rise(altitude) > .16) return false;
        double down = dot(v, downMean), seat = dot(v, seatMean);
        return down > .97 && down > seat + .006;
    }

    /** Sujood and sitting can feel alike to the wrist, but only sujood can follow Iʿtidal. */
    private boolean onFloor(double[] v) {
        double floor = Math.max(dot(v, poses[DOWN]), dot(v, poses[SIT]));
        double raised = Math.max(dot(v, poses[STAND]), dot(v, poses[BOW]));
        if (poses.length > ARMS_DOWN) raised = Math.max(raised, dot(v, poses[ARMS_DOWN]));
        double reach = heightDrop(DOWN);
        if (reach > .5 && Double.isFinite(drop)) return drop > .65 * reach && floor > .7;
        return floor > .81 && floor > raised + .03 && !likeOwnBow(v);
    }

    private boolean reachFloor(double[] v, double[] orientation, double t) {
        sujood++;
        downTilt = v;
        downOrientation = orientation;
        matchedPose = DOWN;
        advance(4, t);
        return true;
    }

    /** Moves on when the wearer has clearly passed a position that was not recognised. */
    private boolean skipMissedPosition(double[] v, double[] orientation, boolean moving, double t, double elapsed,
                                       double altitude) {
        if (v == null || moving) return false;
        if (phase == 7 && !learnedOpening && hasSeat() && leftSecondSujood(v, altitude, elapsed, t)) return true;
        // These rely on the wearer's own height and posture, so they also work after a mismatched calibration.
        if ((phase == 4 || phase == 5) && held(STAND, rise(altitude) > .75, NEXT_RAKAT, elapsed, t)) {
            if (unitBowSeen || unitSat) creditUnit();
            confirmQiyam();
            matchedPose = STAND;
            advance(8, t);
            return true;
        }
        // As low as the last sujood, although standing after Ruku was not recognised.
        boolean floorAgain = !learnedOpening && bows > 0 && (phase == 2 || phase == 3 || phase == 8 && backOnFloor(v));
        if (floorAgain && held(DOWN, rise(altitude) < .16 && !stayedUp(v, altitude, t), phase == 8 ? 1.2 : .6, elapsed, t)) {
            if (phase == 8) startUnit(false, t);
            return reachFloor(v, orientation, t);
        }
        if (phase == 5 && held(SIT, ownSujood(v, altitude, t), .6, elapsed, t)) {
            sujood++;
            if (!unitCredited) rakats++;
            unitCredited = true;
            downTilt = v;
            downOrientation = orientation;
            matchedPose = DOWN;
            advance(6, t);
            return true;
        }
        if (learnedOpening || Double.isFinite(learnedDownAltitude) || !hasSeat()) return false;
        boolean goneDown = !stayedUp(v, altitude, t);
        boolean floorNext = goneDown && (phase == 2 || (bows > 0 && (phase == 8 || phase == 0)));
        if (floorNext && held(DOWN, matchesPose(v, DOWN) && !likeOwnBow(v) && low(), phase == 2 ? .5 : .8, elapsed, t)) {
            if (phase != 2) startUnit(false, t);
            return reachFloor(v, orientation, t);
        }
        boolean nextFloor = goneDown && phase == 8 && bows > 0 && downMean != null && seatMean != null && backOnFloor(v);
        if ((goneDown && phase == 3 || nextFloor) && held(BOW, onFloor(v), 2, elapsed, t)) {
            if (phase == 8) startUnit(false, t);
            return reachFloor(v, orientation, t);
        }
        if ((phase == 4 || phase == 5) && held(STAND, standing(v) && (!Double.isFinite(heightDrop(DOWN)) || !low() || !Double.isFinite(drop)),
                NEXT_RAKAT, elapsed, t)) {
            // Standing up from one sujood without a bow can be a sujood of recitation.
            if (unitBowSeen || unitSat) creditUnit();
            confirmQiyam();
            matchedPose = STAND;
            advance(8, t);
            return true;
        }
        if (phase == 5 && !unitCredited && matchesPose(v, SIT)) {
            if (longSitSince < 0) longSitSince = t;
            // Only Tashahhud lasts this long, so the second sujood has passed.
            if (t - longSitSince >= FINAL_SIT) creditUnit();
        } else if (phase != 5 || matchesPose(v, DOWN)) longSitSince = -1;
        return false;
    }

    /** Folded hands can lie differently in a later rakat, so standing up must not depend on the calibrated Qiyam alone. */
    private boolean leftSecondSujood(double[] v, double altitude, double elapsed, double t) {
        double up = rise(altitude);
        boolean likeSeat = matchesPose(v, SIT) || matchesPose(v, DOWN) || seatMean != null && dot(v, seatMean) > .85
                || downMean != null && dot(v, downMean) > .85;
        // Without a barometer, only a rakat that no Tashahhud follows shows that this is not the last sitting.
        boolean mustStand = !Double.isFinite(up) && !tashahhudDue() && (rakats != 3 || target > 3);
        boolean bowing = !Double.isFinite(up) && !likeSeat && (matchesPose(v, BOW) || likeOwnBow(v)) && !standing(v)
                && (poses.length <= ARMS_DOWN || dot(v, poses[ARMS_DOWN]) < dot(v, poses[BOW]));
        if (held(BOW, bowing, 1, elapsed, t)) {
            confirmQiyam();
            confirmBow();
            startUnit(true, t);
            matchedPose = BOW;
            advance(2, t);
            return true;
        }
        if (bowing) return false;
        // Arms hanging after a last sitting are the end of the prayer, which watchForEnd looks for.
        boolean hanging = tashahhudDue() && poses.length > ARMS_DOWN && dot(v, poses[ARMS_DOWN]) > .88;
        boolean stood = Double.isFinite(up) ? up > .75 && !hanging : mustStand && !likeSeat;
        if (!held(STAND, stood, Double.isFinite(up) ? NEXT_RAKAT : 3, elapsed, t)) return false;
        confirmQiyam();
        matchedPose = STAND;
        advance(8, t);
        return true;
    }

    private void advance(int next, double t) {
        phase = next;
        lastTransition = t;
        skipSince = -1;
        awaitingSeat = false;
        seatSince = -1;
        System.arraycopy(seconds, 0, lastConfirmed, 0, seconds.length);
        clearRecovery();
        clearEvidence();
    }

    /** Arms hanging after the last sitting. Within a prayer they hang only after Ruku. */
    boolean ended;
    private double hangingSince = -1, hangingSeen = -1;

    private void watchForEnd(double[] v, double t) {
        if (ended || poses.length <= ARMS_DOWN || learnedOpening || rakats < 2 || phase < 6) return;
        if (v != null && dot(v, poses[ARMS_DOWN]) > .88 && dot(v, poses[ARMS_DOWN]) > dot(v, poses[STAND]) + .15) {
            if (hangingSince < 0) hangingSince = t;
            hangingSeen = t;
            ended = t - hangingSince >= 5;
        } else if (v != null && t - hangingSeen > .6) hangingSince = -1;
    }

    boolean standingNow() { return phase == 1 || phase == 8; }

    /** Call when the session ends, so an unrecognised last sujood does not lose the rakat. */
    void finish() {
        if ((phase == 4 || phase == 5) && unitBowSeen && previous - lastTransition > 8) {
            creditUnit();
            phase = 6;
        }
    }

    int phase() { return phase; }
    boolean armed() { return armed; }
    double[][] calibratedPoses() { return originalPoses; }
    String matchedPose() {
        switch (matchedPose) {
            case STAND: return QIYAM;
            case BOW: return "Ruku";
            case DOWN: return "Sujood";
            case SIT: return "Jalsah";
            case ARMS_DOWN: return "Iʿtidal";
            default: return "";
        }
    }
    double altitudeDrop() { return drop; }
    int uncertainAtEnd() { return uncertainRakats + (incomplete() ? 1 : 0); }

    private boolean incomplete() { return phase >= 2 && phase <= 5 && !unitCredited; }
    private boolean hasSeat() { return poses.length > SIT; }
    private boolean standing(double[] v) {
        if (learnedOpening) return dot(v, observedStand) > .93;
        return matchesPose(v, STAND) || (poses.length > ARMS_DOWN && matchesPose(v, ARMS_DOWN));
    }

    int progress() {
        if (phase == 8) return 0;
        return Math.max(0, phase - 1);
    }

    private boolean tashahhudDue() { return rakats > 0 && (rakats == target || rakats % 2 == 0); }

    /** The position the wearer is in. The screen shows it until the next one is recognised. */
    String now() {
        double held = previous - lastTransition;
        switch (phase) {
            case 2: return "Ruku";
            case 3: return "Iʿtidal";
            case 4: return "First sujood";
            case 5: return "Jalsah";
            // Sitting can feel like sujood to the wrist, but no sujood is usually this long.
            case 6: return tashahhudDue() && held > 12 ? "Tashahhud" : "Second sujood";
            // Qiyam is shown when the wearer stands, not as soon as the hand leaves the floor.
            case 7: return tashahhudDue() || (rakats == 3 && target == 0 && held > 4) ? "Tashahhud" : "Second sujood";
            default: return QIYAM;
        }
    }

    String next() {
        if (PROMPT[phase] != null) return PROMPT[phase];
        if (now().equals("Tashahhud"))
            return target > 0 ? rakats >= target ? "Salam" : QIYAM : rakats >= 3 ? "Salam" : "Qiyam or Salam";
        if (tashahhudDue()) return "Tashahhud";
        return rakats == 3 && target == 0 ? "Qiyam or Tashahhud" : QIYAM;
    }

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
            if (phase == 4 || phase == 6) {
                double downSimilarity = dot(v, downTilt);
                if (hasSeat()) return !matchesPose(v, DOWN)
                        && (downSimilarity < TILT_EXIT
                        || (downSimilarity < .995 && (matchesPose(v, SIT) || standing(v))));
                return downSimilarity < TILT_EXIT;
            }
            double score = dot(v, poses[BOW]);
            return (learnedOpening ? standing(v) || (dot(v, observedBow) > .72 && dot(v, observedBow) < .94)
                    : hasSeat() ? standing(v) : score < .89 || dot(v, poses[STAND]) > score + .035);
        }
        if (learnedOpening && wanted == BOW) return dot(v, observedBow) > .94;
        return wanted == STAND ? standing(v) : matchesPose(v, wanted);
    }

    private boolean matchesPose(double[] v, int wanted) {
        double score = dot(v, poses[wanted]);
        if (score < (wanted == STAND || wanted == ARMS_DOWN ? .79 : .81)) return false;
        if (hasSeat() && wanted == DOWN && dot(v, poses[SIT]) >= score - .01) return false;
        if (hasSeat() && wanted == SIT && dot(v, poses[DOWN]) >= score - .01) return false;
        for (int i = 0; i < poses.length; i++) {
            if (i == wanted || (wanted == STAND && i == ARMS_DOWN) || (wanted == ARMS_DOWN && i == STAND)) continue;
            if (dot(v, poses[i]) > score + (wanted == STAND || wanted == ARMS_DOWN ? -.02 : .025)) return false;
        }
        return true;
    }

    double heightDrop(int pose) {
        return heightDrops != null && pose < heightDrops.length ? heightDrops[pose] : Double.NaN;
    }

    private boolean nearHeight(int pose) {
        double expected = heightDrop(pose);
        if (!Double.isFinite(expected) || !Double.isFinite(drop)) return false;
        double separation = Double.POSITIVE_INFINITY;
        for (int i = 0; i < heightDrops.length; i++) {
            if (i == pose || !Double.isFinite(heightDrops[i])) continue;
            separation = Math.min(separation, Math.abs(expected - heightDrops[i]));
        }
        return Double.isFinite(separation) && Math.abs(drop - expected) < .45 * separation;
    }

    private boolean pressureSupports(double[] v, int pose) {
        double score = dot(v, poses[pose]);
        if (score < .68 || !nearHeight(pose)) return false;
        if (pose == DOWN && hasSeat()) return Double.isFinite(heightDrop(SIT))
                && score > dot(v, poses[SIT]) + .01;
        return score > dot(v, poses[STAND]);
    }

    private void clearRecovery() {
        recoverySince = -1;
        recoveryStanding = recoveryBowing = false;
    }

    private boolean recover(double[] v, boolean moving, double t) {
        if (phase < 3 || phase > 5) {
            clearRecovery();
            return false;
        }
        if (moving || v == null) {
            recoverySince = -1;
            return false;
        }
        if (standing(v)) {
            if (recoveryBowing) recoverySince = -1;
            recoveryBowing = false;
            if (recoverySince < 0) recoverySince = t;
            if (t - recoverySince >= .35) recoveryStanding = true;
            return false;
        }
        if (!recoveryStanding || !(matchesPose(v, BOW) || pressureSupports(v, BOW))) {
            clearRecovery();
            return false;
        }
        if (recoverySince < 0 || !recoveryBowing) recoverySince = t;
        recoveryBowing = true;
        return t - recoverySince >= .35;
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
        int before = phase, floor = sujood;
        step(v, orientation, moving, t, altitude, passive);
        if (phase != before) {
            // One step back without a new sujood takes back a sitting that was only a sliding hand.
            if (phase == before - 1 && sujood == floor) entered[POSITION[before]]--;
            else if (POSITION[phase] > 0) entered[POSITION[phase]]++;
        }
        // Standing up after the prayer is not one of its Qiyam.
        entered[0] = Math.min(qiyam, Math.max(bows, rakats));
    }

    private void step(double[] v, double[] orientation, boolean moving, double t, double altitude, boolean passive) {
        matchedPose = -1;
        if (t <= previous) return;
        double elapsed = t - previous;
        previous = t;
        samples++;
        if (v == null || moving) stableSince = -1;
        else {
            stableSamples++;
            if (stableSince < 0) stableSince = t;
            int position = POSITION[phase];
            if (position >= 0 && elapsed <= .18 && t > stableSince && (position != 0 || standing(v)))
                seconds[position] += elapsed;
            if ((phase == 0 || phase == 1 || phase == 8) && standing(v)
                    && Double.isFinite(altitude) && t - stableSince > .35) {
                double offset = matchesPose(v, STAND) ? 0 : heightDrop(ARMS_DOWN);
                if (Double.isFinite(offset)) {
                    double standingHeight = altitude + offset;
                    baseline = Double.isFinite(baseline) ? baseline + .04*(standingHeight-baseline) : standingHeight;
                }
            }
        }
        drop = baseline-altitude;
        trackPeak(altitude, t);
        // A raised hand that did not lead to Qiyam was not takbir, so keep waiting for the real one.
        if (armed && takbir && bows == 0 && v != null) {
            if (awaySince < 0 || standing(v)) awaySince = t;
            else if (t - awaySince > 20) {
                takbir = false;
                foldedSeconds = 0;
                awaySince = -1;
            }
        }
        // Restless hands can look like a bow. Without a real Qiyam before it, takbir still starts the prayer.
        boolean falseBow = bows == 1 && sujood == 0 && foldedSeconds < 4;
        if (armed && (bows == 0 || falseBow) && !takbir && v != null) {
            if (stationary == null || moving || dot(stationary,v) < .94) {
                if (stationary != null && t-stillSince >= (passive ? .65 : 1.2)) raiseUntil=Math.max(raiseUntil, t+3);
                stationary=v;
                stillSince=t;
            }
            // At takbir the fingers point up beside the ears, the opposite of hanging arms.
            boolean atEar = poses.length > ARMS_DOWN && dot(v, poses[ARMS_DOWN]) < (expectingPrayer ? -.2 : -.5) && !matchesPose(v, STAND);
            boolean folded = !moving && matchesPose(v, STAND);
            if (folded && bows == 0) foldedSeconds += Math.min(elapsed, .1);
            if (!atEar) earSince = -1;
            else if (earSince < 0) earSince = t;
            else if (t - earSince >= .15) {
                raiseUntil = Math.max(raiseUntil, t + 4);
                if (falseBow) {
                    bows = 0;
                    phase = 1;
                    clearRecovery();
                    clearEvidence();
                }
            }
            if (folded && t < raiseUntil && t-stillSince > .36 && bows == 0) takbir = true;
            // Standing still with folded hands is Qiyam, whether or not the raised hands were noticed.
            if (expectingPrayer && folded && t - stillSince > 5 && bows == 0) takbir = true;
        }
        // Keep a sustained standing pose valid, but reject a later unrelated wrist tilt.
        if (!armed && phase == 1 && bows == 0) {
            if (!moving && v != null && standing(v)) lastTransition = t;
            if (t - lastTransition > 8) {
                phase = 0;
                clearEvidence();
            }
        }
        if (elapsed > 2 || (incomplete() && t-lastTransition > 90)) {
            observedStand = observedBow = null;
            returnedFromObservedBow = false;
            if (learnedOpening) {
                learnedOpening = false;
                learnedDownAltitude = Double.NaN;
            }
            openingSince = -1;
            if (incomplete()) uncertainRakats++;
            phase = armed && bows == 0 ? 1 : 0;
            downTilt = downOrientation = seatedTilt = null;
            wristOnlyExit = false;
            awaitingSeat = false;
            seatSince = -1;
            clearRecovery();
            clearEvidence();
        }
        if (elapsed > BRIEF_GAP) clearRecovery();
        if (elapsed > BRIEF_GAP || t - matchedAt > BRIEF_GAP) clearEvidence();

        if (armed && takbir && phase == 1 && !countedQiyam && !moving && v != null && standing(v)) {
            if (qiyamSince < 0 || elapsed > BRIEF_GAP) qiyamSince = t;
            if (t - qiyamSince >= HOLD[0]) confirmQiyam();
        } else {
            qiyamSince = -1;
        }

        if (learnOpening(v, orientation, altitude, moving, t)) return;
        if (opening(v, altitude, moving, t, elapsed)) {
            downOrientation = orientation;
            return;
        }
        if (v != null && !moving && t - lastTransition > .5) {
            if (phase == 2 && !standing(v) && dot(v, poses[BOW]) > .81
                    && (bowMean == null || dot(v, bowMean) > .95)) bowMean = blend(bowMean, v);
            if (phase == 4 && Double.isFinite(altitude)) {
                double above = altitude - floorAltitude;
                // It follows the hand down at once and up only slowly, or rising to sit would lift the floor.
                if (!Double.isFinite(floorAltitude) || Math.abs(above) >= .3 && t - lastTransition < 1) floorAltitude = altitude;
                else floorAltitude += (above < 0 ? .05 : .002) * above;
            }
            if (phase == 4 || phase == 6) downMean = blend(downMean, v);
            else if ((phase == 5 || phase == 7 && (seatMean == null || rise(altitude) < .6 || dot(v, seatMean) > .9))
                    && !standing(v) && !(rise(altitude) > .6) && (phase == 5 || t - lastTransition < 30))
                seatMean = blend(seatMean, v);
        }
        countRests(v, moving, altitude, t);
        watchForEnd(v, t);
        if (skipMissedPosition(v, orientation, moving, t, elapsed, altitude)) return;
        if (recover(v, moving, t)) {
            // Each rakat has one bow, so a later bow closes the rakat before it.
            if (bows == 1 && sujood == 0) bows--; // Hanging arms before Takbir looked like a bow.
            else if (phase >= 4 || t - lastBowAt > 12) creditUnit();
            else if (!unitCredited) uncertainRakats++;
            confirmQiyam();
            confirmBow();
            startUnit(true, t);
            phase = 2;
            lastTransition = t;
            matchedPose = BOW;
            System.arraycopy(seconds, 0, lastConfirmed, 0, seconds.length);
            clearRecovery();
            clearEvidence();
            return;
        }

        // Leaving sujood can be visible before the wrist settles into the calibrated seat.
        if (awaitingSeat && (phase == 5 || phase == 7)) {
            if (v == null || moving || !matchesPose(v, SIT) || dot(v, downTilt) >= .995) {
                seatSince = -1;
            } else {
                if (seatSince < 0 || elapsed > BRIEF_GAP) seatSince = t;
                if (t - seatSince >= HOLD[4]) {
                    sitting++;
                    awaitingSeat = false;
                    seatedTilt = v;
                    matchedPose = SIT;
                    clearEvidence();
                    return;
                }
            }
        }

        // Once standing is confirmed, a missed bow must never trigger an extra sujood alert.
        // Sitting may resemble a bow. After an unpaired descent, require a fresh stand.
        int found = EXPECT[phase];
        if (v != null) {
            if (phase == 7 && standing(v)) found = STAND;
            // With a calibrated seat, skipMissedPosition handles a bow that was not seen.
            if (phase == 8 && matchesPose(v, DOWN) && (!hasSeat() || learnedOpening)) found = DOWN;
        }
        boolean match = v != null && (found != EXPECT[phase] || matches(v)
                || (found == BOW && !learnedOpening && likeOwnBow(v)));
        boolean pressureAssistedDown = false;
        if (!match && !moving && v != null && (found == BOW || found == DOWN)
                && pressureSupports(v, found)) {
            match = true;
            pressureAssistedDown = found == DOWN;
        }
        boolean learned = Double.isFinite(learnedDownAltitude);
        if (learnedOpening && v != null && Double.isFinite(altitude)) {
            boolean low = Math.abs(altitude - learnedDownAltitude) < .40;
            if (found == DOWN) {
                double tilt = dot(v, downTilt);
                match = low && tilt > (phase == 7 ? .995 : .93) && !standing(v);
                if (phase == 5 || phase == 7) {
                    // A renewed descent must move away from the seated wrist
                    // and back toward the wrist tilt observed in prostration.
                    match &= altitude < lastSeatHeight - (phase == 7 ? .12 : .03) && dot(v, seatedTilt) < .996
                            && tilt > dot(v, seatedTilt) + .002;
                }
            } else if (phase == 4 || phase == 6) {
                double towardSeat = dot(v, originalPoses[SIT]) - dot(downTilt, originalPoses[SIT]);
                if (!moving && low && towardSeat < 0 && altitude <= lastDownHeight + .04) {
                    downTilt = v;
                    lastDownHeight = Math.min(lastDownHeight, altitude);
                }
                match = (low && altitude > lastDownHeight + .035 && towardSeat > .032)
                        || (!low && standing(v));
            } else if (found == STAND) {
                match &= !low;
            }
        } else {
            if (learned && v != null && found == DOWN) {
                match = match && (!Double.isFinite(altitude) || Math.abs(altitude - learnedDownAltitude) < .35)
                        && dot(v, phase == 5 || phase == 7 ? downTilt : poses[DOWN]) > .985;
            }
            if (learned && v != null && (phase == 4 || phase == 6)) {
                match = dot(v, downTilt) < .979;
            }
        }
        if (match && found == DOWN && (phase == 3 || phase == 8) && stayedUp(v, altitude, t)) match = false;
        double wrist = similarity(downOrientation, orientation);
        boolean leavingSujood = phase == 4 || phase == 6;
        boolean rotationOnlySit = !learnedOpening && leavingSujood && v != null && !match && wrist < WRIST_EXIT;
        if (!learnedOpening && match && found == DOWN && (phase == 5 || phase == 7)) {
            // A seated tilt can still match the broad calibrated sujood range.
            boolean leftSeat = hasSeat() && matchesPose(v, DOWN) && !matchesPose(v, SIT)
                    && dot(v, seatedTilt) < .995;
            match = (learned && dot(v,seatedTilt) < .985) || leftSeat || dot(v, seatedTilt) < TILT_EXIT
                    || (wristOnlyExit && wrist >= WRIST_RETURN);
        }
        if (match && phase == 7 && found == DOWN && hasSeat() && !learnedOpening) match = backOnFloor(v) && !(rise(altitude) > .6);
        // A brief interruption freezes the window. It contributes zero dwell time.
        if (moving || (!match && !rotationOnlySit)) {
            matchedPrevious = false;
            return;
        }
        matchedPose = found;
        if (found == STAND || found < 0) {
            if (learnedOpening && leavingSujood) matchedPose = standing(v) ? STAND : SIT;
            else if (matchesPose(v, STAND)) matchedPose = STAND;
            else if (poses.length > ARMS_DOWN && matchesPose(v, ARMS_DOWN)) matchedPose = ARMS_DOWN;
            else if (rotationOnlySit || (hasSeat() && matchesPose(v, SIT))) matchedPose = SIT;
        }
        if (found != previousPose) clearEvidence();
        previousPose = found;
        if (matchedPrevious) evidence += Math.min(elapsed, .10);
        matchedAt = t;
        matchedPrevious = true;
        double hold = pressureAssistedDown ? .65 : phase == 8 && found == DOWN ? HOLD[3] : HOLD[phase];
        if (learned && !learnedOpening && (found == DOWN || leavingSujood)) hold = Math.max(.45, hold);
        if (phase == 7 && found == DOWN && hasSeat() && !learnedOpening) hold = Math.max(hold, EXTRA_HOLD);
        if (evidence + 1e-6 < hold) return;
        if (hasSeat() && !learnedOpening && found == DOWN && (phase == 5 || phase == 7)
                && t - evidence - seatEntered < (phase == 5 ? FALSE_SEAT : EXTRA_SEAT)) {
            // The hand moved but the head never left the floor.
            downTilt = v;
            downOrientation = orientation;
            advance(phase - 1, t);
            return;
        }

        if (phase == 8 && found == DOWN) {
            uncertainRakats++;
            phase = 0;
            clearEvidence();
            return;
        }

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
        clearRecovery();
        if (found == DOWN) {
            downTilt = v;
            downOrientation = orientation;
            if (learnedOpening) lastDownHeight = altitude;
        }
        awaitingSeat = false;
        seatSince = -1;
        if (leavingSujood) {
            boolean sawSeat = learnedOpening ? !standing(v) : rotationOnlySit || (hasSeat() && matchesPose(v, SIT));
            if (sawSeat) sitting++;
            awaitingSeat = hasSeat() && !sawSeat && !standing(v);
            seatedTilt = v;
            seatEntered = t - hold;
            unitSat = true;
            if (learnedOpening) lastSeatHeight = altitude;
            wristOnlyExit = rotationOnlySit;
        }
        if (phase >= 7) {
            if (found == DOWN) {
                extraSujood++;
                sujood++;
                phase = 6;
            } else if (found == BOW) {
                confirmBow();
                startUnit(true, t);
                phase = 2;
            } else {
                confirmQiyam();
                phase = 8;
            }
            return;
        }
        if (phase == 0) confirmQiyam();
        if (phase == 1) {
            confirmBow();
            startUnit(true, t);
        }
        if (phase == 3 || phase == 5) sujood++;
        if (phase == 5) {
            if (!unitCredited) rakats++;
            unitCredited = true;
        }
        phase++;
    }
}
