import CoreMotion
import Capacitor
import WidgetKit
import UIKit
import WatchConnectivity
import UniformTypeIdentifiers

class PrayerController: CAPBridgeViewController {
    override func capacitorDidLoad() {
        bridge?.registerPluginInstance(PrayerBridge())
        bridge?.registerPluginInstance(ScanReader())
    }
}

@objc(PrayerBridge)
class PrayerBridge: CAPPlugin, CAPBridgedPlugin {
    let identifier = "PrayerBridge"
    let jsName = "PrayerBridge"
    let pluginMethods = ["publish","awake","motion","sendWatch","watchReports","livePrayer","appleWatchStatus","openRequest"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

    private static var wanted = ""
    private static weak var running: PrayerBridge?

    /// Remembers which part to open until the web page asks, as the app may still be starting.
    @MainActor static func open(_ place: String) {
        wanted = place
        running?.notifyListeners("openRequest", data: [:])
    }

    @objc func openRequest(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            call.resolve(["place": Self.wanted])
            Self.wanted = ""
        }
    }

    override func load() {
        Self.running = self
        DispatchQueue.main.async { PhoneWatchLink.shared.activate() }
    }

    @objc func sendWatch(_ call: CAPPluginCall) {
        guard let kind = call.getString("kind"), ["plan", "reading", "daily"].contains(kind),
              let value = call.getString("payload"), !value.isEmpty, value.utf8.count <= 90_000 else {
            call.reject("Invalid watch data")
            return
        }
        DispatchQueue.main.async {
            PhoneWatchLink.shared.send(kind, value)
            call.resolve()
        }
    }

    @objc func watchReports(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(["reports": PhoneWatchLink.shared.reports]) }
    }

    @objc func livePrayer(_ call: CAPPluginCall) {
        DispatchQueue.main.async { call.resolve(PhoneWatchLink.shared.livePrayer) }
    }

    @objc func appleWatchStatus(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let session = WCSession.default
            let connected = WCSession.isSupported() && session.activationState == .activated
            call.resolve(["ready": connected, "paired": connected && session.isPaired,
                          "installed": connected && session.isWatchAppInstalled])
        }
    }

    private let sensors = CMMotionManager()

    @objc func motion(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            self.sensors.stopAccelerometerUpdates()
            guard call.getBool("on") == true else { call.resolve(); return }
            guard self.sensors.isAccelerometerAvailable else {
                call.reject("Accelerometer unavailable")
                return
            }
            self.sensors.accelerometerUpdateInterval = 0.05
            self.sensors.startAccelerometerUpdates(to: .main) { [weak self] sample, error in
                guard let a = sample?.acceleration else { return }
                self?.notifyListeners("accel", data: ["x": a.x * 9.80665, "y": a.y * 9.80665, "z": a.z * 9.80665])
            }
            call.resolve()
        }
    }
    deinit { sensors.stopAccelerometerUpdates() }

    @objc func publish(_ call: CAPPluginCall) {
        guard let store = UserDefaults(suiteName: "group.app.nur.daily") else {
            call.reject("Shared storage unavailable")
            return
        }
        var data = [String:String]()
        for key in ["title","text","day","days"] { data[key] = call.getString(key) }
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

private final class PhoneWatchLink: NSObject, WCSessionDelegate {
    static let shared = PhoneWatchLink()
    private let defaults = UserDefaults.standard
    private var data: [String: String] {
        get { defaults.dictionary(forKey: "appleWatchOutgoing") as? [String: String] ?? [:] }
        set { defaults.set(newValue, forKey: "appleWatchOutgoing") }
    }
    var reports: [[String: Any]] {
        defaults.array(forKey: "appleWatchReports") as? [[String: Any]] ?? []
    }
    var livePrayer: [String: Any] {
        guard let updated = live["updated"] as? Double,
              Date().timeIntervalSince1970 * 1_000 - updated < 15_000 else { return [:] }
        return live
    }
    private var live: [String: Any] = [:]
    private var lastDailyTransfer: String?

    func activate() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        if session.delegate == nil { session.delegate = self; session.activate() }
    }

    func send(_ key: String, _ value: String) {
        var outgoing = data
        guard outgoing[key] != value else { flush(); return }
        outgoing[key] = value
        data = outgoing
        flush()
    }

    private func flush() {
        guard WCSession.isSupported() else { return }
        let session = WCSession.default
        guard session.activationState == .activated, session.isWatchAppInstalled else { return }
        let outgoing = data
        let context = outgoing.filter { $0.key != "daily" }
        if session.applicationContext as? [String: String] != context {
            do { try session.updateApplicationContext(context) }
            catch { NSLog("IlmShelf Watch context: %@", error.localizedDescription) }
        }
        if let daily = outgoing["daily"], daily != lastDailyTransfer {
            let time = Date().timeIntervalSince1970
            let file = FileManager.default.temporaryDirectory.appendingPathComponent("ilmshelf-daily-\(UUID()).json")
            do {
                try Data(daily.utf8).write(to: file, options: .atomic)
                session.transferFile(file, metadata: ["dailyAt": time])
                lastDailyTransfer = daily
            } catch { NSLog("IlmShelf Watch daily readings: %@", error.localizedDescription) }
        }
    }

    func session(_ session: WCSession, activationDidCompleteWith state: WCSessionActivationState, error: Error?) {
        DispatchQueue.main.async { self.flush() }
    }
    func sessionWatchStateDidChange(_ session: WCSession) {
        DispatchQueue.main.async {
            if !session.isWatchAppInstalled { self.lastDailyTransfer = nil }
            self.flush()
        }
    }
    func sessionDidBecomeInactive(_ session: WCSession) {}
    func sessionDidDeactivate(_ session: WCSession) {
        DispatchQueue.main.async {
            self.lastDailyTransfer = nil
            self.live = [:]
            session.activate()
        }
    }
    func session(_ session: WCSession, didFinish transfer: WCSessionFileTransfer, error: Error?) {
        try? FileManager.default.removeItem(at: transfer.file.fileURL)
        if error != nil { DispatchQueue.main.async { self.lastDailyTransfer = nil } }
    }
    func session(_ session: WCSession, didReceiveUserInfo userInfo: [String: Any]) {
        guard let report = userInfo["report"] as? [String: Any], let id = report["id"] as? String else { return }
        DispatchQueue.main.async {
            guard !self.reports.contains(where: { $0["id"] as? String == id }) else { return }
            self.defaults.set(self.reports + [report], forKey: "appleWatchReports")
        }
    }
    func session(_ session: WCSession, didReceiveMessage message: [String: Any]) {
        DispatchQueue.main.async { self.live = message }
    }
}

