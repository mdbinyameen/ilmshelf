import CoreMotion
import Capacitor
import WidgetKit
import UIKit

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
    let pluginMethods = ["publish","awake","motion"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }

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

@objc(ScanReader)
class ScanReader: CAPPlugin, CAPBridgedPlugin {
    let identifier = "ScanReader"
    let jsName = "ScanReader"
    let pluginMethods = ["page", "download"].compactMap { CAPPluginMethod(name: $0, returnType: CAPPluginReturnPromise) }
    private let queue = DispatchQueue(label: "app.nur.pages", qos: .userInitiated)

    private func volume(_ call: CAPPluginCall) throws -> URL {
        guard let id = call.getString("id"), id.range(of:"^(scan-[0-9a-f]{12}|ur[1-6])$", options:.regularExpression) != nil else {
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

    @objc func download(_ call: CAPPluginCall) {
        guard let file = try? volume(call), let url = URL(string:call.getString("url") ?? ""),
              url.scheme == "https", url.host == "archive.org", url.path.hasPrefix("/download/") else {
            call.reject("Invalid volume")
            return
        }
        URLSession.shared.downloadTask(with:url) { temp, _, _ in
            guard let temp = temp, let size = call.getInt("size"),
                  (try? temp.resourceValues(forKeys:[.fileSizeKey]).fileSize) == size else {
                call.reject("Download failed")
                return
            }
            do {
                _ = try FileManager.default.replaceItemAt(file, withItemAt:temp)
                call.resolve()
            } catch {
                do { try FileManager.default.moveItem(at:temp, to:file); call.resolve() }
                catch { call.reject("Could not save volume") }
            }
        }.resume()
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
