package app.nur.daily;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.pdf.PdfRenderer;
import android.os.ParcelFileDescriptor;
import android.util.Base64;
import com.getcapacitor.*;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.net.*;
import java.util.concurrent.*;

@CapacitorPlugin(name="ScanReader")
public class ScanReader extends Plugin {
    private static final ExecutorService downloads = Executors.newSingleThreadExecutor();
    private static final ExecutorService pages = Executors.newSingleThreadExecutor();

    private File volume(PluginCall call) throws IOException {
        String id = call.getString("id", "");
        if (!id.matches("scan-[a-f0-9]{12}|ur[1-6]")) throw new IOException();
        return new File(getContext().getNoBackupFilesDir(), id + ".pdf");
    }

    @PluginMethod public void download(PluginCall call) {
        downloads.execute(() -> {
            File temp = null;
            try {
                File file = volume(call);
                URL url = new URL(call.getString("url"));
                if (!url.getProtocol().equals("https") || !url.getHost().equals("archive.org")
                        || !url.getPath().startsWith("/download/")) throw new IOException();
                int size = call.getInt("size", 0);
                if (file.length() != size) {
                    temp = new File(file + ".part");
                    URLConnection connection = url.openConnection();
                    connection.setConnectTimeout(30000);
                    connection.setReadTimeout(90000);
                    try (InputStream in = connection.getInputStream();
                         OutputStream out = new FileOutputStream(temp)) {
                        byte[] buffer = new byte[65536];
                        int total = 0;
                        for (int n; (n = in.read(buffer)) >= 0;) {
                            total += n;
                            if (total > size) throw new IOException();
                            out.write(buffer, 0, n);
                        }
                    }
                    if (temp.length() != size || !temp.renameTo(file)) throw new IOException();
                }
                call.resolve();
            } catch (Exception e) {
                call.reject("Download failed");
            } finally {
                if (temp != null) temp.delete();
            }
        });
    }

    @PluginMethod public void page(PluginCall call) {
        pages.execute(() -> {
            try {
                File file = volume(call);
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
