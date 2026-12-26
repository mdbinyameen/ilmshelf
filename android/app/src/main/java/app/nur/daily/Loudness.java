package app.nur.daily;

/** Makes a quiet recitation louder for the speech service. Loud sound and near silence stay as they are. */
final class Loudness {
    private static final int TARGET = 14000, SILENCE = 120;
    private static final double MOST = 8;
    private double gain = 1;

    /** Changes 16-bit little-endian samples in place. */
    void raise(byte[] sound, int count) {
        int peak = 0;
        for (int i = 0; i + 1 < count; i += 2) peak = Math.max(peak, Math.abs(sample(sound, i)));
        double wanted = peak < SILENCE ? gain : Math.max(1, Math.min(MOST, (double) TARGET / peak));
        // Down at once so nothing is clipped, up slowly so breaths between words are not blown up.
        double from = Math.min(gain, wanted), to = wanted < gain ? wanted : gain + (wanted - gain) * 0.3;
        for (int i = 0; i + 1 < count; i += 2) {
            double now = from + (to - from) * i / count;
            int value = (int) Math.max(Short.MIN_VALUE, Math.min(Short.MAX_VALUE, sample(sound, i) * now));
            sound[i] = (byte) value;
            sound[i + 1] = (byte) (value >> 8);
        }
        gain = to;
    }

    private static int sample(byte[] sound, int i) { return (short) ((sound[i] & 0xff) | (sound[i + 1] << 8)); }
}