@objc(ScanReader)
class ScanReader: CAPPlugin, CAPBridgedPlugin, UIDocumentPickerDelegate {
    let identifier = "ScanReader"
    let jsName = "ScanReader"
    let pluginMethods = ["page", "read", "add", "cancel", "list", "remove"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private let queue = DispatchQueue(label: "app.nur.pages", qos: .userInitiated)

    private var picking: CAPPluginCall?

    private func volume(_ call: CAPPluginCall) throws -> URL { try volume(id: call.getString("id") ?? "") }

    private func volume(id: String) throws -> URL {
        guard id.range(of:"^(scan-[0-9a-f]{12}|ur[1-6]|my-[0-9a-f]{12})$", options:.regularExpression) != nil else {
            throw CocoaError(.fileReadInvalidFileName)
        }
        let manager = FileManager.default
        var folder = manager.urls(for:.applicationSupportDirectory, in:.userDomainMask)[0].appendingPathComponent("Scans", isDirectory:true)
        try manager.createDirectory(at:folder, withIntermediateDirectories:true)
        var settings = URLResourceValues()
        settings.isExcludedFromBackup = true
        try folder.setResourceValues(settings)
        return folder.appendingPathComponent(id + ".pdf")
    }

    /// The reader picks a PDF. A private copy is kept, so it opens later without the original.
    @objc func add(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            guard self.picking == nil, let screen = self.bridge?.viewController else { call.reject("The file picker is already open"); return }
            self.picking = call
            let picker = UIDocumentPickerViewController(forOpeningContentTypes: [.pdf], asCopy: true)
            picker.delegate = self
            screen.present(picker, animated: true)
        }
    }

    func documentPickerWasCancelled(_ controller: UIDocumentPickerViewController) {
        picking?.reject("Cancelled")
        picking = nil
    }

