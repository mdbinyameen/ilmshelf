package app.nur.daily;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.util.*;
import java.util.concurrent.*;

@CapacitorPlugin(name="ScanReader")
public class ScanReader extends Plugin {
    private static final ExecutorService copies = Executors.newSingleThreadExecutor();
    private static final ExecutorService pages = Executors.newSingleThreadExecutor();

    private static final String IDS = "scan-[a-f0-9]{12}|ur[1-6]|my-[a-f0-9]{12}";
    private static final long LARGEST = 2_000_000_000L;
    private volatile boolean cancelled;

    private File volume(String id) throws IOException {
        if (id == null || !id.matches(IDS)) throw new IOException("Unknown volume");
        return new File(getContext().getNoBackupFilesDir(), id + ".pdf");
    }

    /** The reader picks a PDF. A private copy is kept, so it opens later without the original. */
    @PluginMethod public void add(PluginCall call) {
        try {
            startActivityForResult(call, new Intent(Intent.ACTION_OPEN_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE).setType("application/pdf"), "picked");
        } catch (ActivityNotFoundException e) {
            call.reject("This device has no file picker");
        }
    }

    @ActivityCallback private void picked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) { call.reject("Cancelled"); return; }
        cancelled = false;
        copies.execute(() -> {
            File copy = new File(getContext().getNoBackupFilesDir(), "adding.part");
            try {
                String name = "";
                long expected = 0;
                try (Cursor row = getContext().getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE }, null, null, null)) {
                    if (row != null && row.moveToFirst()) { name = row.getString(0); expected = row.getLong(1); }
                } catch (RuntimeException ignored) {}
                if (expected > LARGEST) throw new IOException("This PDF is larger than 2 GB");
                if (expected > copy.getParentFile().getUsableSpace()) throw new IOException("There is not enough free space for this PDF");
                copy(uri, copy, expected);
                int pages;
                try (ParcelFileDescriptor fd = ParcelFileDescriptor.open(copy, ParcelFileDescriptor.MODE_READ_ONLY);
                     PdfRenderer pdf = new PdfRenderer(fd)) {
                    pages = pdf.getPageCount();
                } catch (SecurityException locked) {
                    throw new IOException("This PDF needs a password. Add a copy without one");
                } catch (IOException | RuntimeException damaged) {
                    throw new IOException("This file could not be read as a PDF");
                }
                // A known printed volume goes to its own place. Its exact size tells which one it is.
                String id = "my-" + UUID.randomUUID().toString().replace("-", "").substring(0, 12);
                JSObject known = call.getObject("sizes", new JSObject());
                for (Iterator<String> ids = known.keys(); ids.hasNext();) {
                    String each = ids.next();
                    if (each.matches(IDS) && known.optLong(each) == copy.length()) id = each;
                }
                long size = copy.length();
                if (!copy.renameTo(volume(id))) throw new IOException("The PDF could not be saved");
                call.resolve(new JSObject().put("id", id).put("name", name == null ? "" : name).put("size", size).put("pages", pages));
            } catch (Exception e) {
                call.reject(e instanceof IOException && e.getMessage() != null ? e.getMessage() : "The PDF could not be saved");
            } finally {
                copy.delete();
            }
        });
    }

    private void copy(Uri uri, File copy, long expected) throws IOException {
        try (InputStream in = getContext().getContentResolver().openInputStream(uri); OutputStream out = new FileOutputStream(copy)) {
            if (in == null) throw new IOException("The file could not be opened");
            byte[] buffer = new byte[262144];
            long done = 0, told = 0;
            for (int n; (n = in.read(buffer)) >= 0;) {
                if (cancelled) throw new IOException("Cancelled");
                done += n;
                if (done > LARGEST) throw new IOException("This PDF is larger than 2 GB");
                out.write(buffer, 0, n);
                if (done - told > 1_000_000) {
                    told = done;
                    notifyListeners("adding", new JSObject().put("done", done).put("total", expected));
                }
            }
        }
    }

    @PluginMethod public void cancel(PluginCall call) { cancelled = true; call.resolve(); }

    @PluginMethod public void list(PluginCall call) {
        JSArray files = new JSArray();
        File[] saved = getContext().getNoBackupFilesDir().listFiles();
        if (saved != null) for (File file : saved) {
            String id = file.getName().replaceFirst("\\.pdf$", "");
            if (file.getName().endsWith(".pdf") && id.matches(IDS)) files.put(new JSObject().put("id", id).put("size", file.length()));
        }
        call.resolve(new JSObject().put("files", files));
    }

    @PluginMethod public void remove(PluginCall call) {
        try {
            File file = volume(call.getString("id"));
            if (file.exists() && !file.delete()) throw new IOException();
            call.resolve();
        } catch (IOException e) { call.reject("The PDF could not be deleted"); }
    }

    /** Part of a PDF, so that its words can be read without holding the whole file in memory. */
    @PluginMethod public void read(PluginCall call) {
        pages.execute(() -> {
            try (RandomAccessFile file = new RandomAccessFile(volume(call.getString("id")), "r")) {
                long start = call.getLong("start", 0L);
                int length = call.getInt("length", 0);
                if (start < 0 || length < 1 || length > 8_388_608 || start >= file.length()) throw new IOException();
                byte[] part = new byte[(int) Math.min(length, file.length() - start)];
                file.seek(start);
                file.readFully(part);
                call.resolve(new JSObject().put("data", Base64.encodeToString(part, Base64.NO_WRAP)));
            } catch (Exception e) { call.reject("The PDF could not be read"); }
        });
    }

    @PluginMethod public void page(PluginCall call) {
        pages.execute(() -> {
            try {
                File file = volume(call.getString("id"));
                JSObject result = new JSObject();
                if (file.length() == call.getInt("size", 0)) {
                    try (ParcelFileDescriptor fd = ParcelFileDescriptor.open(file, ParcelFileDescriptor.MODE_READ_ONLY);
                         PdfRenderer renderer = new PdfRenderer(fd);
                         PdfRenderer.Page page = renderer.openPage(call.getInt("page", 0) - 1)) {
                        double scale = 2400.0 / Math.max(page.getWidth(), page.getHeight());
                        Bitmap image = Bitmap.createBitmap((int)(page.getWidth()*scale), (int)(page.getHeight()*scale), Bitmap.Config.ARGB_8888);
                        try {
                            image.eraseColor(Color.WHITE);
                            page.render(image, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY);
                            ByteArrayOutputStream out = new ByteArrayOutputStream();
                            image.compress(Bitmap.CompressFormat.JPEG, 92, out);
                            result.put("jpeg", Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP));
                        } finally { image.recycle(); }
                    }
                }
                call.resolve(result);
            } catch (Exception e) { call.reject("Page unavailable"); }
        });
    }
}
