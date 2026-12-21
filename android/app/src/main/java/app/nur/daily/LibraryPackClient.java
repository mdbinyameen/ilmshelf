package app.nur.daily;

import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.IOException;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

final class LibraryPackClient extends BridgeWebViewClient {
    static final List<String> PACKS =
        Collections.unmodifiableList(java.util.Arrays.asList("quran_pages", "book_library", "hybrid_search"));
    private final AssetPackManager packs;
    private final Uri origin;

    LibraryPackClient(Bridge bridge) {
        super(bridge);
        this.packs = AssetPackManagerFactory.getInstance(bridge.getContext());
        this.origin = Uri.parse(bridge.getLocalUrl());
    }

    static String packForPath(String path) {
        if (path == null) return null;
        if (path.startsWith("/quran/en/") || path.startsWith("/quran/ur/")) return "quran_pages";
        if (path.startsWith("/books/") && !path.endsWith(".json")) return "book_library";
        if (path.startsWith("/hybrid/")) return "hybrid_search";
        return null;
    }

    static File assetFile(File root, String path) throws IOException {
        File safeRoot = root.getCanonicalFile();
        File file = new File(safeRoot, path.substring(1)).getCanonicalFile();
        // java.nio.file.Path is not available on all supported Android API levels.
        if (!file.getPath().startsWith(safeRoot.getPath() + File.separator) || !file.isFile()) return null;
        return file;
    }

    private static WebResourceResponse unavailable(int code, String reason) {
        return new WebResourceResponse("text/plain", "UTF-8", code, reason,
            Collections.singletonMap("Cache-Control", "no-store"), new ByteArrayInputStream(new byte[0]));
    }

    @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri uri = request.getUrl();
        String path = uri.getPath();
        String pack = packForPath(path);
        if (pack == null || !"GET".equals(request.getMethod())
            || !Objects.equals(origin.getScheme(), uri.getScheme())
            || !Objects.equals(origin.getEncodedAuthority(), uri.getEncodedAuthority())) {
            return super.shouldInterceptRequest(view, request);
        }
        // The packs are read-only and may move/disappear after app updates. Do not cache the location.
        AssetPackLocation location = packs.getPackLocation(pack);
        if (location == null || location.assetsPath() == null) return unavailable(503, "Library downloading");
        try {
            File file = assetFile(new File(location.assetsPath()), path);
            if (file == null) return unavailable(404, "Library file not found");
            String lower = file.getName().toLowerCase(Locale.ROOT);
            String mime = lower.endsWith(".webp") ? "image/webp"
                : lower.endsWith(".png") ? "image/png"
                : lower.endsWith(".jpg") || lower.endsWith(".jpeg") ? "image/jpeg"
                : lower.endsWith(".json") ? "application/json" : "application/octet-stream";
            return new WebResourceResponse(mime, null, 200, "OK",
                Collections.singletonMap("Content-Length", Long.toString(file.length())), new FileInputStream(file));
        } catch (IOException | RuntimeException ignored) {
            return unavailable(404, "Library file not found");
        }
    }
}
