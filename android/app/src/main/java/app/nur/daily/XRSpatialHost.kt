package app.nur.daily

import android.graphics.Color as AndroidColor
import android.graphics.drawable.ColorDrawable
import android.os.Build
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.WebView
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.weight
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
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
        activity.window.clearFlags(WindowManager.LayoutParams.FLAG_DIM_BEHIND)
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            activity.window.setDimAmount(0f)
        }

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
                if (spatialUi) {
                    activity.requestHomeSpace()
                } else {
                    activity.requestFullSpace()
                }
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
                XRPanelContent(webView, spatialUi, pending, requestMode)
            }
        }
    } else {
        XRPanelContent(webView, spatialUi, pending, requestMode)
    }
}

@Composable
private fun XRPanelContent(
    webView: WebView,
    inHomeSpace: Boolean,
    pending: Boolean,
    requestMode: () -> Unit,
) {
    Surface(
        modifier = Modifier.fillMaxSize(),
        color = Color.Transparent,
    ) {
        Column(modifier = Modifier.fillMaxSize()) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 18.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.End,
            ) {
                TextButton(
                    onClick = requestMode,
                    enabled = !pending,
                    colors = ButtonDefaults.textButtonColors(
                        contentColor = Color(0xFFF7F4EC),
                        disabledContentColor = Color(0x99F7F4EC),
                    ),
                ) {
                    Text(if (inHomeSpace) "Full Space" else "Home Space")
                }
            }
            AndroidView(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f),
                factory = { webView },
            )
        }
    }
}
