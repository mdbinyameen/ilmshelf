package app.nur.watch;

import java.util.Random;

/** Simulated prayers with uneven posture. They cannot replace recordings from a real watch. */
final class PrayerStress {
    // Up direction in the watch frame: x along the forearm, z out of the display.
    private static final double[][] POSES = {
        unit(.20, .90, .38), unit(-.80, .15, .58), unit(-.45, .05, .89), unit(-.17, .05, .98), unit(-.97, .15, .18)
    };
    private static final double[] DROPS = {0, .45, 1.10, .80, .30};

    private final Random random;
    private final Pair pair;
    private final boolean pressure;
    private final double[][] habit = new double[5][];
    private final double[][] odd = new double[5][]; // how a restless hand sometimes lies
    private final double[] last = POSES[0].clone();
    private boolean endedEarly;
    /** Times that sujood was shown while the wearer stood. */
    private int jumps;
    private double t, height = 50, lastHeight = 50;

    private PrayerStress(long seed, boolean armed, double floorError) {
        random = new Random(seed);
        pressure = random.nextBoolean();
        // The wearer never repeats the calibrated posture exactly.
        for (int i = 0; i < 5; i++) habit[i] = near(POSES[i], i == Pair.SIT || i == Pair.DOWN ? floorError : 10);
        pair = new Pair(POSES, armed, pressure ? DROPS : null, !armed);
    }

    private static double[] unit(double x, double y, double z) {
        double n = Math.sqrt(x*x + y*y + z*z);
        return new double[]{x/n, y/n, z/n};
    }

    private double[] near(double[] v, double degrees) {
        double s = Math.toRadians(degrees) * .6;
        return unit(v[0] + s*random.nextGaussian(), v[1] + s*random.nextGaussian(), v[2] + s*random.nextGaussian());
    }

    private double between(double low, double high) { return low + (high-low)*random.nextDouble(); }

    private void hold(int pose, double seconds) {
        if (odd[pose] != null) {
            hold(near(habit[pose], 3), 50 - DROPS[pose], seconds * .4);
            hold(near(odd[pose], 5), 50 - DROPS[pose], Math.min(3, seconds * .6));
            return;
        }
        hold(near(habit[pose], 3), 50 - DROPS[pose], seconds);
    }

    private void hold(double[] target, double level, double seconds) {
        double transit = between(.4, .9);
        for (double s = 0; s < transit + seconds; s += .02) {
            double k = Math.min(1, s / transit);
            double[] v = unit(last[0] + k*(target[0]-last[0]) + .008*random.nextGaussian(),
                    last[1] + k*(target[1]-last[1]) + .008*random.nextGaussian(),
                    last[2] + k*(target[2]-last[2]) + .008*random.nextGaussian());
            height = lastHeight + k*(level-lastHeight) + .03*random.nextGaussian();
            int before = pair.phase();
            pair.sample(v, null, k > .15 && k < .85 || random.nextInt(60) == 0, t += .02,
                    pressure ? height : Double.NaN, false);
            if (k == 1 && level > 49.4 && before != pair.phase() && (pair.phase() == 4 || pair.phase() == 6)) jumps++;
        }
        System.arraycopy(target, 0, last, 0, 3);
        lastHeight = level;
    }

    /** A hand slides on the floor and returns while the head stays down. */
    private void sujood(double seconds) {
        double[] down = near(habit[Pair.DOWN], 3);
        if (random.nextInt(8) == 0) {
            hold(down, 50 - DROPS[Pair.DOWN], seconds * .5);
            hold(near(POSES[random.nextBoolean() ? Pair.SIT : Pair.BOW], 8), 50 - DROPS[Pair.DOWN], between(.05, .25));
            hold(down, 50 - DROPS[Pair.DOWN], seconds * .5);
        } else hold(down, 50 - DROPS[Pair.DOWN], seconds);
    }

    private void tashahhud(double seconds) {
        for (double s = 0; s < seconds; s += 8) {
            hold(Pair.SIT, 7);
            if (random.nextInt(4) == 0) hold(near(habit[Pair.DOWN], 6), 50 - DROPS[Pair.SIT], between(.1, .5));
        }
        hold(Pair.SIT, 2);
    }

