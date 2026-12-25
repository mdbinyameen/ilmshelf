package app.nur.watch;

final class TasbeehReplay {
    private double time = 100;
    private final TasbeehMotion.Calibration calibration = new TasbeehMotion.Calibration();
    private final TasbeehMotion.GestureStart gesture = new TasbeehMotion.GestureStart();
    private TasbeehMotion detector;
    private boolean counting;
    private int starts, counts;

    private void window(int samples, double acceleration, double rotation) {
        for (int i = 0; i < samples; i++) {
            time += .02;
            if (detector == null) calibration.sample(time, acceleration, rotation);
            else if (detector.sample(time, acceleration, rotation) > 0) {
                if (counting) counts++;
                else if (gesture.tap(time)) {
                    counting = true;
                    starts++;
                    detector.suppressThrough(time + .33);
                }
            }
        }
    }

    private void quiet(int samples) { window(samples, .04, .06); }

    private void tap(double magnitude) {
        window(2, magnitude, .14);
        quiet(17);
    }

    private void run() {
        quiet(100);
        assert calibration.readyForTaps() && !calibration.failed();
        for (int i = 0; i < 10; i++) tap(.45 + .02 * i);
        assert calibration.taps() == 10 && calibration.profile().valid();
        detector = new TasbeehMotion(calibration.profile());
        quiet(40);
        tap(.57);
        assert starts == 0 && counts == 0;
        quiet(42);
        tap(.57);
        assert starts == 0 : "Two impulses farther apart must not start";
        tap(.55);
        assert starts == 1 && counts == 0 : "The start gesture must not increment the count";
        quiet(6);
        for (int i = 0; i < 5; i++) tap(.46 + .04 * i);
        assert counts == 5;

        window(2, .6, 3.4); // moving the arm
        quiet(25);
        window(16, .62, .1); // sustained acceleration
        quiet(25);
        window(2, 2.2, .1); // hard impact outside calibration
        quiet(25);
        window(2, .59, Double.NaN); // stale gyro
        quiet(25);
        detector.suppressThrough(time + .42); // touching the watch or haptic pulse
        tap(.55);
        quiet(10);
        assert counts == 5;

        window(2, .62, .28);
        quiet(2);
        tap(.60); // bounce within one tap
        assert counts == 6;

        TasbeehMotion.Calibration noisy = new TasbeehMotion.Calibration();
        for (int i = 0; i < 43; i++) noisy.sample(i * .02, .5, 2);
        assert noisy.failed() && noisy.profile() == null;
        // Swinging the arm while walking is removed, and a tap during it is kept.
        TasbeehMotion.Sharp sharp = new TasbeehMotion.Sharp();
        double swing = 0, knock = 0;
        for (int i = 0; i < 400; i++) {
            double at = i * .01, hit = i == 300 ? 1 : 0;
            double value = sharp.magnitude(at, .8 * Math.sin(2 * Math.PI * 1.8 * at) + hit, 0, 9.81);
            if (i > 50 && i < 300) swing = Math.max(swing, value);
            if (i == 300) knock = value;
        }
        assert swing < .12 && knock > .4 : "Arm swing " + swing + ", tap " + knock;
        System.out.println("Tasbeeh replay passed calibration, double-tap start, counting, and motion rejection");
    }

    public static void main(String[] args) { new TasbeehReplay().run(); }
}
