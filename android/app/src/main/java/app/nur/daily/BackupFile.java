package app.nur.daily;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.concurrent.*;

/** Keeps one backup file, picked by the reader, up to date in any place Android's file picker offers. */
@CapacitorPlugin(name="BackupFile")
public class BackupFile extends Plugin {
    private static final int ACCESS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final ExecutorService files = Executors.newSingleThreadExecutor();

    private ContentResolver resolver() { return getContext().getContentResolver(); }

    /** Only a file the reader picked for this, and that Android still lets us write. */
    private Uri picked(PluginCall call) throws IOException {
        String uri = call.getString("uri", "");
        for (android.content.UriPermission kept : resolver().getPersistedUriPermissions())
            if (kept.isWritePermission() && kept.getUri().toString().equals(uri)) return kept.getUri();
        throw new IOException("This file can no longer be opened");
    }

    @PluginMethod public void create(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", "ilmshelf-backup.json"))
            .addFlags(ACCESS | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "created");
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("This device has no file picker");
        }
    }

    @ActivityCallback private void created(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) { call.reject("Cancelled"); return; }
        try {
            resolver().takePersistableUriPermission(uri, ACCESS);
        } catch (SecurityException e) {
            call.reject("This place does not allow automatic saving");
            return;
        }
        String name = "ilmshelf-backup.json";
        try (Cursor row = resolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (row != null && row.moveToFirst() && row.getString(0) != null) name = row.getString(0);
        } catch (RuntimeException ignored) {}
        call.resolve(new JSObject().put("uri", uri.toString()).put("name", name));
    }

    @PluginMethod public void write(PluginCall call) {
        files.execute(() -> {
            try {
                Uri uri = picked(call);
                byte[] text = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
                if (text.length == 0) throw new IOException("Nothing to save");
                // "t" clears the older, possibly longer, copy.
                try (OutputStream out = resolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("Could not open the file");
                    out.write(text);
                }
                if (!Arrays.equals(text, read(uri, text.length))) throw new IOException("The file was not saved in full");
                call.resolve();
            } catch (IOException | RuntimeException e) {
                call.reject("Could not save the backup");
            }
        });
    }

    private byte[] read(Uri uri, int expected) throws IOException {
        try (InputStream in = resolver().openInputStream(uri)) {
            if (in == null) throw new IOException("Could not read the file");
            ByteArrayOutputStream text = new ByteArrayOutputStream(expected);
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) >= 0 && text.size() <= expected;) text.write(buffer, 0, n);
            return text.toByteArray();
        }
    }

    /** Gives the access back. The file stays where it is. */
    @PluginMethod public void forget(PluginCall call) {
        try {
            resolver().releasePersistableUriPermission(picked(call), ACCESS);
        } catch (IOException | SecurityException ignored) {}
        call.resolve();
    }
}
