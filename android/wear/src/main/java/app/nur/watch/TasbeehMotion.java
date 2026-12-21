package app.nur.watch;

import java.util.Arrays;

/** Counts short acceleration impulses while the counting wrist is steady. */
final class TasbeehMotion {
    static final int PRACTICE_TAPS = 10;
    static final double MAX_ROTATION = 1.7;
    private static final double MAX_PULSE_SECONDS = .16;
    private static final double COOLDOWN_SECONDS = .24;
    private static final double MAX_SAMPLE_GAP = .10;
    private static final double STARTUP_SECONDS = .55;

    static final class Profile {
        final double threshold, maximum;

        Profile(double threshold, double maximum) {
            this.threshold = threshold;
            this.maximum = maximum;
        }

        boolean valid() {
            return Double.isFinite(threshold) && Double.isFinite(maximum)
                    && threshold > 0 && maximum > threshold;
        }
    }

    static final class Calibration {
        private final double[] peaks = new double[PRACTICE_TAPS];
        private double start = Double.NaN, sum, sumSquares;
        private int quietSamples, taps;
        private TasbeehMotion detector;
        private double practiceThreshold;
        private boolean failed;

        void sample(double time, double acceleration, double rotation) {
            if (failed || taps == PRACTICE_TAPS) return;
            if (Double.isNaN(start)) start = time;
            double elapsed = time - start;
            if (elapsed < STARTUP_SECONDS) return;
            if (elapsed < 1.85) {
                if (!Double.isFinite(rotation) || rotation > .5 || acceleration > 1.5) {
                    failed = true;
                    return;
                }
                sum += acceleration;
                sumSquares += acceleration * acceleration;
                quietSamples++;
                return;
            }
            if (detector == null) {
                if (quietSamples < 20) {
                    failed = true;
                    return;
                }
                double mean = sum / quietSamples;
                double deviation = Math.sqrt(Math.max(0, sumSquares / quietSamples - mean * mean));
                practiceThreshold = Math.max(.12, 1.6 * (mean + 3 * deviation));
                if (practiceThreshold > 1) {
                    failed = true;
                    return;
                }
                detector = new TasbeehMotion(new Profile(practiceThreshold, 8));
            detector.startedAt = start;
            }
            double peak = detector.sample(time, acceleration, rotation);
            if (peak > 0) peaks[taps++] = peak;
        }

        int taps() { return taps; }
        boolean readyForTaps() { return detector != null; }
        boolean failed() { return failed; }

        Profile profile() {
            if (taps != PRACTICE_TAPS) return null;
            double[] sorted = peaks.clone();
            Arrays.sort(sorted);
            double median = (sorted[4] + sorted[5]) / 2;
            double floor = Math.max(practiceThreshold, Math.min(.65 * median, .85 * sorted[0]));
            return new Profile(floor, 2.2 * sorted[8]);
        }
    }

    static final class GestureStart {
        private static final double DOUBLE_TAP_WINDOW = .8;
        private double firstTap = Double.NEGATIVE_INFINITY;

        boolean tap(double time) {
            if (time - firstTap <= DOUBLE_TAP_WINDOW) {
                reset();
                return true;
            }
            firstTap = time;
            return false;
        }

        void reset() { firstTap = Double.NEGATIVE_INFINITY; }
    }

    private final Profile profile;
    private double startedAt = Double.NaN, lastSample = Double.NEGATIVE_INFINITY;
    private double blockedUntil = Double.NEGATIVE_INFINITY;
    private double pulseAt = Double.NaN, pulsePeak;
    private boolean ready;

    TasbeehMotion(Profile profile) {
        this.profile = profile;
    }

    void suppressThrough(double time) {
        blockedUntil = Math.max(blockedUntil, time);
        pulseAt = Double.NaN;
        ready = false;
    }

    /** Returns a completed tap's peak, or zero when no tap is confirmed. */
    double sample(double time, double acceleration, double rotation) {
        if (time <= lastSample) return 0;
        if (Double.isNaN(startedAt)) startedAt = time;
        if (time - lastSample > MAX_SAMPLE_GAP) {
            pulseAt = Double.NaN;
            ready = false;
        }
        lastSample = time;
        if (!Double.isFinite(rotation) || rotation > MAX_ROTATION || acceleration > profile.maximum) {
            suppressThrough(time + COOLDOWN_SECONDS);
            return 0;
        }
        if (time - startedAt < STARTUP_SECONDS || time < blockedUntil) return 0;
        if (acceleration < profile.threshold * .55) {
            double peak = !Double.isNaN(pulseAt) && time - pulseAt <= MAX_PULSE_SECONDS ? pulsePeak : 0;
            pulseAt = Double.NaN;
            ready = true;
            if (peak > 0) suppressThrough(time + COOLDOWN_SECONDS);
            return peak;
        }
        if (!Double.isNaN(pulseAt)) {
            if (time - pulseAt > MAX_PULSE_SECONDS) {
                pulseAt = Double.NaN;
                ready = false;
            } else {
                pulsePeak = Math.max(pulsePeak, acceleration);
            }
        } else if (ready && acceleration >= profile.threshold) {
            pulseAt = time;
            pulsePeak = acceleration;
            ready = false;
        }
        return 0;
    }
}