    private Pair pray(int rakats) {
        if (pair.armed()) {
            hold(Pair.ARMS_DOWN, 4);
            hold(unit(.75, .2, .6), 50.4, .4);
        }
        for (int i = 1; i <= rakats; i++) {
            hold(Pair.STAND, between(8, 40));
            hold(Pair.BOW, between(1.0, 6));
            if (random.nextInt(5) == 0) hold(Pair.STAND, between(.4, 3));
            else hold(Pair.ARMS_DOWN, between(.3, 3));
            sujood(between(1.5, 7));
            hold(Pair.SIT, between(.8, 4));
            sujood(between(1.5, 7));
            if (i == 2 && rakats > 2) tashahhud(25);
            if (i == rakats) tashahhud(50);
        }
        endedEarly = pair.ended;
        pair.finish();
        hold(Pair.ARMS_DOWN, 7);
        return pair;
    }

    /** Hands rise to the ears and fold. A phone call rarely looks like it, and nothing is saved without a full rakat. */
    private static void takbir() {
        double[] ear = unit(.85, .2, .45);
        int slow = 0, restless = 0, call = 0;
        for (int seed = 0; seed < 500; seed++) {
            PrayerStress prayer = new PrayerStress(seed, true, 5);
            prayer.hold(Pair.ARMS_DOWN, 3);
            prayer.hold(prayer.near(ear, 12), 50.4, prayer.between(.3, 2.5));
            prayer.hold(Pair.STAND, 3);
            if (prayer.pair.takbir) slow++;
            prayer = new PrayerStress(seed, true, 5);
            for (int i = 0; i < 4; i++) prayer.hold(prayer.near(POSES[Pair.ARMS_DOWN], 25), 49.7, .4);
            prayer.hold(prayer.near(ear, 12), 50.4, .4);
            prayer.hold(Pair.STAND, 3);
            if (prayer.pair.takbir) restless++;
            prayer = new PrayerStress(seed, true, 5);
            prayer.hold(prayer.near(ear, 12), 50.4, 20);
            prayer.hold(Pair.ARMS_DOWN, 5);
            if (prayer.pair.takbir) call++;
        }
        System.out.printf("Takbir heard: %.1f%% slow, %.1f%% after restless hands, %.1f%% phone calls mistaken%n", slow / 5., restless / 5., call / 5.);
        assert slow > 470 && restless > 450 && call < 30 : "Takbir detection fell";
    }

    /** Hands on the thighs feel almost like hands on the floor, so tilt alone cannot show the second sujood. */
    private static void sameHand() {
        for (double apart : new double[]{4, 6, 9}) {
            int rakats = 0, sujood = 0, sure = 0, runs = 600;
            for (int seed = 0; seed < runs; seed++) {
                PrayerStress prayer = new PrayerStress(seed * 17L + 3, false, 5);
                double[] down = prayer.habit[Pair.DOWN], away = prayer.near(new double[]{down[2], down[1], -down[0]}, 20);
                double k = Math.tan(Math.toRadians(apart));
                prayer.habit[Pair.SIT] = unit(down[0] + k * away[0], down[1] + k * away[1], down[2] + k * away[2]);
                Pair p = prayer.pray(4);
                if (p.rakats == 4) rakats++;
                if (p.sujood == 8) sujood++;
                if (p.uncertainAtEnd() == 0) sure++;
            }
            int warned = 0;
            for (int seed = 0; seed < runs; seed++) {
                PrayerStress prayer = new PrayerStress(seed * 17L + 3, false, 5);
                for (int i = 0; i < 2; i++) {
                    prayer.hold(Pair.STAND, 9);
                    prayer.hold(Pair.BOW, 3);
                    prayer.hold(Pair.ARMS_DOWN, 1.5);
                    prayer.sujood(4); // the second one is forgotten
                }
                prayer.hold(Pair.STAND, 9);
                if (prayer.pair.uncertainRakats > 0) warned++;
            }
            if (apart == 4) System.out.printf("Forgotten sujood noticed: %.0f%%%n", 100. * warned / runs);
            System.out.printf("Sitting %.0f° from sujood: %.0f%% rakats, %.0f%% sujood, %.0f%% without doubt%n", apart, 100. * rakats / runs, 100. * sujood / runs, 100. * sure / runs);
        }
    }

