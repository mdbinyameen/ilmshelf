package app.nur.watch;
class Replay {
    static final double[] stand={1,0,0}, bow={0,1,0}, down={0,0,1};
    static double t;
    static Pair p;
    static void pose(double[] v,int n){
        for(int i=0;i<n;i++) p.sample(v,t+=.05);
    }
    static void window(double[] v, double[] orientation, int n, boolean noise) {
        for (int i = 0; i < n; i++) {
            p.sample(v, orientation, noise && i % 6 == 4, t += .04);
        }
    }

    static void holdAt(double[] pose, double altitude, int samples) {
        for(int i=0; i<samples; i++) p.sample(pose,null,false,t+=.02,altitude,true);
    }

    static void pressureReplay(double[][] calibration) {
        p = new Pair(calibration, true, new double[]{0, .45, 1.10});
        holdAt(down,98.9,80);
        p.sample(bow,null,true,t+=.02,99.4,true);
        holdAt(stand,100,100);
        assert p.takbir && p.bows == 0;
        for (int i=1;i<=2;i++) {
            holdAt(stand,100,130);
            holdAt(new double[]{.67,.742,0},99.55,65);
            assert p.bows == i : "Altitude-assisted ruku";
            holdAt(stand,100,80);
            double[] pressureAssistedDown = {.6, 0, .8};
            holdAt(pressureAssistedDown,98.9,24);
            assert p.sujood==2*i-2 : "Pressure-assisted tilt needs more dwell";
            holdAt(pressureAssistedDown,98.9,18);
            holdAt(bow,99.5,67);
            assert p.next().equals("Second sujood");
            holdAt(down,98.9,140);
            assert p.rakats==i && p.extraSujood==0;
            holdAt(bow,99.5,80);
        }
        for (double duration:p.seconds) assert duration>0;
        System.out.println("Passed wrist raise, pressure-assisted bows, dwell and position times");
    }

    static void manualOrientationRecovery() {
        double[] liveStand = {0, -1, 0}, liveBow = {.866, 0, -.5};
        double[] rise = {.9, -.43, 0};
        double[] first = {.55, -.60, .58}, second = {.64, -.58, .505};
        double[] seat = {.39, -.60, .70};
        double[][] calibration = {{1, 0, 0}, {.88, -.22, -.42}, {.62, -.52, .59},
                {.40, -.25, .88}, {.97, 0, .24}};
        for (int expected : new int[]{4, 3, 2}) {
            p = new Pair(calibration, false, new double[]{0, .07, 1.1, 1.12, .14});
            for (int i = 1; i <= expected; i++) {
                holdAt(liveStand, 44.7, 160);
                holdAt(liveBow, 44.6, 65);
                holdAt(rise, 44.55, 65);
                holdAt(first, 43.46, 120);
                holdAt(seat, 43.59, 90);
                assert p.rakats == i - 1 && p.sujood == 2*i - 1
                        : "Sitting should not complete a rakat";
                holdAt(second, 43.41, 130);
                holdAt(seat, 43.56, 140);
                assert p.rakats == i && p.bows == i && p.sujood == 2*i
                        : "Expected a complete rakat with a different wrist orientation";
            }
            holdAt(new double[]{.38, -.55, .742}, 43.53, 100);
            assert p.extraSujood == 0 && p.uncertainAtEnd() == 0 : "Final sitting produced an extra Sujood";
        }
        System.out.println("Passed manual pose recovery and final sitting when wrist orientation differs from calibration");
    }

