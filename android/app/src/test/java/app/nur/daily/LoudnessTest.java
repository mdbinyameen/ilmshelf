package app.nur.daily;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertTrue;

import org.junit.Test;

public class LoudnessTest {
    private static byte[] tone(int height) {
        byte[] sound = new byte[6400];
        for (int i = 0; i < sound.length / 2; i++) {
            int value = (int) (height * Math.sin(i / 8.0));
            sound[i * 2] = (byte) value;
            sound[i * 2 + 1] = (byte) (value >> 8);
        }
        return sound;
    }

    private static int peak(byte[] sound) {
        int most = 0;
        for (int i = 0; i < sound.length; i += 2) most = Math.max(most, Math.abs((short) ((sound[i] & 0xff) | (sound[i + 1] << 8))));
        return most;
    }

    private static int after(Loudness loudness, int height, int times) {
        byte[] sound = tone(height);
        for (int i = 0; i < times; i++) loudness.raise(sound = tone(height), sound.length);
        return peak(sound);
    }

    @Test public void quietVoiceIsRaisedAndLoudVoiceIsKept() {
        assertTrue(after(new Loudness(), 1500, 20) > 10000);
        assertEquals(20000, after(new Loudness(), 20000, 5), 10);
    }

    @Test public void silenceIsNotTurnedIntoNoiseAndShoutsAreNotClipped() {
        assertTrue(after(new Loudness(), 50, 30) <= 50);
        Loudness loudness = new Loudness();
        after(loudness, 1500, 20);
        assertTrue(after(loudness, 25000, 1) <= 25000);
    }
}