    func documentPicker(_ controller: UIDocumentPickerViewController, didPickDocumentsAt urls: [URL]) {
        guard let call = picking else { return }
        picking = nil
        guard let copy = urls.first else { call.reject("Cancelled"); return }
        queue.async {
            defer { try? FileManager.default.removeItem(at: copy) }
            guard let size = try? copy.resourceValues(forKeys: [.fileSizeKey]).fileSize, size <= 2_000_000_000 else {
                call.reject("This PDF is larger than 2 GB")
                return
            }
            guard let pdf = CGPDFDocument(copy as CFURL), pdf.numberOfPages > 0 || !pdf.isUnlocked else {
                call.reject("This file could not be read as a PDF")
                return
            }
            guard pdf.isUnlocked else { call.reject("This PDF needs a password. Add a copy without one"); return }
            // A known printed volume goes to its own place. Its exact size tells which one it is.
            let known = (call.getObject("sizes") ?? [:]).first { ($0.value as? NSNumber)?.intValue == size }?.key
            let id = known ?? "my-" + UUID().uuidString.lowercased().replacingOccurrences(of: "-", with: "").prefix(12)
            do {
                let file = try self.volume(id: id)
                try? FileManager.default.removeItem(at: file)
                try FileManager.default.moveItem(at: copy, to: file)
                call.resolve(["id": id, "name": copy.lastPathComponent, "size": size, "pages": pdf.numberOfPages])
            } catch { call.reject("The PDF could not be saved") }
        }
    }

    /// iOS makes the copy itself before the app is told, so there is nothing left to stop.
    @objc func cancel(_ call: CAPPluginCall) { call.resolve() }

    @objc func list(_ call: CAPPluginCall) {
        queue.async {
            guard let folder = try? self.volume(id: "ur1").deletingLastPathComponent(),
                  let files = try? FileManager.default.contentsOfDirectory(at: folder, includingPropertiesForKeys: [.fileSizeKey]) else {
                call.resolve(["files": []])
                return
            }
            call.resolve(["files": files.compactMap { file -> [String: Any]? in
                let id = file.deletingPathExtension().lastPathComponent
                guard file.pathExtension == "pdf", (try? self.volume(id: id)) != nil,
                      let size = try? file.resourceValues(forKeys: [.fileSizeKey]).fileSize else { return nil }
                return ["id": id, "size": size]
            }])
        }
    }

    @objc func remove(_ call: CAPPluginCall) {
        queue.async {
            do {
                let file = try self.volume(call)
                if FileManager.default.fileExists(atPath: file.path) { try FileManager.default.removeItem(at: file) }
                call.resolve()
            } catch { call.reject("The PDF could not be deleted") }
        }
    }

    /// Part of a PDF, so that its words can be read without holding the whole file in memory.
    @objc func read(_ call: CAPPluginCall) {
        queue.async {
            do {
                let file = try FileHandle(forReadingFrom: self.volume(call))
                defer { try? file.close() }
                guard let start = call.getInt("start"), start >= 0,
                      let length = call.getInt("length"), (1...8_388_608).contains(length) else { throw CocoaError(.fileReadUnknown) }
                try file.seek(toOffset: UInt64(start))
                guard let part = try file.read(upToCount: length), !part.isEmpty else { throw CocoaError(.fileReadUnknown) }
                call.resolve(["data": part.base64EncodedString()])
            } catch { call.reject("The PDF could not be read") }
        }
    }

    @objc func page(_ call: CAPPluginCall) {
        queue.async {
            guard let file = try? self.volume(call),
                  let size = call.getInt("size"),
                  (try? file.resourceValues(forKeys:[.fileSizeKey]).fileSize) == size else {
                call.resolve([:])
                return
            }
            guard let doc = CGPDFDocument(file as CFURL),
                  let page = doc.page(at:call.getInt("page") ?? 1) else {
                call.reject("Page unavailable")
                return
            }
            let box = page.getBoxRect(.cropBox)
            let scale = 2400 / max(box.width,box.height)
            let sizeOut = page.rotationAngle % 180 == 0 ? box.size : CGSize(width:box.height,height:box.width)
            let rect = CGRect(origin:.zero,size:CGSize(width:sizeOut.width*scale,height:sizeOut.height*scale))
            let format = UIGraphicsImageRendererFormat()
            format.scale = 1
            format.opaque = true
            let jpeg = UIGraphicsImageRenderer(size:rect.size,format:format).jpegData(withCompressionQuality:0.92) { renderer in
                let c = renderer.cgContext
                c.setFillColor(UIColor.white.cgColor)
                c.fill(rect)
                c.translateBy(x:0,y:rect.height)
                c.scaleBy(x:1,y:-1)
                c.concatenate(page.getDrawingTransform(.cropBox,rect:rect,rotate:0,preserveAspectRatio:true))
                c.drawPDFPage(page)
            }
            call.resolve(["jpeg":jpeg.base64EncodedString()])
        }
    }
}