    static void variableMotion(double[][] poses) {
        p = new Pair(poses);
        double[] downOrientation = {1, 0, 0, 0};
        double[] seatedOrientation = {Math.cos(Math.PI/9), 0, 0, Math.sin(Math.PI/9)};
        for (int i = 1; i <= 2; i++) {
            window(stand, null, 16, false);
            window(bow, null, 16, true);
            window(stand, null, 10, false);
            window(down, downOrientation, 17, true);
            // A held prostration cannot complete a pair by itself.
            window(down, downOrientation, 30, false);
            assert p.rakats == i - 1 && p.sujood == 2*i - 1;
            // Wrist rotation can distinguish sitting even if downward tilt looks the same.
            window(down, seatedOrientation, 12, false);
            window(down, seatedOrientation, 20, false);
            assert p.rakats == i - 1 && p.sujood == 2*i - 1;
            // Quaternion sign can change without changing the physical orientation.
            window(down, new double[]{-1, 0, 0, 0}, 17, true);
            assert p.rakats == i && p.bows == i && p.sujood == 2*i;
        }
        System.out.println("Passed intermittent movement noise and same-tilt sitting replay");
    }

    static void positionTotals() {
        double[] sit = {-1, 0, 0};
        double[][] poses = {stand, bow, down, sit};
        p = new Pair(poses);
        pose(stand, 100);
        assert p.qiyam == 1 : "A held Qiyam should count once";
        pose(bow, 20);
        pose(stand, 20);
        assert p.qiyam == 1 && p.bows == 1 : "Iʿtidal is separate from Qiyam";
        pose(down, 20);
        pose(sit, 25);
        assert p.sujood == 1 && p.sitting == 1 && p.rakats == 0;
        pose(down, 20);
        pose(sit, 25);
        pose(stand, 35);
        assert p.qiyam == 2 && p.sujood == 2 && p.sitting == 2 && p.rakats == 1;
        p = new Pair(poses, true);
        pose(stand, 40);
        assert p.qiyam == 0 && p.bows == 0 : "Incidental standing before Takbir must not count";
        window(down, null, 45, false);
        window(stand, null, 45, false);
        assert p.takbir && p.qiyam == 1 && p.bows == 0 : "Standing after Takbir counts once";
    }

    static void heldSujood(double[][] calibration) {
        p = new Pair(calibration);
        pose(stand,30); pose(bow,20); pose(stand,20);
        // This gravity reading is within both old entry and exit thresholds.
        double[] obliqueDown = {.5, 0, Math.sqrt(.75)};
        pose(obliqueDown, 350);
        assert p.sujood == 1 && p.rakats == 0 && p.extraSujood == 0
                : "Held sujood counted " + p.sujood + " times";
        pose(bow,15); pose(obliqueDown,350);
        assert p.sujood == 2 && p.rakats == 1 && p.extraSujood == 0
                : "Held second sujood changed counts";
        pose(bow,15); pose(obliqueDown,350);
        assert p.sujood == 3 && p.rakats == 1 && p.extraSujood == 1
                : "A distinct extra sujood should count once";
    }

    static void delayedSitting() {
        double[] seat = sitting(30);
        p = new Pair(new double[][]{stand, bow, down, seat, armsDown});
        pose(stand, 20);
        pose(bow, 20);
        pose(armsDown, 20);
        for (int i = 1; i <= 2; i++) {
            pose(down, 20);
            pose(bow, 8); // The wrist leaves sujood before settling into the seat.
            assert p.sujood == i && p.sitting == i - 1;
            pose(seat, 25);
            assert p.sitting == i : "Missed sitting after sujood " + i;
            assert p.rakats == i - 1 : "Sitting must not change the rakat count";
        }
        pose(stand, 20);
        assert p.bows == 1 && p.rakats == 1 && p.extraSujood == 0 && p.sitting == 2;
        System.out.println("Passed delayed sitting after both sujood");
    }

