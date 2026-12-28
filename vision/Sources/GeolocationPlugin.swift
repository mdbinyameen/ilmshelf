import Capacitor
import CoreLocation

/// Stands in for Capacitor's location plugin, which needs the compass that Vision Pro does not have.
@objc(GeolocationPlugin)
class GeolocationPlugin: CAPPlugin, CAPBridgedPlugin, CLLocationManagerDelegate {
    let identifier = "GeolocationPlugin"
    let jsName = "Geolocation"
    let pluginMethods = ["getCurrentPosition", "checkPermissions", "requestPermissions"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private lazy var manager: CLLocationManager = {
        let manager = CLLocationManager()
        manager.delegate = self
        return manager
    }()
    private var asking: [CAPPluginCall] = [], locating: [CAPPluginCall] = []

    private var allowed: Bool { manager.authorizationStatus == .authorizedWhenInUse }
    private var answer: [String: Any] {
        let state = allowed ? "granted" : manager.authorizationStatus == .notDetermined ? "prompt" : "denied"
        return ["location": state, "coarseLocation": state]
    }

    @objc override func checkPermissions(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(self.answer) }
    }

    @objc override func requestPermissions(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.manager.authorizationStatus == .notDetermined else { call.resolve(self.answer); return }
            self.asking.append(call)
            self.manager.requestWhenInUseAuthorization()
        }
    }

    @objc func getCurrentPosition(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.locating.append(call)
            if self.manager.authorizationStatus == .notDetermined { self.manager.requestWhenInUseAuthorization() } else { self.locate() }
        }
    }

    private func locate() {
        guard !locating.isEmpty else { return }
        if allowed { manager.requestLocation() } else { fail("Location is not allowed for IlmShelf.", "OS-PLUG-GLOC-0003") }
    }

    private func fail(_ message: String, _ code: String? = nil) {
        locating.forEach { $0.reject(message, code) }
        locating = []
    }

    func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        guard manager.authorizationStatus != .notDetermined else { return }
        asking.forEach { $0.resolve(answer) }
        asking = []
        locate()
    }

    func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let place = locations.last else { return }
        let answer: [String: Any] = [
            "timestamp": place.timestamp.timeIntervalSince1970 * 1000,
            "coords": ["latitude": place.coordinate.latitude, "longitude": place.coordinate.longitude, "accuracy": place.horizontalAccuracy],
        ]
        locating.forEach { $0.resolve(answer) }
        locating = []
    }

    func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {
        fail("Your location could not be found.")
    }
}
