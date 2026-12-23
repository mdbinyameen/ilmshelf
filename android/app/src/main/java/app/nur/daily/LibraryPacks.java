package app.nur.daily;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.android.play.core.assetpacks.AssetPackException;
import com.google.android.play.core.assetpacks.AssetPackLocation;
import com.google.android.play.core.assetpacks.AssetPackManager;
import com.google.android.play.core.assetpacks.AssetPackManagerFactory;
import com.google.android.play.core.assetpacks.AssetPackState;
import com.google.android.play.core.assetpacks.AssetPackStates;
import com.google.android.play.core.assetpacks.model.AssetPackErrorCode;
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

    private static String errorHint(int code) {
        switch (code) {
            case AssetPackErrorCode.NO_ERROR: return "";
            case AssetPackErrorCode.INSUFFICIENT_STORAGE:
                return "Free some space on this device, then retry.";
            case AssetPackErrorCode.NETWORK_ERROR:
                return "Google Play couldn’t connect. Check your internet connection and retry.";
            case AssetPackErrorCode.APP_NOT_OWNED:
            case AssetPackErrorCode.APP_UNAVAILABLE:
            case AssetPackErrorCode.UNRECOGNIZED_INSTALLATION:
                return "Open IlmShelf in Google Play with the account that installed it and check for an update.";
            case AssetPackErrorCode.PACK_UNAVAILABLE:
                return "Google Play doesn’t offer this pack for this build. Check for an IlmShelf update.";
            case AssetPackErrorCode.API_NOT_AVAILABLE:
                return "Open or update the Google Play Store, then retry.";
            default: return "Google Play couldn’t complete the request. Try again.";
        }
    }

    private static String requestError(Exception error) {
        return errorHint(error instanceof AssetPackException
            ? ((AssetPackException) error).getErrorCode() : AssetPackErrorCode.INTERNAL_ERROR);
    }

    private JSObject state(AssetPackManager manager, AssetPackStates report, String statusError) {
        int ready = 0;
        boolean active = false;
        boolean confirm = false;
        boolean waitingForWifi = false;
        long total = 0;
        boolean estimate = false;
        JSONObject packagedSizes = sizes();
        JSONArray details = new JSONArray();
        for (String pack : LibraryPackClient.PACKS) {
            boolean installed = available(manager, pack);
            AssetPackState info = report == null ? null : report.packStates().get(pack);
            int status = info == null ? AssetPackStatus.UNKNOWN : info.status();
            boolean queued = status == AssetPackStatus.PENDING;
            boolean transferring = status == AssetPackStatus.TRANSFERRING;
            boolean downloading = queued || transferring || status == AssetPackStatus.DOWNLOADING;
            boolean wifi = status == AssetPackStatus.WAITING_FOR_WIFI;
            boolean awaitingConfirmation = wifi || status == AssetPackStatus.REQUIRES_USER_CONFIRMATION;
            boolean failed = !installed && status == AssetPackStatus.FAILED;
            boolean canceled = !installed && status == AssetPackStatus.CANCELED;
            String failure = failed ? errorHint(info.errorCode()) : "";
            details.put(new JSObject().put("id", pack).put("installed", installed)
                    .put("bytes", packagedSizes.optLong(pack)).put("downloading", downloading)
                    .put("queued", queued).put("transferring", transferring).put("waitingForWifi", wifi)
                    .put("downloaded", info == null ? 0L : info.bytesDownloaded())
                    .put("transferPercent", info == null ? 0 : info.transferProgressPercentage())
                    .put("failed", failed).put("canceled", canceled)
                    .put("errorHint", failure).put("confirm", awaitingConfirmation));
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
            waitingForWifi = waitingForWifi || wifi;
        }
        return new JSObject().put("ready", ready).put("count", LibraryPackClient.PACKS.size())
            .put("active", active).put("confirm", confirm).put("total", total).put("estimate", estimate)
            .put("packs", details).put("waitingForWifi", waitingForWifi)
            .put("statusUnavailable", report == null).put("statusError", statusError);
    }

    @PluginMethod public void status(PluginCall call) {
        AssetPackManager manager = manager();
        manager.getPackStates(LibraryPackClient.PACKS)
            .addOnSuccessListener(result -> call.resolve(state(manager, result, "")))
            .addOnFailureListener(error -> call.resolve(state(manager, null, requestError(error))));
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
            .addOnFailureListener(error -> call.reject(requestError(error)));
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
            .addOnSuccessListener(result -> call.resolve(new JSObject()
                .put("accepted", result == android.app.Activity.RESULT_OK)))
            .addOnFailureListener(error -> call.reject(requestError(error))));
    }
}