    /** The screen names the position the wearer is in, and Qiyam stays until the bow. */
    static void shownPositions() {
        double[] seat = sitting(30);
        p = new Pair(new double[][]{stand, bow, down, seat, armsDown});
        p.target = 4;
        for (int i = 1; i <= 4; i++) {
            pose(stand, 200);
            shows("Qiyam", "Ruku");
            pose(bow, 20);
            shows("Ruku", "Iʿtidal");
            pose(armsDown, 20);
            shows("Iʿtidal", "First sujood");
            pose(down, 20);
            shows("First sujood", "Jalsah");
            pose(seat, 25);
            shows("Jalsah", "Second sujood");
            pose(down, 20);
            shows("Second sujood", i % 2 == 0 ? "Tashahhud" : "Qiyam");
            if (i % 2 == 0) {
                pose(seat, 300);
                shows("Tashahhud", i == 4 ? "Salam" : "Qiyam");
            }
        }
        System.out.println("Passed the position names of four rakats");
    }

    private static void shows(String now, String next) {
        assert p.now().equals(now) && p.next().equals(next)
                : "Shows " + p.now() + " then " + p.next() + ", not " + now + " then " + next;
    }

    static void ambiguousSitting(double[][] calibration) {
        p = new Pair(calibration);
        pose(stand,30); pose(bow,20); pose(stand,20); pose(down,20);
        // The seated tilt has moved away from sujood but still matches calibration.
        pose(new double[]{.5, 0, Math.sqrt(.75)}, 200);
        assert p.next().equals("Second sujood") && p.sujood == 1;
        pose(down,20);
        assert p.rakats == 1 && p.sujood == 2;
    }

    static void shortSecondSujood(double[][] calibration) {
        p = new Pair(calibration);
        holdAt(stand,100,50); holdAt(bow,99.5,50); holdAt(stand,100,50);
        holdAt(down,98.9,130); holdAt(bow,99.5,90);
        assert p.sujood == 1 && p.next().equals("Second sujood");
        holdAt(down,98.9,40);
        assert p.sujood == 2 && p.rakats == 1
                : "Short second sujood stuck at " + p.next() + " with " + p.sujood;
    }

    private static double[] lastObserved = stand;
    private static final double[] armsDown = {-.22, -Math.sqrt(1-.22*.22), 0};

    private static double[] sitting(int degrees) {
        double radians = Math.toRadians(degrees);
        return new double[]{Math.sin(radians), 0, Math.cos(radians)};
    }

    private static void observed(double[] v, double[] q, double height, double seconds) {
        for (int i = 0; i < Math.round(seconds / .02); i++) {
            // Include transit and brief gyro interruptions among small variations in gravity.
            boolean moving = i < 5 || i % 19 == 11;
            double n = .006 * Math.sin(i * 2.7);
            double blend = Math.min(1, (i + 1) / 5.0);
            double x = blend * v[0] + (1-blend)*lastObserved[0] + n;
            double y = blend * v[1] + (1-blend)*lastObserved[1] - n;
            double z = blend * v[2] + (1-blend)*lastObserved[2] + n;
            double norm = Math.sqrt(x*x + y*y + z*z);
            p.sample(new double[]{x/norm, y/norm, z/norm}, q, moving, t += .02,
                    height + n, false);
        }
        lastObserved = v;
    }

    private static void sweep() {
        int failures = 0, runs = 0;
        String first = null;
        for (int angle = 15; angle <= 55; angle += 5)
            for (double sujoodDuration : new double[]{1.5, 2, 3, 4.5, 6})
                for (double sittingDuration : new double[]{.7, 1, 1.5, 2, 3})
                    for (boolean pressure : new boolean[]{false, true})
                        for (boolean quaternion : new boolean[]{false, true}) {
                            double[] seat = sitting(angle);
                            double h = pressure ? 42 : Double.NaN;
                            double[] identity = quaternion ? new double[]{1,0,0,0} : null;
                            double a = Math.toRadians(angle) / 2;
                            double[] sittingQ = quaternion ? new double[]{Math.cos(a),0,Math.sin(a),0} : null;
                            lastObserved = stand;
                            p = new Pair(new double[][]{stand, bow, down, seat, armsDown}, false,
                                    pressure ? new double[]{0, .82, 1.52, 1.10, .30} : null);
                            for (int unit = 0; unit < 4; unit++) {
                                observed(stand, identity, h, 1.1);
                                observed(bow, identity, h-.82, .85);
                                observed(armsDown, identity, h-.30, .75);
                                observed(down, identity, h-1.52, sujoodDuration);
                                observed(seat, sittingQ, h-1.10, sittingDuration);
                                observed(down, identity, h-1.52, sujoodDuration);
                                if (unit == 1 || unit == 3) observed(seat, sittingQ, h-1.10, 100);
                            }
                            runs++;
                            if (p.rakats != 4 || p.bows != 4 || p.sujood != 8 || p.extraSujood != 0) {
                                failures++;
                                if (first == null) first = angle + "° Jalsah=" + sittingDuration
                                        + "s Sujood=" + sujoodDuration + "s pressure=" + pressure
                                        + " quaternion=" + quaternion + " → " + p.rakats + " rakats, "
                                        + p.bows + " Ruku, " + p.sujood + " Sujood, " + p.extraSujood + " extra";
                            }
                        }
        assert failures == 0 : failures + "/" + runs + " four-rakat sequences failed; first: " + first;
        System.out.println("Passed " + runs + " four-rakat sequences");
    }

