import Capacitor
import UIKit

enum VisionPlugins {
    static func register(on bridge: CAPBridgeProtocol?) { bridge?.registerPluginInstance(XRBridge()) }
}

/// Tells the web page that it is in a Vision Pro window, and gives that window its glass and size.
@objc(XRBridge)
class XRBridge: CAPPlugin, CAPBridgedPlugin {
    let identifier = "XRBridge"
    let jsName = "XRBridge"
    let pluginMethods = ["getEnvironment"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    override func load() {
        DispatchQueue.main.async {
            self.webView?.isOpaque = false
            self.webView?.backgroundColor = .clear
            self.webView?.scrollView.backgroundColor = .clear
            self.webView?.window?.windowScene?.requestGeometryUpdate(
                .Vision(size: CGSize(width: 1280, height: 800), minimumSize: CGSize(width: 480, height: 600)))
        }
    }

    @objc func getEnvironment(_ call: CAPPluginCall) { call.resolve(["vision": true]) }
}
