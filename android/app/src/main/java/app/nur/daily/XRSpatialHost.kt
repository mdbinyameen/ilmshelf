package app.nur.daily

import android.graphics.Color as AndroidColor
import android.graphics.drawable.ColorDrawable
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.lifecycleScope
import androidx.xr.compose.platform.LocalSpatialCapabilities
import androidx.xr.compose.platform.requestFullSpace
import androidx.xr.compose.platform.requestHomeSpace
import androidx.xr.compose.spatial.Subspace
import androidx.xr.compose.subspace.SpatialPanel
import androidx.xr.compose.subspace.layout.SubspaceModifier
import androidx.xr.compose.subspace.layout.height
import androidx.xr.compose.subspace.layout.movable
import androidx.xr.compose.subspace.layout.resizable
import androidx.xr.compose.subspace.layout.width
import kotlinx.coroutines.launch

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
        activity.setContent {
            XRSpatialRoot(activity, webView)
        }
    }
}

@Composable
private fun XRSpatialRoot(activity: ComponentActivity, webView: WebView) {
    val spatialUi = LocalSpatialCapabilities.current.isSpatialUiEnabled
    var pending by remember { mutableStateOf(false) }

    val requestMode: () -> Unit = {
        if (!pending) {
            pending = true
            activity.lifecycleScope.launch {
                if (spatialUi) activity.requestHomeSpace() else activity.requestFullSpace()
                pending = false
            }
        }
    }

    if (spatialUi) {
        Subspace {
            SpatialPanel(
                modifier = SubspaceModifier
                    .width(1024.dp)
                    .height(720.dp)
                    .movable()
                    .resizable(),
            ) {
                XRPanelContent(webView, isFullSpace = true, pending, requestMode)
            }
        }
    } else {
        XRPanelContent(webView, isFullSpace = false, pending, requestMode)
    }
}

@Composable
private fun XRPanelContent(
    webView: WebView,
    isFullSpace: Boolean,
    pending: Boolean,
    requestMode: () -> Unit,
) {
    Surface(modifier = Modifier.fillMaxSize(), color = Color.Transparent) {
        Column(modifier = Modifier.fillMaxSize()) {
            TextButton(
                colors = ButtonDefaults.textButtonColors(
                    containerColor = Color.White.copy(alpha = 0.82f),
                    contentColor = Color(0xFF0D4A3A),
                ),
                onClick = requestMode,
                enabled = !pending,
                modifier = Modifier.align(Alignment.End),
            ) {
                Text(if (isFullSpace) "Home Space" else "Full Space")
            }
            AndroidView(
                modifier = Modifier.fillMaxWidth().weight(1f),
                factory = { webView },
            )
        }
    }
}
