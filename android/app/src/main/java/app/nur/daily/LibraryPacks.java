package app.nur.daily;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import com.google.android.play.core.assetpacks.AssetPackState;
import com.google.android.play.core.assetpacks.AssetPackStates;
import com.google.android.play.core.assetpacks.model.AssetPackStatus;
import java.util.ArrayList;
import java.util.List;
import java.io.InputStream;
import java.util.Scanner;
import org.json.JSONObject;


@CapacitorPlugin(name = "LibraryPacks")
public class LibraryPacks extends Plugin {
    private AssetPackManager manager() {
        return AssetPackManagerFactory.getInstance(getContext());
    }

    private static boolean available(AssetPackManager manager, String pack) {
        AssetPackLocation location = manager.getPackLocation(pack);
        return location != null && location.assetsPath() != null;
    }

    private JSONObject sizes() {
        try (InputStream asset = getContext().getAssets().open("play-library-sizes.json");
             Scanner scanner = new Scanner(asset, "UTF-8")) {
            return new JSONObject(scanner.useDelimiter("\\A").next());
        } catch (Exception ignored) {
            return new JSONObject();
        }
    }

    private JSObject state(AssetPackManager manager, AssetPackStates report) {
        int ready = 0;
        boolean active = false;
        boolean confirm = false;
        long total = 0;
        boolean estimate = false;
        JSONObject packagedSizes = sizes();
        for (String pack : LibraryPackClient.PACKS) {
            if (available(manager, pack)) {
                ready++;
                continue;
            }
            AssetPackState info = report == null ? null : report.packStates().get(pack);
            if (info == null || info.totalBytesToDownload() <= 0) {
                total += packagedSizes.optLong(pack);
                estimate = true;
            } else {
                total += info.totalBytesToDownload();
            }
            if (info == null) continue;
            int status = info.status();
            active = active || status == AssetPackStatus.PENDING || status == AssetPackStatus.DOWNLOADING
                || status == AssetPackStatus.TRANSFERRING;
            confirm = confirm || status == AssetPackStatus.WAITING_FOR_WIFI
                || status == AssetPackStatus.REQUIRES_USER_CONFIRMATION;
        }
        return new JSObject().put("ready", ready).put("count", LibraryPackClient.PACKS.size())
            .put("active", active).put("confirm", confirm).put("total", total).put("estimate", estimate);
    }

    @PluginMethod public void status(PluginCall call) {
        AssetPackManager manager = manager();
        manager.getPackStates(LibraryPackClient.PACKS)
            .addOnSuccessListener(result -> call.resolve(state(manager, result)))
            .addOnFailureListener(error -> call.resolve(state(manager, null)));
    }

    @PluginMethod public void retry(PluginCall call) {
        AssetPackManager manager = manager();
        List<String> missing = new ArrayList<>();
        for (String pack : LibraryPackClient.PACKS) {
            if (!available(manager, pack)) missing.add(pack);
        }
        if (missing.isEmpty()) {
            call.resolve();
            return;
        }
        manager.fetch(missing).addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Google Play could not start the library download"));
    }

    @PluginMethod public void confirm(PluginCall call) {
        getActivity().runOnUiThread(() -> manager().showConfirmationDialog(getActivity())
            .addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Google Play could not open the download confirmation")));
    }
}