    /** With the counter open the hands need not reach the ears exactly. */
    private static void easyTakbir() {
        double[][] raised = {unit(.85, .2, .45), unit(.55, .3, .75), unit(.45, -.3, .8), unit(.35, .75, .5)};
        for (double[] hand : raised) {
            int heard = 0;
            for (int seed = 0; seed < 300; seed++) {
                PrayerStress prayer = new PrayerStress(seed, true, 5);
                prayer.pair.expectingPrayer = true;
                prayer.hold(Pair.STAND, 3); // looking at the watch
                prayer.hold(Pair.ARMS_DOWN, 2);
                prayer.hold(prayer.near(hand, 12), 50.3, prayer.between(.2, 1.2));
                prayer.hold(Pair.STAND, 5);
                if (prayer.pair.takbir) heard++;
            }
            System.out.printf("Hands raised to %.2f: %.0f%% heard%n", hand[0], heard / 3.);
        }
    }

    /** Folded or hanging hands can tilt like hands on the floor. The wearer has not gone down, so no sujood may appear. */
    private static void standingLikeSujood() {
        for (int part = 0; part < 2; part++) for (double toward : new double[]{.35, .55, .7}) {
            int jumps = 0, right = 0, prayers = 0;
            for (int seed = 0; prayers < 500; seed++) {
                PrayerStress prayer = new PrayerStress(seed * 13L + 5, false, 5);
                if (prayer.pressure != (part == 0)) continue;
                prayers++;
                double[] down = prayer.habit[Pair.DOWN];
                for (int pose : new int[]{Pair.STAND, Pair.ARMS_DOWN}) {
                    double[] own = prayer.habit[pose];
                    prayer.odd[pose] = unit(own[0] + toward * (down[0] - own[0]), own[1] + toward * (down[1] - own[1]), own[2] + toward * (down[2] - own[2]));
                }
                if (prayer.pray(4).rakats == 4) right++;
                if (prayer.jumps > 0) jumps++;
            }
            System.out.printf("Standing hands %.0f%% toward sujood, %s: %.0f%% of prayers jump, %.0f%% rakats right%n",
                    toward * 100, part == 0 ? "with barometer" : "without", jumps / 5., right / 5.);
            assert part == 1 || jumps < 50 : "Sujood appears while standing";
        }
    }

    /** From the second rakat the folded hands lie differently from calibration. Standing up must still be noticed. */
    private static void foldedDifferently() {
        for (double degrees : new double[]{30, 45, 60}) {
            int right = 0, stuck = 0, prayers = 0;
            for (int seed = 0; prayers < 400; seed++) {
                PrayerStress prayer = new PrayerStress(seed * 19L + 7, false, 5);
                if (!prayer.pressure) continue;
                prayers++;
                for (int i = 1; i <= 4; i++) {
                    if (i == 2) prayer.habit[Pair.STAND] = prayer.turned(POSES[Pair.STAND], degrees);
                    prayer.hold(Pair.STAND, prayer.between(8, 25));
                    if (!prayer.pair.now().equals(Pair.QIYAM)) stuck++;
                    prayer.hold(Pair.BOW, prayer.between(2, 6));
                    prayer.hold(Pair.ARMS_DOWN, prayer.between(.5, 3));
                    prayer.sujood(prayer.between(2, 7));
                    prayer.hold(Pair.SIT, prayer.between(1, 4));
                    prayer.sujood(prayer.between(2, 7));
                    if (i == 2) prayer.tashahhud(25);
                    if (i == 4) prayer.tashahhud(40);
                }
                prayer.pair.finish();
                if (prayer.pair.rakats == 4) right++;
            }
            System.out.printf("Hands folded %.0f° differently from the second rakat: %.0f%% rakats right, %d of %d stands missed%n", degrees, right / 4., stuck, prayers * 4);
            assert right > 340 && stuck < 240 : "Stuck after the second sujood";
        }
    }

    private double[] turned(double[] v, double degrees) {
        double[] r = unit(random.nextGaussian(), random.nextGaussian(), random.nextGaussian());
        double d = Pair.dot(v, r), a = Math.toRadians(degrees);
        r = unit(r[0] - d * v[0], r[1] - d * v[1], r[2] - d * v[2]);
        return unit(Math.cos(a) * v[0] + Math.sin(a) * r[0], Math.cos(a) * v[1] + Math.sin(a) * r[1], Math.cos(a) * v[2] + Math.sin(a) * r[2]);
    }

