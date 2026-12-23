package app.nur.daily

import android.graphics.Color as AndroidColor
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.material3.Surface
import androidx.compose.runtime.Composable
import androidx.xr.compose.spatial.Subspace
import androidx.xr.compose.subspace.SpatialPanel
import androidx.xr.compose.subspace.layout.SubspaceModifier
import androidx.xr.compose.subspace.layout.height
import androidx.xr.compose.subspace.layout.movable
import androidx.xr.compose.subspace.layout.resizable
import androidx.xr.compose.subspace.layout.width

/** Hosts the existing Capacitor WebView inside an Android XR spatial panel. */
object XRSpatialHost {
    private const val SPATIAL_FEATURE = "android.software.xr.api.spatial"
    private const val OPENXR_FEATURE = "android.software.xr.api.openxr"

    @JvmStatic
    fun install(activity: ComponentActivity, webView: WebView) {
        val packages = activity.packageManager
        if (!packages.hasSystemFeature(SPATIAL_FEATURE) && !packages.hasSystemFeature(OPENXR_FEATURE)) {
            return
        }

        (webView.parent as? ViewGroup)?.removeView(webView)
        webView.setBackgroundColor(AndroidColor.TRANSPARENT)
        activity.window.setBackgroundDrawable(ColorDrawable(AndroidColor.TRANSPARENT))
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            activity.window.setDimAmount(0f)
        }

        activity.setContent {
            XRSpatialRoot(webView)
        }
    }
}

@Composable
private fun XRSpatialRoot(webView: WebView) {
    Subspace {
        SpatialPanel(
            modifier = SubspaceModifier
                .width(1024.dp)
                .height(720.dp)
                .movable()
                .resizable(),
        ) {
            XRPanelContent(webView)
        }
    }
}

@Composable
private fun XRPanelContent(webView: WebView) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color.Transparent,
    ) {
        AndroidView(
            modifier = Modifier.fillMaxSize(),
            factory = { webView },
        )
    }
}