    private static void calibratedHeight() {
        double[] seat = sitting(25);
        p = new Pair(new double[][]{stand,bow,down,seat,armsDown}, false,
                new double[]{0,.82,1.52,1.10,.30});
        holdAt(bow,41.18,60);
        assert p.bows == 0 : "A manual session must confirm Qiyam first";
        holdAt(stand, 42, 65);
        holdAt(new double[]{.67,.742,0}, 41.18, 55);
        assert p.bows == 1 : "Calibrated height should assist Ruku outside the old range";
        holdAt(armsDown, 41.7, 55);
        // A Jalsah at the expected Sujood height must still be excluded.
        holdAt(seat, 40.48, 90);
        assert p.sujood == 0 : "Barometer cannot override the calibrated Jalsah angle";
        holdAt(down, 40.48, 90);
        holdAt(seat, 40.9, 35);
        holdAt(down, 40.48, 75);
        assert p.bows == 1 && p.sujood == 2 && p.rakats == 1 && p.uncertainAtEnd() == 0;
    }

    private static void missedStep() {
        p = new Pair(new double[][]{stand, bow, down, sitting(30), armsDown});
        pose(stand,30); pose(bow,20); pose(stand,15); pose(down,30);
        // The second Sujood was missed. The next Ruku proves the first rakat is over.
        pose(stand,30); pose(bow,20); pose(stand,15);
        pose(down,30); pose(sitting(30),20); pose(down,30);
        assert p.rakats == 2 && p.bows == 2 && p.sujood == 3 && p.extraSujood == 0
                : "Missed Sujood recovery counted " + p.rakats + " rakats, " + p.bows
                + " Ruku, " + p.sujood + " Sujood and " + p.extraSujood + " extra";
        assert p.uncertainAtEnd() == 1 : "Missing Sujood must flag exactly one uncertain rakat";
    }

