package app.nur.daily;

import android.Manifest;
import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.util.ArrayList;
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
    private TextToSpeech speech;
    private boolean speechReady;
    private PluginCall speaking;
    private String utterance;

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
            failures = 0;
            startRecognizer();
            call.resolve();
        });
    }

    private void startRecognizer() {
        if (!wanted || speaking != null) return;
        if (recognizer == null) {
            recognizer = SpeechRecognizer.createSpeechRecognizer(getContext());
            recognizer.setRecognitionListener(new Listener());
        }
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ar-SA")
            .putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true)
            .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1)
            .putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, getContext().getPackageName());
        recognizer.startListening(intent);
    }

    private void restart(long delay) {
        main.postDelayed(this::startRecognizer, delay);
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
        if (recognizer != null) {
            recognizer.destroy();
            recognizer = null;
        }
        if (was && message != null) state(false, message);
    }

    @PluginMethod
    public void stopListening(PluginCall call) {
        main.post(() -> {
            endListening(null);
            call.resolve();
        });
    }

    private class Listener implements RecognitionListener {
        @Override public void onResults(Bundle results) {
            failures = 0;
            ArrayList<String> texts = results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
            if (wanted && texts != null && !texts.isEmpty()) {
                JSObject data = new JSObject();
                data.put("text", texts.get(0));
                notifyListeners("heard", data);
            }
            restart(250);
        }

        @Override public void onError(int error) {
            if (!wanted) return;
            switch (error) {
                case SpeechRecognizer.ERROR_NO_MATCH:
                case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
                    restart(250);
                    return;
                case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                    endListening("Allow the microphone to listen to recitation.");
                    return;
                case SpeechRecognizer.ERROR_NETWORK:
                case SpeechRecognizer.ERROR_NETWORK_TIMEOUT:
                    endListening("Speech recognition needs internet, or Arabic downloaded in your phone’s speech settings.");
                    return;
                case SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED:
                case SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE:
                    endListening("Arabic speech recognition is not installed on this phone.");
                    return;
                default:
                    if (++failures >= MAX_FAILURES) {
                        endListening("Listening stopped. The speech service is not responding.");
                        return;
                    }
                    recognizer.destroy();
                    recognizer = null;
                    restart(600L * failures);
            }
        }

        @Override public void onReadyForSpeech(Bundle params) {}
        @Override public void onBeginningOfSpeech() {}
        @Override public void onRmsChanged(float rms) {}
        @Override public void onBufferReceived(byte[] buffer) {}
        @Override public void onEndOfSpeech() {}
        @Override public void onPartialResults(Bundle partial) {}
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
        main.post(() -> {
            finishSpeaking(null);
            speaking = call;
            // Do not let the microphone hear the translation.
            if (recognizer != null) recognizer.cancel();
            if (speech != null && speechReady) {
                play(text, language);
                return;
            }
            if (speech != null) speech.shutdown();
            speech = new TextToSpeech(getContext(), status -> main.post(() -> {
                speechReady = status == TextToSpeech.SUCCESS;
                if (speaking != call) return;
                if (speechReady) play(text, language);
                else finishSpeaking("Text-to-speech is not available on this phone.");
            }));
        });
    }

    private void play(String text, String language) {
        int available = speech.setLanguage(language.equals("ur") ? new Locale("ur", "PK") : Locale.UK);
        if (available < TextToSpeech.LANG_AVAILABLE) {
            finishSpeaking("Install the " + (language.equals("ur") ? "Urdu" : "English")
                + " voice in your phone’s text-to-speech settings.");
            return;
        }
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
        if (error == null) call.resolve();
        else call.reject(error);
        restart(400);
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
        endListening(null);
        main.removeCallbacksAndMessages(null);
        if (speech != null) speech.shutdown();
        speech = null;
        super.handleOnDestroy();
    }
}
