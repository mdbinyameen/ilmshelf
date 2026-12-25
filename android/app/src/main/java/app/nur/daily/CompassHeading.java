package app.nur.daily;

/** Where the phone points, however it is held. */
final class CompassHeading {
    private CompassHeading() {}

    /**
     * Degrees from magnetic north. `m` is Android's rotation matrix and `rotation` is the screen's turn from 0 to 3.
     * Flat, the top of the screen points the way. As the phone is raised the top points at the sky, so the
     * direction the back faces takes over gradually and the heading never jumps or disappears.
     */
    static double of(float[] m, int rotation) {
        int column = rotation % 2 == 0 ? 1 : 0;
        int sign = rotation >= 2 ? -1 : 1;
        double east = sign * m[column], north = sign * m[column + 3], up = m[column + 6];
        double raised = up * up;
        double heading = Math.toDegrees(Math.atan2(east - raised * m[2], north - raised * m[5]));
        return (heading + 360) % 360;
    }
}
