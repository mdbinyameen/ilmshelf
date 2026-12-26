package app.nur.daily;

/** Where the phone points, however it is held. */
final class CompassHeading {
    private CompassHeading() {}

    /**
     * Degrees from magnetic north, from Android's rotation matrix and the screen's turn (0 to 3).
     * As the phone is raised, the direction its back faces takes over gradually, so the heading never jumps.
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