    public static void main(String[] args){
        positionTotals();
        delayedSitting();
        shownPositions();
        if (args.length > 0) {
            if ("sweep".equals(args[0])) sweep();
            else missedStep();
            return;
        }
        p = new Pair(new double[][]{stand,bow,down,sitting(30),armsDown});
        pose(bow,30);
        assert p.bows == 0 : "Isolated Ruku must remain provisional";
        pose(armsDown,25); pose(down,30); pose(sitting(30),25); pose(down,30);
        assert p.bows == 1 && p.sujood == 2 && p.rakats == 1 : "Missed opening Qiyam";
        double[][] missed = {stand,bow,down,sitting(30),armsDown};
        double[] heights = {0,.4,1.1,.8,.2};
        double[] high = {0,0,-1}, low = {-.6,-.6,.529};
        for (boolean manual : new boolean[]{false,true}) {
            p = new Pair(missed,false,heights,manual);
            holdAt(high,100,100);
            holdAt(new double[]{-1,0,0},99.5,100);
            assert p.bows == 0;
            holdAt(low,98.7,100);
            holdAt(new double[]{-.4,-.5,.768},98.7,65);
            holdAt(low,98.7,100);
            assert p.rakats == (manual ? 1 : 0);
            assert p.calibratedPoses() == missed;
        }
        t = 0;
        Calibration cal = new Calibration(0);
        double[][] posture = {stand, bow, down, sitting(15), armsDown};
        double[] altitudes = {42, 41.18, 40.48, 40.9, 41.7};
        double[] expectedDrops = {0, .82, 1.52, 1.10, .30};
        while (!cal.complete() && t < 40) {
            int pose = cal.pose();
            cal.sample(posture[pose], altitudes[pose], t += .05);
            assert cal.error == null : cal.error;
        }
        assert cal.complete();
        for (int i = 0; i < expectedDrops.length; i++) {
            assert Math.abs(cal.heightDrops[i] - expectedDrops[i]) < .001;
        }
        assert !Pair.distinct(new double[][]{stand,stand,down});
        double[][] legacy = java.util.Arrays.copyOf(cal.poses, 3);
        heldSujood(legacy);
        ambiguousSitting(legacy);
        shortSecondSujood(legacy);
        System.out.println("Passed held sujood, ambiguous sitting and a short second sujood with pressure");
        p=new Pair(legacy);
        pose(stand,40);pose(down,40);pose(stand,40);
        assert p.sujood==0;
        for(int i=1;i<=2;i++){
            pose(stand,30);pose(bow,30);pose(stand,9);
            pose(new double[]{.4,0,.9165},16);
            pose(bow,9);pose(down,80);
            assert p.rakats==i && p.bows==i && p.sujood==2*i;
        }
        System.out.println(p.bows+" bows, "+p.sujood+" sujood, "+p.rakats+" rakats");
        pose(stand,40);pose(bow,30);pose(stand,20);pose(down,200);
        pose(stand,10);pose(down,4);pose(stand,20);
        assert p.rakats==2;
        t+=5;pose(down,80);
        assert p.rakats==2;
        System.out.println("Held pose, brief motion and dropped signal passed");
        pressureReplay(legacy);
        variableMotion(legacy);
        manualOrientationRecovery();
        for (int samples : new int[]{0, 7}) {
            p = new Pair(legacy);
            pose(stand,30); pose(bow,20); pose(stand,20);
            pose(down,20); pose(bow,15); pose(down,20);
            pose(stand,30); pose(bow,samples); pose(stand,15);
            pose(down,30); pose(bow,15); pose(down,20);
            assert p.extraSujood == 0 : "False alert after returning to standing";
            if (samples == 0) assert p.bows == 1 : "Sitting counted as a bow";
            if (samples > 0) assert p.rakats == 2 && p.bows == 2 && p.sujood == 4;
        }
        p = new Pair(legacy);
        pose(stand,30);pose(down,240);pose(bow,30);
        assert p.bows==0 : "A stale standing pose armed an unrelated bow";
        pose(stand,3000);pose(bow,20);
        assert p.bows==1 : "A long continuous stand must allow the first bow";
        p = new Pair(legacy,true);
        for(int i=1;i<=2;i++){
            pose(bow,15);
            assert p.bows==i && p.sujood==2*(i-1);
            pose(stand,20);pose(down,20);
            assert p.sujood==2*i-1;
            pose(bow,16);pose(down,30);
            if(i==1)pose(stand,30);
        }
        pose(bow,20);pose(down,100);
        assert p.extraSujood==1 && p.sujood==5 && p.rakats==2 && p.bows==2;
        pose(stand,20);pose(bow,20);pose(stand,20);pose(down,20);pose(bow,20);pose(down,20);
        assert p.extraSujood==1 && p.sujood==7 && p.rakats==3;
        System.out.println("Passed automatic first bow, extra prostration and recovery");
        sweep();
        calibratedHeight();
        missedStep();
    }
}
