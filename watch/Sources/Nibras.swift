import SwiftUI
import CoreMotion
import WatchKit

final class Session: NSObject, ObservableObject, WKExtendedRuntimeSessionDelegate {
    let motion = CMMotionManager()
    var runtime: WKExtendedRuntimeSession?
    var pair: Pair?
    var deadline: Double?
    var buffer = [SIMD3<Double>]()
    @Published var count = UserDefaults.standard.integer(forKey:"count") {
        didSet { UserDefaults.standard.set(count, forKey:"count") }
    }
    @Published var message = "Calibrate in sujood"
    @Published var active = false
    var saved: [Double] { UserDefaults.standard.array(forKey:"pose") as? [Double] ?? [] }
    func stop(_ reason: String) {
        active = false
        motion.stopAccelerometerUpdates()
        if runtime?.state == .running { runtime?.invalidate() }
        runtime = nil
        message = reason
    }
    func begin(_ train: Bool) {
        guard motion.isAccelerometerAvailable else { message = "No sensor · tap +"; return }
        if !train && saved.count != 3 { message = "Calibrate first"; return }
        active = true
        message = train ? "Sujood in 8s" : "Waiting for motion"
        deadline = train ? ProcessInfo.processInfo.systemUptime + 8 : nil
        buffer = []
        pair = train ? nil : Pair(target: SIMD3(saved))
        let s = WKExtendedRuntimeSession()
        runtime = s
        s.delegate = self
        s.start()
        motion.accelerometerUpdateInterval = 0.05
        motion.startAccelerometerUpdates(to:.main) { [weak self] data, _ in
            guard let self, self.active else { return }
            guard let data else { self.stop("Check motion access"); return }
            let a = data.acceleration
            let v = SIMD3(a.x,a.y,a.z)
            let g = sqrt(a.x*a.x+a.y*a.y+a.z*a.z)
            let t = data.timestamp
            if let end = self.deadline {
                self.message = "Hold sujood · \(max(0,Int(ceil(end-t))))s"
                if t >= end-1 && abs(g-1)<0.12 { self.buffer.append(v/g) }
                if t >= end {
                    let m = self.buffer.reduce(SIMD3<Double>.zero,+)/Double(max(1,self.buffer.count))
                    let length = sqrt(m.x*m.x+m.y*m.y+m.z*m.z)
                    guard self.buffer.count >= 10 && length > 0.99 else { self.stop("Unsteady · retry"); return }
                    UserDefaults.standard.set([m.x/length,m.y/length,m.z/length],forKey:"pose")
                    self.stop("Ready · stand up")
                    WKInterfaceDevice.current().play(.success)
                }
            } else if abs(g-1)<0.14 {
                if self.pair?.sample(v/g,t) == true { self.count += 1 }
                self.message = self.pair?.first == nil ? "Next · 1st sujood" : "Next · 2nd sujood"
            } else { self.pair?.since = nil }
        }
    }
    func extendedRuntimeSessionDidStart(_ s: WKExtendedRuntimeSession) {}
    func extendedRuntimeSessionWillExpire(_ s: WKExtendedRuntimeSession) {
        if runtime === s { stop("Time up · review") }
    }
    func extendedRuntimeSession(_ s: WKExtendedRuntimeSession, didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?) {
        if runtime === s { stop("Paused · review") }
    }
}

@main struct Nibras: App {
    @StateObject private var s = Session()
    @AppStorage("kind") var kind = "Fard"
    var body: some Scene {
        WindowGroup {
            ScrollView {
                Text("NIBRAS  ·  " + kind).font(.caption2).foregroundStyle(.mint)
                HStack {
                    Button("−") { s.count = max(0,s.count-1) }
                    Text("\(s.count)").font(.system(size:44,weight:.semibold,design:.rounded)).monospacedDigit().fixedSize()
                    Button("+") { s.count += 1 }
                }
                Text(s.message).font(.caption).minimumScaleFactor(0.7)
                Button(s.active ? "Stop" : s.saved.isEmpty ? "Calibrate" : "Start") {
                    if s.active { s.stop("Review count") } else { s.begin(s.saved.isEmpty) }
                }.tint(.mint)
                if !s.active {
                    Button("Calibrate again") { s.begin(true) }.opacity(s.saved.isEmpty ? 0 : 1).frame(height:s.saved.isEmpty ? 0 : 40).clipped()
                    Picker("Type",selection:$kind) { ForEach(["Fard","Sunnah","Nafl","Witr"],id:\.self){ Text($0) } }.pickerStyle(.navigationLink)
                    Button("Reset") { s.count = 0 }
                    Text("Practice first. Tap Calibrate and hold sujood until the vibration. Stand, then tap Start. Every two detected prostrations add one. Check the estimate.").font(.footnote)
                }
            }
        }
    }
}
