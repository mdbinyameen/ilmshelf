package app.nur.daily;

import android.Manifest;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.ResolveInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Listens for Arabic recitation and speaks translations. Recording happens only
 * between listen() and stopListening() while the app is in the foreground.
 * Speech uses the media stream, so Android sends it to connected earbuds.
 */
@CapacitorPlugin(name = "QuranVoice", permissions = @Permission(
    alias = "microphone", strings = { Manifest.permission.RECORD_AUDIO }))
public class QuranVoice extends Plugin {
    private static final int MAX_FAILURES = 4;
    private final Handler main = new Handler(Looper.getMainLooper());
    private SpeechRecognizer recognizer;
    private boolean wanted;
    private int failures;
    private List<SpeechChoices.Choice> choices = new ArrayList<>();
    /** The way of asking for Arabic that is in use. One that works is kept until the app closes. */
    private int choice;
    /** Kept while the phone asks the reader to download Arabic. */
    private SpeechRecognizer downloader;
    /** The microphone waits while the translation plays. */
    private boolean muted;
    /** The microphone of glasses or earbuds, or null for the phone's own. */
    private WornMicrophone worn;
    private String partial = "";
    /** The verses that should come next, which the speech service then hears more easily. */
    private ArrayList<String> expected = new ArrayList<>();
    private int unheard;
    /** Arabic words have arrived, so this way of listening works. */
    private boolean works;
    private boolean soundCame;
    /** What the speech service answered, without any of the words, for a problem report. */
    private static final StringBuilder notes = new StringBuilder();

    static synchronized String notes() { return notes.toString(); }

    private void note(String text) {
        synchronized (QuranVoice.class) {
            if (notes.length() > 3000) notes.delete(0, notes.indexOf("\n", 1000) + 1);
            SpeechChoices.Choice now = choices.get(choice);
            notes.append(now.service == null ? "default" : now.service[0]).append(' ').append(now.language)
                .append(now.offline ? " offline" : "").append(worn == null ? "" : " worn microphone").append(": ").append(text).append('\n');
        }
    }

    /** Nothing was understood. Keeps a way that has worked, and otherwise tries the next microphone or service. */
    private void nothingHeard(boolean sound) {
        unheard++;
        if (!works && worn != null && unheard >= 2) {
            closeWorn();
            unheard = 0;
            state(true, "Your earbuds’ microphone gives no clear sound. Listening with the phone’s microphone now. Keep it near the recitation.");
        } else if (!works && sound && unheard >= 2) {
            unheard = 0;
            if (tryNext()) return;
            choice = 0;
            if (recognizer != null) recognizer.destroy();
            recognizer = null;
            state(true, "The phone hears sound but no Arabic words. Recite a little louder and closer, or add Arabic in your phone’s voice typing settings.");
        } else if (unheard == 3) state(true, "The recitation is hard to hear. Move the microphone closer to it.");
        restart(250);
    }
    private final Runnable starter = this::startRecognizer;
    private TextToSpeech speech;
    private boolean speechReady;
    private PluginCall speaking;
    private String utterance;

    /** Earbuds were taken out or disconnected: never carry on through the speaker. */
    private final BroadcastReceiver unplugged = new BroadcastReceiver() {
        @Override public void onReceive(Context context, Intent intent) {
            if (speech != null) speech.stop();
            finishSpeaking(null);
        }
    };

    @Override public void load() {
        getContext().registerReceiver(unplugged, new IntentFilter(AudioManager.ACTION_AUDIO_BECOMING_NOISY));
    }

    @PluginMethod
    public void support(PluginCall call) {
        JSObject result = new JSObject();
        result.put("listen", SpeechRecognizer.isRecognitionAvailable(getContext()));
        result.put("speak", true);
        call.resolve(result);
    }

    @PluginMethod
    public void listen(PluginCall call) {
        if (getPermissionState("microphone") != PermissionState.GRANTED) {
            requestPermissionForAlias("microphone", call, "microphoneResult");
            return;
        }
        begin(call);
    }

    @PermissionCallback
    private void microphoneResult(PluginCall call) {
        if (getPermissionState("microphone") == PermissionState.GRANTED) begin(call);
        else call.reject("Allow the microphone to listen to recitation.");
    }

    private void begin(PluginCall call) {
        main.post(() -> {
            if (!SpeechRecognizer.isRecognitionAvailable(getContext())) {
                call.reject("This phone has no speech recognition service.");
                return;
            }
            wanted = true;
            failures = unheard = 0;
            works = false;
            expected = new ArrayList<>();
            if (choices.isEmpty()) choices = SpeechChoices.of(services());
            closeWorn();
            if ("worn".equals(call.getString("mic")) && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
                worn = WornMicrophone.find((AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE));
            startRecognizer();
            call.resolve(new JSObject().put("mic", worn == null ? "phone" : "worn"));
        });
    }

    private List<String[]> services() {
        List<String[]> found = new ArrayList<>();
        for (ResolveInfo info : getContext().getPackageManager().queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0))
            if (info.serviceInfo != null && info.serviceInfo.exported) found.add(new String[] { info.serviceInfo.packageName, info.serviceInfo.name });
        return found;
    }

