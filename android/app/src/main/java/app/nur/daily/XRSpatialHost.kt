package app.nur.daily

import android.graphics.Color as AndroidColor
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.xr.compose.platform.LocalSession
import androidx.xr.compose.platform.LocalSpatialCapabilities
import androidx.xr.compose.spatial.Subspace
import androidx.xr.compose.subspace.SpatialPanel
import androidx.xr.compose.subspace.layout.SubspaceModifier
import androidx.xr.compose.subspace.layout.height
import androidx.xr.compose.subspace.layout.movable
import androidx.xr.compose.subspace.layout.resizable
import androidx.xr.compose.subspace.layout.width
import androidx.xr.scenecore.scene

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
    val scene = LocalSession.current?.scene
    // Subspace content is only drawn in Full Space. Home Space needs a flat panel.
    if (LocalSpatialCapabilities.current.isSpatialUiEnabled) {
        Subspace {
            SpatialPanel(
                modifier = SubspaceModifier
                    .width(1024.dp)
                    .height(720.dp)
                    .movable()
                    .resizable(),
            ) {
                XRPanelContent(webView, "Shared space") { scene?.requestHomeSpaceMode() }
            }
        }
    } else {
        XRPanelContent(webView, "Full space") { scene?.requestFullSpaceMode() }
    }
}

@Composable
private fun XRPanelContent(webView: WebView, mode: String, switchMode: () -> Unit) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color.Transparent,
    ) {
        Column(Modifier.fillMaxSize()) {
            Button(
                onClick = switchMode,
                modifier = Modifier.align(Alignment.End).padding(8.dp),
                // The app's gold, as in home.css.
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFF8C46C), contentColor = Color(0xFF2A1C05)),
            ) {
                Text(mode)
            }
            AndroidView(
                modifier = Modifier.fillMaxWidth().weight(1f),
                factory = {
                    (webView.parent as? ViewGroup)?.removeView(webView)
                    webView
                },
            )
        }
    }
}
