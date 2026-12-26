package app.nur.watch;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.pm.PackageManager;
import android.os.Build;
import com.google.android.gms.wearable.Asset;
import com.google.android.gms.wearable.PutDataMapRequest;
import com.google.android.gms.wearable.Wearable;
import java.io.File;
import java.io.IOException;
import java.io.PrintWriter;
import java.io.StringWriter;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/** Notes about problems. They go to the wearer's own phone, where the wearer decides whether to share them. */
final class Diagnostics {
    private static final int MAX_NOTES = 120, MAX_CRASH = 8000;
    private static final ExecutorService files = Executors.newSingleThreadExecutor();

    static void install(Context app) {
        Thread.UncaughtExceptionHandler system = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            StringWriter text = new StringWriter();
            error.printStackTrace(new PrintWriter(text));
            try {
                write(app, "crash.txt", Instant.now() + "\n" + text.toString().substring(0, Math.min(text.getBuffer().length(), MAX_CRASH)));
            } catch (IOException ignored) { }
            // Google Play still gets its own crash report.
            if (system != null) system.uncaughtException(thread, error);
        });
        if (new File(app.getFilesDir(), "crash.txt").exists()) files.execute(() -> send(app));
    }

    static void note(Context context, String event) {
        Context app = context.getApplicationContext();
        files.execute(() -> {
            try {
                File log = new File(app.getFilesDir(), "notes.txt");
                List<String> lines = log.exists() ? new ArrayList<>(Files.readAllLines(log.toPath())) : new ArrayList<>();
                lines.add(Instant.now() + " " + event);
                write(app, "notes.txt", String.join("\n", lines.subList(Math.max(0, lines.size() - MAX_NOTES), lines.size())));
            } catch (IOException failure) {
                android.util.Log.w("IlmShelf", "Could not save a note", failure);
            }
            send(app);
        });
    }

    private static void write(Context app, String name, String text) throws IOException {
        Files.write(new File(app.getFilesDir(), name).toPath(), text.getBytes(StandardCharsets.UTF_8));
    }

    private static String read(Context app, String name) {
        try {
            return new String(Files.readAllBytes(new File(app.getFilesDir(), name).toPath()), StandardCharsets.UTF_8);
        } catch (IOException missing) {
            return "none";
        }
    }

    private static void send(Context app) {
        StringBuilder text = new StringBuilder();
        try {
            text.append("IlmShelf ").append(app.getPackageManager().getPackageInfo(app.getPackageName(), 0).versionName);
        } catch (PackageManager.NameNotFoundException impossible) {
            text.append("IlmShelf");
        }
        text.append(" on ").append(Build.MANUFACTURER).append(' ').append(Build.MODEL)
                .append(", Android ").append(Build.VERSION.SDK_INT)
                .append("\n\nNotes\n").append(read(app, "notes.txt"))
                .append("\n\nLast crash\n").append(read(app, "crash.txt")).append("\n\nRecent stops\n");
        for (ApplicationExitInfo stop : app.getSystemService(ActivityManager.class)
                .getHistoricalProcessExitReasons(null, 0, 8)) {
            text.append(Instant.ofEpochMilli(stop.getTimestamp())).append(" reason ").append(stop.getReason())
                    .append(' ').append(stop.getDescription()).append('\n');
        }
        PutDataMapRequest request = PutDataMapRequest.create("/nibras/diagnostics");
        request.getDataMap().putString("text", text.toString());
        File prayer = new File(app.getFilesDir(), MotionTrace.LAST_PRAYER);
        if (prayer.exists()) {
            try {
                request.getDataMap().putAsset("prayer", Asset.createFromBytes(Files.readAllBytes(prayer.toPath())));
            } catch (IOException failure) {
                android.util.Log.w("IlmShelf", "Could not attach the last prayer", failure);
            }
        }
        Wearable.getDataClient(app).putDataItem(request.asPutDataRequest())
                .addOnFailureListener(error -> android.util.Log.w("IlmShelf", "Notes remain on the watch", error));
    }
}