    /** Asks for Arabic in the next way. False when every way was tried. */
    private boolean tryNext() {
        if (choice + 1 >= choices.size()) return false;
        choice++;
        failures = 0;
        if (recognizer != null) recognizer.destroy();
        recognizer = null;
        restart(100);
        return true;
    }

    private void arabicMissing() {
        choice = 0;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && SpeechRecognizer.isOnDeviceRecognitionAvailable(getContext())) {
            try {
                if (downloader == null) downloader = SpeechRecognizer.createOnDeviceSpeechRecognizer(getContext());
                downloader.triggerModelDownload(new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-SA"));
                endListening("Your phone has no Arabic speech yet. If it offers to download Arabic, accept, wait a few minutes and try again. If it does not, install or update the Google app and connect to the internet.");
                return;
            } catch (RuntimeException unavailable) {
                android.util.Log.w("IlmShelf", "Arabic speech could not be requested", unavailable);
            }
        }
        endListening("Your phone has no Arabic speech yet. Install or update the Google app, connect to the internet and try again.");
    }

    private void startRecognizer() {
        if (!wanted || muted) return;
        partial = "";
        soundCame = false;
        SpeechChoices.Choice now = choices.get(choice);
        if (recognizer == null) {
            recognizer = now.service == null ? SpeechRecognizer.createSpeechRecognizer(getContext())
                : SpeechRecognizer.createSpeechRecognizer(getContext(), new ComponentName(now.service[0], now.service[1]));
            recognizer.setRecognitionListener(new Listener());
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, now.language)
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, now.offline)
            .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5)
            // Reciters pause for breath and stretch letters, so a short silence is not the end.
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2500L)
            .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 2000L)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        if (!expected.isEmpty() && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU)
            intent.putStringArrayListExtra(RecognizerIntent.EXTRA_BIASING_STRINGS, expected);
        if (worn != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            try {
                worn.feed(intent);
            } catch (java.io.IOException | RuntimeException unavailable) {
                closeWorn();
                state(true, "The microphone on your glasses or earbuds could not be used. Using the phone’s.");
            }
        }
        recognizer.startListening(intent);
    }

    private SpeechChoices.Choice now() { return choices.get(choice); }

    private void closeWorn() {
        if (worn != null) worn.close();
        worn = null;
    }

    private void restart(long delay) {
        if (worn != null) worn.pause();
        main.removeCallbacks(starter);
        main.postDelayed(starter, delay);
    }

    private void state(boolean active, String message) {
        JSObject data = new JSObject();
        data.put("active", active);
        if (message != null) data.put("message", message);
        notifyListeners("listening", data);
    }

    private void endListening(String message) {
        boolean was = wanted;
        wanted = false;
        closeWorn();
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
        if (was && message != null) state(false, message);
    }

    @PluginMethod
    public void expect(PluginCall call) {
        ArrayList<String> words = new ArrayList<>();
        JSArray given = call.getArray("words", new JSArray());
        for (int i = 0; i < given.length(); i++) words.add(given.optString(i));
        main.post(() -> {
            expected = words; // used from the next phrase on
            call.resolve();
        });
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        main.post(() -> {
            endListening(null);
            call.resolve();
        });
    }

    /** Sends the words so far, and once more when the phrase has ended. */
    private boolean heard(Bundle results, boolean finished) {
        ArrayList<String> texts = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (!wanted || texts == null || texts.isEmpty() || texts.get(0).isEmpty()) return false;
        // Some services answer in another language when they have no Arabic.
        if (texts.stream().noneMatch(text -> text.codePoints().anyMatch(letter -> letter >= 0x621 && letter <= 0x64A))) return false;
        if (!works) note("Arabic heard");
        works = true;
        unheard = 0;
        String all = texts.toString();
        if (!finished && all.equals(partial)) return true;
        partial = all;
        JSObject data = new JSObject();
        data.put("texts", new JSArray(texts));
        data.put("finished", finished);
        notifyListeners("heard", data);
        return true;
    }

    private class Listener implements RecognitionListener {
        @Override public void onResults(Bundle results) {
            failures = 0;
            if (!wanted) return;
            if (heard(results, true)) restart(250);
            else {
                note("no Arabic in the answer");
                nothingHeard(true);
            }
        }

        @Override public void onError(int error) {
            if (!wanted) return;
            note("error " + error + (soundCame ? " after sound" : ", no sound"));
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    nothingHeard(soundCame);
                    return;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    endListening("Allow the microphone to listen to recitation.");
                    return;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    // A service that works offline may still be left.
                    if (tryNext()) return;
                    endListening("Speech recognition needs internet, or Arabic downloaded in your phone’s speech settings.");
                    return;
                case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
                case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                    if (!tryNext()) arabicMissing();
                    return;
                default:
                    // A service other than the default may refuse this app, so one failure is enough there.
                    if (++failures >= (now().service == null ? MAX_FAILURES : 1)) {
                        if (tryNext()) return;
                        choice = 0;
                        endListening("Listening stopped. The speech service is not responding.");
                        return;
                    }
                    recognizer.destroy();
                    recognizer = null;
                    restart(600L * failures);
            }
        }

        @Override public void onReadyForSpeech(Bundle params) {}
        @Override public void onBeginningOfSpeech() { soundCame = true; }
        @Override public void onRmsChanged(float rms) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onPartialResults(Bundle results) { heard(results, false); }
        @Override public void onEvent(int type, Bundle params) {}
    }

    @PluginMethod
    public void speak(PluginCall call) {
        String text = call.getString("text", "");
        String language = call.getString("language", "");
        if (text.trim().isEmpty() || !(language.equals("en") || language.equals("ur"))) {
            call.reject("No translation to play.");
            return;
        }
        float rate = Math.max(0.5f, Math.min(2f, call.getFloat("rate", 1f)));
        main.post(() -> {
            finishSpeaking(null);
            speaking = call;
            // Many speech services silence other sound, or take over the earbuds, while they listen.
            // So listening waits, also with earbuds. The app then finds the place again a few ayahs further on.
            boolean waits = wanted;
            muted = true;
            main.removeCallbacks(starter);
            if (worn != null) worn.pause();
            if (recognizer != null) recognizer.cancel();
            if (speech != null && speechReady) {
                // The earbuds need a moment to change from microphone to music sound.
                main.postDelayed(() -> { if (speaking == call) play(text, language, rate); }, waits ? 400 : 0);
                return;
            }
            if (speech != null) speech.shutdown();
            speech = new TextToSpeech(getContext(), status -> main.post(() -> {
                speechReady = status == TextToSpeech.SUCCESS;
                if (speaking != call) return;
                if (speechReady) play(text, language, rate);
                else finishSpeaking("Text-to-speech is not available on this phone.");
            }));
        });
    }

    private void play(String text, String language, float rate) {
        int available = speech.setLanguage(language.equals("ur") ? new Locale("ur", "PK") : Locale.UK);
        if (available < TextToSpeech.LANG_AVAILABLE) {
            finishSpeaking("Install the " + (language.equals("ur") ? "Urdu" : "English")
                + " voice in your phone’s text-to-speech settings.");
            return;
        }
        speech.setSpeechRate(rate);
        speech.setAudioAttributes(new AudioAttributes.Builder().setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .setUsage(worn != null && worn.likeCall() ? AudioAttributes.USAGE_VOICE_COMMUNICATION : AudioAttributes.USAGE_MEDIA).build());
        String id = Long.toString(System.nanoTime());
        utterance = id;
        speech.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String current) {}
            @Override public void onDone(String current) {
                main.post(() -> { if (current.equals(utterance)) finishSpeaking(null); });
            }
            @Override public void onError(String current) {
                main.post(() -> { if (current.equals(utterance)) finishSpeaking("The translation could not be played."); });
            }
        });
        int limit = TextToSpeech.getMaxSpeechInputLength() - 1;
        int mode = TextToSpeech.QUEUE_FLUSH;
        for (int start = 0; start < text.length();) {
            int end = Math.min(text.length(), start + limit);
            if (end < text.length() && text.lastIndexOf(' ', end) > start) end = text.lastIndexOf(' ', end);
            boolean last = end == text.length();
            if (speech.speak(text.substring(start, end), mode, null, last ? id : id + "-" + start) != TextToSpeech.SUCCESS) {
                finishSpeaking("The translation could not be played.");
                return;
            }
            mode = TextToSpeech.QUEUE_ADD;
            start = end;
        }
    }

    /** Settles the current call once, then resumes listening if it was on. */
    private void finishSpeaking(String error) {
        PluginCall call = speaking;
        speaking = null;
        utterance = null;
        if (call == null) return;
        if (!choices.isEmpty()) {
            AudioManager audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            note((error == null ? "translation ended" : "translation failed: " + error)
                + (LensDevices.earbuds(audio).isEmpty() ? ", no earbuds" : ", earbuds connected")
                + ", volume " + audio.getStreamVolume(AudioManager.STREAM_MUSIC));
        }
        if (error == null) call.resolve();
        else call.reject(error);
        if (muted) {
            muted = false;
            restart(400);
        }
    }

    @PluginMethod
    public void silence(PluginCall call) {
        main.post(() -> {
            if (speech != null) speech.stop();
            finishSpeaking(null);
            call.resolve();
        });
    }

    @Override
    protected void handleOnPause() {
        super.handleOnPause();
        // The permission dialog also pauses the app, before listening begins.
        endListening("Listening stopped because the app was left.");
        if (speech != null) speech.stop();
        finishSpeaking(null);
    }

    @Override
    protected void handleOnDestroy() {
        getContext().unregisterReceiver(unplugged);
        endListening(null);
        main.removeCallbacksAndMessages(null);
        if (downloader != null) downloader.destroy();
        if (speech != null) speech.shutdown();
        speech = null;
        super.handleOnDestroy();
    }
}
