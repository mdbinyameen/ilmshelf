import Capacitor
import WidgetKit
import UIKit

class PrayerController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PrayerBridge())
    }
}

@objc(PrayerBridge)
class PrayerBridge: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PrayerBridge"
    let jsName = "PrayerBridge"
    let pluginMethods = ["publish","awake"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    @objc func publish(_ call: CAPPluginCall) {
        guard let store = UserDefaults(suiteName: "group.app.nur.daily") else {
            call.reject("Shared storage unavailable")
            return
        }
        var data = [String:String]()
        for key in ["title","text","day"] { data[key] = call.getString(key) }
        store.set(data, forKey: "prayer")
        WidgetCenter.shared.reloadAllTimelines()
        call.resolve()
    }

    @objc func awake(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = call.getBool("on") ?? false
            call.resolve()
        }
    }
}
