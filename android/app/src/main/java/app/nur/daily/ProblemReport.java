package app.nur.daily;

import android.app.ActivityManager;
import android.app.ApplicationExitInfo;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.gms.wearable.*;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Date;
import java.util.zip.*;

/** Gathers what is needed to look into a problem. Nothing leaves the phone until the reader shares the file. */
@CapacitorPlugin(name="ProblemReport")
public class ProblemReport extends Plugin {
    private static final int MAX_CRASH = 8000;
    private static boolean watching;
    private Asset prayer;

    private static File crash(Context context) { return new File(context.getFilesDir(), "crash.txt"); }

    static void watchForCrashes(Context app) {
        if (watching) return;
        watching = true;
        Thread.UncaughtExceptionHandler system = Thread.getDefaultUncaughtExceptionHandler();
        Thread.setDefaultUncaughtExceptionHandler((thread, error) -> {
            StringWriter text = new StringWriter();
            error.printStackTrace(new PrintWriter(text));
            try (OutputStream out = new FileOutputStream(crash(app))) {
                String trace = new Date() + "\n" + text;
                out.write(trace.substring(0, Math.min(trace.length(), MAX_CRASH)).getBytes(StandardCharsets.UTF_8));
            } catch (IOException ignored) {}
            // Google Play still gets its own crash report.
            if (system != null) system.uncaughtException(thread, error);
        });
    }

    private static byte[] all(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buffer = new byte[65536];
        for (int n; (n = in.read(buffer)) >= 0;) out.write(buffer, 0, n);
        return out.toByteArray();
    }

    private String lastCrash() {
        try (InputStream in = new FileInputStream(crash(getContext()))) {
            return new String(all(in), StandardCharsets.UTF_8);
        } catch (IOException none) { return ""; }
    }

    private String recentStops() {
        if (Build.VERSION.SDK_INT < 30) return "";
        StringBuilder text = new StringBuilder();
        for (ApplicationExitInfo stop : getContext().getSystemService(ActivityManager.class).getHistoricalProcessExitReasons(null, 0, 8))
            text.append(new Date(stop.getTimestamp())).append(" reason ").append(stop.getReason())
                .append(' ').append(stop.getDescription()).append('\n');
        return text.toString();
    }

    /** Text about this phone and, when one is paired, the notes its watch has sent. */
    @PluginMethod public void read(PluginCall call) {
        JSObject answer = new JSObject()
            .put("device", "IlmShelf " + BuildConfig.VERSION_NAME + " on " + Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.SDK_INT)
            .put("crash", lastCrash()).put("newCrash", crash(getContext()).lastModified() > 0).put("stops", recentStops()).put("voice", QuranVoice.notes()).put("watch", "").put("prayer", false);
        prayer = null;
        Wearable.getDataClient(getContext()).getDataItems().addOnSuccessListener(items -> {
            try {
                for (DataItem item : items) {
                    if (!"/nibras/diagnostics".equals(item.getUri().getPath())) continue;
                    DataMap data = DataMapItem.fromDataItem(item).getDataMap();
                    answer.put("watch", data.getString("text", ""));
                    prayer = data.getAsset("prayer");
                    answer.put("prayer", prayer != null);
                }
            } finally { items.release(); }
            call.resolve(answer);
        }).addOnFailureListener(noWatch -> call.resolve(answer));
    }

    /** Writes the report, with the movements of the last prayer if the reader agreed, ready to share. */
    @PluginMethod public void save(PluginCall call) {
        String text = call.getString("text", "");
        Asset movements = call.getBoolean("prayer", false) ? prayer : null;
        if (movements == null) { write(call, text, null); return; }
        Wearable.getDataClient(getContext()).getFdForAsset(movements)
            .addOnSuccessListener(file -> write(call, text, file.getInputStream()))
            .addOnFailureListener(error -> call.reject("The watch is not connected", error));
    }

    private void write(PluginCall call, String text, InputStream movements) {
        new Thread(() -> {
            File folder = new File(getContext().getCacheDir(), "problem-reports");
            File file = new File(folder, "ilmshelf-report.zip");
            folder.mkdirs();
            try (InputStream in = movements; ZipOutputStream zip = new ZipOutputStream(new FileOutputStream(file))) {
                zip.putNextEntry(new ZipEntry("report.txt"));
                zip.write(text.getBytes(StandardCharsets.UTF_8));
                if (in != null) {
                    zip.putNextEntry(new ZipEntry("last-prayer.csv.gz"));
                    zip.write(all(in));
                }
                zip.closeEntry();
            } catch (IOException e) {
                call.reject("Could not save the report", e);
                return;
            }
            call.resolve();
        }).start();
    }

    /** Opens the phone's own list of apps. An email app also gets the address and subject. */
    @PluginMethod public void share(PluginCall call) {
        File file = new File(getContext().getCacheDir(), "problem-reports/ilmshelf-report.zip");
        Uri uri = androidx.core.content.FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
        Intent send = new Intent(Intent.ACTION_SEND).setType("application/zip")
            .putExtra(Intent.EXTRA_EMAIL, new String[] { call.getString("email", "") })
            .putExtra(Intent.EXTRA_SUBJECT, "IlmShelf problem report")
            .putExtra(Intent.EXTRA_STREAM, uri).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(android.content.ClipData.newRawUri("", uri));
        getActivity().startActivity(Intent.createChooser(send, "Send the report"));
        call.resolve();
    }

    /** Stops the notice. The details stay for a report until the next crash replaces them. */
    @PluginMethod public void crashSeen(PluginCall call) {
        crash(getContext()).setLastModified(0);
        call.resolve();
    }
}
