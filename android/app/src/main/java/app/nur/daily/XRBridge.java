package app.nur.daily;

import android.content.pm.PackageManager;
import android.util.DisplayMetrics;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.PluginMethod;

/** Exposes Android XR capabilities without making the web app depend on XR APIs. */
@CapacitorPlugin(name = "XRBridge")
public class XRBridge extends Plugin {
    private static final String SPATIAL_FEATURE = "android.software.xr.api.spatial";
    private static final String OPENXR_FEATURE = "android.software.xr.api.openxr";

    @PluginMethod
    public void getEnvironment(PluginCall call) {
        PackageManager packages = getContext().getPackageManager();
        DisplayMetrics metrics = getContext().getResources().getDisplayMetrics();
        JSObject result = new JSObject();
        result.put("spatial", packages.hasSystemFeature(SPATIAL_FEATURE));
        result.put("openxr", packages.hasSystemFeature(OPENXR_FEATURE));
        result.put("quest", BuildConfig.QUEST);
        result.put("widthPx", metrics.widthPixels);
        result.put("heightPx", metrics.heightPixels);
        result.put("density", metrics.density);
        result.put("model", android.os.Build.MODEL);
        call.resolve(result);
    }
}
