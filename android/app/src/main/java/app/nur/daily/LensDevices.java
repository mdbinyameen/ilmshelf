package app.nur.daily;

import android.Manifest;
import android.content.ActivityNotFoundException;
import android.content.Context;
import android.content.Intent;
import android.hardware.display.DisplayManager;
import android.media.AudioDeviceCallback;
import android.media.AudioDeviceInfo;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.Display;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;

/** Tells Quran Lens which earbuds and external display are connected, which needs no permission, and asks for the camera. */
@CapacitorPlugin(name = "LensDevices", permissions = @Permission(alias = "camera", strings = { Manifest.permission.CAMERA }))
public class LensDevices extends Plugin {
    private AudioManager audio;
    private DisplayManager displays;

    private final AudioDeviceCallback audioChanges = new AudioDeviceCallback() {
        @Override public void onAudioDevicesAdded(AudioDeviceInfo[] added) { changed(); }
        @Override public void onAudioDevicesRemoved(AudioDeviceInfo[] removed) { changed(); }
    };
    private final DisplayManager.DisplayListener displayChanges = new DisplayManager.DisplayListener() {
        @Override public void onDisplayAdded(int id) { changed(); }
        @Override public void onDisplayRemoved(int id) { changed(); }
        @Override public void onDisplayChanged(int id) {}
    };

    @Override public void load() {
        Handler main = new Handler(Looper.getMainLooper());
        audio = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
        displays = (DisplayManager) getContext().getSystemService(Context.DISPLAY_SERVICE);
        audio.registerAudioDeviceCallback(audioChanges, main);
        displays.registerDisplayListener(displayChanges, main);
    }

    @Override protected void handleOnDestroy() {
        audio.unregisterAudioDeviceCallback(audioChanges);
        displays.unregisterDisplayListener(displayChanges);
        super.handleOnDestroy();
    }

    private void changed() { notifyListeners("changed", state()); }

    private JSObject state() {
        JSObject result = new JSObject();
        result.put("earbuds", earbuds(audio));
        Display[] external = displays.getDisplays(DisplayManager.DISPLAY_CATEGORY_PRESENTATION);
        result.put("display", external.length == 0 ? "" : external[0].getName());
        return result;
    }

    /** The name of the connected earbuds or headphones, or an empty string. */
    static String earbuds(AudioManager audio) {
        for (AudioDeviceInfo device : audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            switch (device.getType()) {
                case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
                case AudioDeviceInfo.TYPE_BLE_HEADSET:
                case AudioDeviceInfo.TYPE_HEARING_AID:
                case AudioDeviceInfo.TYPE_WIRED_HEADPHONES:
                case AudioDeviceInfo.TYPE_WIRED_HEADSET:
                case AudioDeviceInfo.TYPE_USB_HEADSET:
                case AudioDeviceInfo.TYPE_USB_DEVICE:
                    CharSequence name = device.getProductName();
                    return name == null || name.length() == 0 ? "Headphones" : name.toString();
                default:
            }
        }
        return "";
    }

    @PluginMethod public void status(PluginCall call) { call.resolve(state()); }

    @PluginMethod public void openSettings(PluginCall call) {
        Intent intent = switch (call.getString("screen", "")) {
            case "app" -> new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null));
            case "location" -> new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS);
            case "display" -> new Intent(Settings.ACTION_CAST_SETTINGS);
            default -> new Intent(Settings.ACTION_BLUETOOTH_SETTINGS);
        };
        try {
            getActivity().startActivity(intent);
            call.resolve();
        } catch (ActivityNotFoundException missing) {
            call.reject("Open this screen from your phone’s Settings.", missing);
        }
    }
}
