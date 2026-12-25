package app.nur.daily;

import static org.junit.Assert.assertEquals;

import org.junit.Test;

public class CompassHeadingTest {
    /** A phone whose top points to `heading`, raised by `tilt` degrees towards the reader. */
    private static float[] held(double heading, double tilt) {
        double h = Math.toRadians(heading), t = Math.toRadians(tilt);
        double[] x = { Math.cos(h), -Math.sin(h), 0 };
        double[] y = { Math.sin(h) * Math.cos(t), Math.cos(h) * Math.cos(t), Math.sin(t) };
        double[] z = { x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0] };
        float[] m = new float[9];
        for (int i = 0; i < 3; i++) { m[i * 3] = (float) x[i]; m[i * 3 + 1] = (float) y[i]; m[i * 3 + 2] = (float) z[i]; }
        return m;
    }

    @Test public void headingStaysTheSameWhileThePhoneIsRaised() {
        for (double heading : new double[] { 0.5, 119, 200, 359 })
            for (int tilt = 0; tilt <= 100; tilt += 10)
                assertEquals(heading, CompassHeading.of(held(heading, tilt), 0), 0.1);
    }

    @Test public void aTurnedScreenUsesItsOwnTop() {
        assertEquals(90, CompassHeading.of(held(0, 0), 1), 0.1);
        assertEquals(180, CompassHeading.of(held(0, 0), 2), 0.1);
        assertEquals(270, CompassHeading.of(held(0, 0), 3), 0.1);
    }
}
