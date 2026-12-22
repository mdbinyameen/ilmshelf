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
import org.json.JSONArray;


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
        JSONArray details = new JSONArray();
        for (String pack : LibraryPackClient.PACKS) {
            boolean installed = available(manager, pack);
            AssetPackState info = report == null ? null : report.packStates().get(pack);
            int status = info == null ? AssetPackStatus.UNKNOWN : info.status();
            boolean downloading = status == AssetPackStatus.PENDING || status == AssetPackStatus.DOWNLOADING
                    || status == AssetPackStatus.TRANSFERRING;
            boolean awaitingConfirmation = status == AssetPackStatus.WAITING_FOR_WIFI
                    || status == AssetPackStatus.REQUIRES_USER_CONFIRMATION;
            details.put(new JSObject().put("id", pack).put("installed", installed)
                    .put("bytes", packagedSizes.optLong(pack)).put("downloading", downloading)
                    .put("confirm", awaitingConfirmation));
            if (installed) {
                ready++;
                continue;
            }
            if (info == null || info.totalBytesToDownload() <= 0) {
                total += packagedSizes.optLong(pack);
                estimate = true;
            } else {
                total += info.totalBytesToDownload();
            }
            active = active || downloading;
            confirm = confirm || awaitingConfirmation;
        }
        return new JSObject().put("ready", ready).put("count", LibraryPackClient.PACKS.size())
            .put("active", active).put("confirm", confirm).put("total", total).put("estimate", estimate)
            .put("packs", details).put("statusUnavailable", report == null);
    }

    @PluginMethod public void status(PluginCall call) {
        AssetPackManager manager = manager();
        manager.getPackStates(LibraryPackClient.PACKS)
            .addOnSuccessListener(result -> call.resolve(state(manager, result)))
            .addOnFailureListener(error -> call.resolve(state(manager, null)));
    }

    @PluginMethod public void retry(PluginCall call) {
        AssetPackManager manager = manager();
        String requested = call.getString("pack");
        if (requested != null && !LibraryPackClient.PACKS.contains(requested)) {
            call.reject("Unknown library download");
            return;
        }
        List<String> missing = new ArrayList<>();
        for (String pack : LibraryPackClient.PACKS) {
            if ((requested == null || pack.equals(requested)) && !available(manager, pack)) missing.add(pack);
        }
        if (missing.isEmpty()) {
            call.resolve();
            return;
        }
        manager.fetch(missing).addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Google Play could not start the library download"));
    }

    @PluginMethod public void remove(PluginCall call) {
        String pack = call.getString("pack");
        if (pack == null || !LibraryPackClient.PACKS.contains(pack)) {
            call.reject("Unknown library download");
            return;
        }
        manager().removePack(pack).addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Google Play could not remove this download"));
    }

    @PluginMethod public void confirm(PluginCall call) {
        getActivity().runOnUiThread(() -> manager().showConfirmationDialog(getActivity())
            .addOnSuccessListener(result -> call.resolve())
            .addOnFailureListener(error -> call.reject("Google Play could not open the download confirmation")));
    }
}
