package app.nur.daily

import android.content.Context
import android.content.pm.PackageManager
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.lifecycle.lifecycleScope
import androidx.xr.compose.spatial.Subspace
import androidx.xr.compose.subspace.SpatialPanel
import androidx.xr.compose.subspace.layout.SubspaceModifier
import androidx.xr.compose.subspace.layout.movable
import androidx.xr.compose.subspace.layout.resizable
import androidx.xr.compose.subspace.layout.width
import androidx.xr.compose.subspace.layout.height
import androidx.xr.compose.platform.LocalSpatialCapabilities
import androidx.xr.compose.platform.requestFullSpace
import androidx.xr.compose.platform.requestHomeSpace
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
        activity.setContent {
            XRSpatialRoot(activity, webView)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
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

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun XRPanelContent(
    webView: WebView,
    isFullSpace: Boolean,
    pending: Boolean,
    requestMode: () -> Unit,
) {
    Surface(modifier = Modifier.fillMaxSize(), color = Color(0xFFFFFDF7)) {
        Box(modifier = Modifier.fillMaxSize()) {
            AndroidView(
                modifier = Modifier.fillMaxSize(),
                factory = { webView },
            )
            TopAppBar(
                title = { Text(if (isFullSpace) "IlmShelf · VR space" else "IlmShelf · AR space") },
                actions = {
                    TextButton(onClick = requestMode, enabled = !pending) {
                        Text(if (isFullSpace) "Home Space" else "Full Space")
                    }
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color(0xFFF5F1E8).copy(alpha = 0.96f),
                    titleContentColor = Color(0xFF123D3D),
                ),
                modifier = Modifier.padding(10.dp),
            )
        }
    }
}