    /** The optional alert must stay quiet in a complete prayer and speak when a position is left out. */
    private static void missedAlert() {
        for (boolean likeFloor : new boolean[]{false, true}) {
            int runs = 1000, falseAlarms = 0, sujood = 0, ruku = 0;
            for (int seed = 0; seed < runs; seed++) for (int left = 0; left < 3; left++) {
                PrayerStress prayer = new PrayerStress(seed * 23L + 11, false, 5);
                if (likeFloor) prayer.habit[Pair.SIT] = prayer.near(prayer.habit[Pair.DOWN], 6);
                for (int i = 1; i <= 2; i++) {
                    prayer.hold(Pair.STAND, prayer.between(8, 20));
                    if (left != 2 || i == 1) prayer.hold(Pair.BOW, prayer.between(1.5, 6));
                    if (left != 2 || i == 1) prayer.hold(Pair.ARMS_DOWN, prayer.between(.5, 3));
                    prayer.sujood(prayer.between(2, 7));
                    if (left != 1 || i == 2) {
                        prayer.hold(Pair.SIT, prayer.between(1, 4));
                        prayer.sujood(prayer.between(2, 7));
                    }
                }
                prayer.tashahhud(30);
                String missed = prayer.pair.missedPosition;
                if (left == 0 && !missed.isEmpty()) falseAlarms++;
                if (left == 1 && missed.equals("Sujood")) sujood++;
                if (left == 2 && missed.equals("Ruku")) ruku++;
            }
            System.out.printf("Missed position alert, sitting %s: %.1f%% false alarms, %.0f%% of left-out sujood, %.0f%% of left-out ruku%n",
                    likeFloor ? "like sujood" : "clear", falseAlarms * 100. / runs, sujood * 100. / runs, ruku * 100. / runs);
            assert likeFloor || falseAlarms < .03 * runs && sujood > .85 * runs && ruku > .9 * runs : "Missed position alert is unreliable";
        }
    }

    public static void main(String[] args) {
        missedAlert();
        foldedDifferently();
        standingLikeSujood();
        sameHand();
        easyTakbir();
        int runs = 1500;
        double lowest = 1;
        int early = 0;
        for (boolean armed : new boolean[]{false, true})
            for (int rakats = 2; rakats <= 4; rakats++) {
                int right = 0, extra = 0, over = 0, silent = 0, ended = 0, positions = 0;
                boolean auto = armed;
                int length = rakats;
                PrayerStress[] results = java.util.stream.IntStream.range(0, runs).parallel().mapToObj(seed -> {
                    PrayerStress prayer = new PrayerStress(seed * 31L + length, auto, 5);
                    prayer.pray(length);
                    return prayer;
                }).toArray(PrayerStress[]::new);
                for (PrayerStress prayer : results) {
                    Pair p = prayer.pair;
                    if (p.rakats == rakats && java.util.Arrays.equals(p.entered, new int[]{rakats, rakats, rakats, rakats, rakats, rakats, rakats})) positions++;
                    if (p.ended && !prayer.endedEarly) ended++;
                    if (prayer.endedEarly) early++;
                    int counted = p.rakats;
                    if (counted == rakats) right++;
                    else if (p.uncertainAtEnd() == 0) silent++;
                    if (counted > rakats) over++;
                    if (p.extraSujood > 0) extra++;
                }
                lowest = Math.min(lowest, right / (double) runs);
                System.out.printf("%s %d rakats: %.1f%% exact, %.1f%% too many, %.1f%% false extra sujood, %.1f%% wrong with no warning, %.1f%% end noticed, %.1f%% every position counted%n",
                        armed ? "auto  " : "manual", rakats, 100.0*right/runs, 100.0*over/runs, 100.0*extra/runs, 100.0*silent/runs, 100.0*ended/runs, 100.0*positions/runs);
            }
        System.out.println("Ended too early: " + early);
        // The hand often lies differently in sujood than it did in calibration. The count must not stay in the first rakat.
        long moved = java.util.stream.IntStream.range(0, runs).parallel()
                .filter(seed -> new PrayerStress(seed * 31L + 2, false, 10).pray(2).rakats == 2).count();
        System.out.printf("Different hand in sujood: %.1f%% exact%n", 100.0 * moved / runs);
        assert moved > .93 * runs : "Stuck when the hand lies differently in sujood";
        takbir();
        if (args.length > 0) assert lowest >= Double.parseDouble(args[0]) : "Accuracy fell to " + lowest;
    }
}
