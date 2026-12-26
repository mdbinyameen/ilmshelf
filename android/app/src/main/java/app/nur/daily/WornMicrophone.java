package app.nur.daily;

import android.annotation.SuppressLint;
import android.content.Intent;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.Build;
import android.os.ParcelFileDescriptor;
import android.speech.RecognizerIntent;

import androidx.annotation.RequiresApi;

import java.io.IOException;

/**
 * Hands the speech service sound from the microphone of connected glasses or earbuds.
 * Without this the service always uses the phone. Sound goes only into the pipe and is never stored.
 */
final class WornMicrophone {
    private static final int RATE = 16000;
    private final AudioManager audio;
    private final AudioDeviceInfo device;
    private volatile Thread recording;
    private ParcelFileDescriptor reader;

    private WornMicrophone(AudioManager audio, AudioDeviceInfo device) {
        this.audio = audio;
        this.device = device;
    }

    /** The connected microphone, or null when there is none. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    static WornMicrophone find(AudioManager audio) {
        for (AudioDeviceInfo device : audio.getDevices(AudioManager.GET_DEVICES_INPUTS)) {
            int type = device.getType();
            if (type == AudioDeviceInfo.TYPE_USB_HEADSET || type == AudioDeviceInfo.TYPE_USB_DEVICE || type == AudioDeviceInfo.TYPE_WIRED_HEADSET)
                return new WornMicrophone(audio, device);
        }
        for (AudioDeviceInfo device : audio.getAvailableCommunicationDevices()) {
            int type = device.getType();
            // Bluetooth opens its microphone only for a call-like connection.
            if ((type == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || type == AudioDeviceInfo.TYPE_BLE_HEADSET) && audio.setCommunicationDevice(device))
                return new WornMicrophone(audio, device);
        }
        return null;
    }

    /** Whether the connection is call-like, so speech must use it too. */
    boolean likeCall() {
        return device.getType() == AudioDeviceInfo.TYPE_BLUETOOTH_SCO || device.getType() == AudioDeviceInfo.TYPE_BLE_HEADSET;
    }

    /** Starts recording for one phrase. The caller already holds the microphone permission. */
    @RequiresApi(Build.VERSION_CODES.TIRAMISU)
    @SuppressLint("MissingPermission")
    void feed(Intent request) throws IOException {
        pause();
        int size = Math.max(RATE / 5 * 2, AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT));
        AudioRecord record = new AudioRecord.Builder().setAudioSource(MediaRecorder.AudioSource.VOICE_RECOGNITION)
            .setAudioFormat(new AudioFormat.Builder().setSampleRate(RATE).setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_IN_MONO).build())
            .setBufferSizeInBytes(size * 2).build();
        for (AudioDeviceInfo input : audio.getDevices(AudioManager.GET_DEVICES_INPUTS))
            if (input.getType() == device.getType()) record.setPreferredDevice(input);
        ParcelFileDescriptor[] pipe = ParcelFileDescriptor.createPipe();
        reader = pipe[0];
        Thread thread = new Thread(() -> {
            byte[] sound = new byte[size];
            Loudness loudness = new Loudness();
            try (var out = new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1])) {
                record.startRecording();
                while (recording == Thread.currentThread()) {
                    int count = record.read(sound, 0, sound.length);
                    if (count < 0) break;
                    loudness.raise(sound, count);
                    out.write(sound, 0, count);
                }
            } catch (IOException | IllegalStateException ended) {
                // The speech service closed its end, or another app took the microphone.
            } finally {
                record.release();
            }
        }, "worn-microphone");
        recording = thread;
        thread.start();
        request.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, reader)
            .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
            .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT)
            .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, RATE);
    }

    void pause() {
        recording = null;
        if (reader == null) return;
        try { reader.close(); } catch (IOException ignored) {}
        reader = null;
    }

    void close() {
        pause();
        if (likeCall() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) audio.clearCommunicationDevice();
    }
}
