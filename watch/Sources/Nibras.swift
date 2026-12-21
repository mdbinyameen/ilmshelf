import SwiftUI
import CoreMotion
import WatchKit

final class Session: NSObject, ObservableObject, WKExtendedRuntimeSessionDelegate {
    let motion = CMMotionManager()
    var runtime: WKExtendedRuntimeSession?
    var sequence: PrayerSequence?
    var trainingBow: SIMD3<Double>?
    var bowPose: [Double] { UserDefaults.standard.array(forKey:"bowPose") as? [Double] ?? [] }
    var calibrated: Bool { saved.count == 3 && bowPose.count == 3 }
    var deadline: Double?
    var buffer = [SIMD3<Double>]()
    @Published var count = UserDefaults.standard.integer(forKey:"count") {
        didSet { UserDefaults.standard.set(count, forKey:"count") }
    }
    @Published var message = "Calibrate Ruku and Sujood"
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
        if !train && !calibrated { message = "Calibrate first"; return }
        active = true
        message = train ? "Hold Ruku" : "Waiting for motion"
        deadline = train ? ProcessInfo.processInfo.systemUptime + 8 : nil
        buffer = []
        trainingBow = nil
        sequence = train ? nil : PrayerSequence(bow: SIMD3(bowPose), down: Pair(target: SIMD3(saved)))
        let s = WKExtendedRuntimeSession()
        runtime = s
        s.delegate = self
        s.start()
        motion.accelerometerUpdateInterval = 0.05
        motion.startAccelerometerUpdates(to:.main) { [weak self, weak s] data, _ in
            guard let self, self.active, self.runtime === s else { return }
            guard let data else { self.stop("Check motion access"); return }
            let a = data.acceleration
            let v = SIMD3(a.x,a.y,a.z)
            let g = sqrt(a.x*a.x+a.y*a.y+a.z*a.z)
            let t = data.timestamp
            if let end = self.deadline {
                let pose = self.trainingBow == nil ? "Ruku" : "Sujood"
                self.message = "Hold \(pose) · \(max(0,Int(ceil(end-t))))s"
                if t >= end-1 && abs(g-1)<0.12 { self.buffer.append(v/g) }
                if t >= end {
                    let m = self.buffer.reduce(SIMD3<Double>.zero,+)/Double(max(1,self.buffer.count))
                    let length = sqrt(m.x*m.x+m.y*m.y+m.z*m.z)
                    guard self.buffer.count >= 10 && length > 0.99 else { self.stop("Unsteady · retry"); return }
                    if self.trainingBow == nil {
                        self.trainingBow = m/length
                        self.buffer = []
                        self.deadline = t + 8
                        WKInterfaceDevice.current().play(.click)
                        return
                    }
                    guard let bow = self.trainingBow else { return }
                    let similarity = bow * (m/length)
                    guard similarity.x + similarity.y + similarity.z < 0.90 else { self.stop("Poses too alike · retry"); return }
                    UserDefaults.standard.set([bow.x,bow.y,bow.z], forKey:"bowPose")
                    UserDefaults.standard.set([m.x/length,m.y/length,m.z/length],forKey:"pose")
                    self.stop("Ready · stand up")
                    WKInterfaceDevice.current().play(.success)
                }
            } else if abs(g-1)<0.14 {
                if self.sequence?.sample(v/g,t) == true { self.count += 1 }
                if let p = self.sequence {
                    self.message = "\(p.bows) Ruku · \(p.sujood) Sujood · " + (p.waiting ? "Next Ruku" : p.down.first == nil ? "First Sujood" : "Second Sujood")
                }
            } else { self.sequence?.down.since = nil; self.sequence?.bowSince = nil }
        }
    }
    func extendedRuntimeSessionDidStart(_ s: WKExtendedRuntimeSession) {
        if runtime !== s { s.invalidate() }
    }
    func extendedRuntimeSessionWillExpire(_ s: WKExtendedRuntimeSession) {
        if runtime === s { stop("Time up · review") }
    }
    func extendedRuntimeSession(_ s: WKExtendedRuntimeSession, didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?) {
        if runtime === s { stop("Paused · review") }
    }
}

@main struct Nibras: App {
    @StateObject private var s = Session()
    @State private var showTasbeeh = false
    @State private var confirmEnd = false
    @AppStorage("kind") var kind = "Fard"
    var body: some Scene {
        WindowGroup {
            NavigationStack { ScrollView {
                Button("Tasbeeh") {
                    if s.active && (s.sequence?.bows ?? 0) > 0 {
                        confirmEnd = true
                    } else {
                        if s.active { s.stop("Paused") }
                        showTasbeeh = true
                    }
                }
                .alert("End prayer session and start Tasbeeh?", isPresented: $confirmEnd) {
                    Button("Cancel", role: .cancel) {}
                    Button("End and start") {
                        s.stop("Review count")
                        showTasbeeh = true
                    }
                }
                .navigationDestination(isPresented: $showTasbeeh) { TasbeehView() }
                Text("ILMSHELF  ·  " + kind).font(.caption2).foregroundStyle(.mint)
                HStack {
                    Button("−") { s.count = max(0,s.count-1) }
                    Text("\(s.count)").font(.system(size:44,weight:.semibold,design:.rounded)).monospacedDigit().fixedSize()
                    Button("+") { s.count += 1 }
                }
                Text(s.message).font(.caption).minimumScaleFactor(0.7)
                Button(s.active ? "Stop" : !s.calibrated ? "Calibrate" : "Start") {
                    if s.active { s.stop("Review count") } else { s.begin(!s.calibrated) }
                }.tint(.mint)
                if !s.active {
                    Button("Calibrate again") { s.begin(true) }.opacity(!s.calibrated ? 0 : 1).frame(height:!s.calibrated ? 0 : 40).clipped()
                    Picker("Type",selection:$kind) { ForEach(["Fard","Sunnah","Nafl","Witr"],id:\.self){ Text($0) } }.pickerStyle(.navigationLink)
                    Button("Reset") { s.count = 0 }
                    Text("Calibrate Ruku then Sujood. Start before Ruku. Review the estimate after prayer.").font(.footnote)
                }
            } }
        }
    }
}

final class TasbeehTracker: NSObject, ObservableObject, WKExtendedRuntimeSessionDelegate {
    enum Mode { case off, practice, listening, counting }
    @Published var mode = Mode.off
    @Published var status = "Manual"
    @Published var total = UserDefaults.standard.integer(forKey: "tasbeehTotal") {
        didSet { UserDefaults.standard.set(total, forKey: "tasbeehTotal") }
    }
    @Published var size = UserDefaults.standard.object(forKey: "tasbeehRound") as? Int ?? 33 {
        didSet { UserDefaults.standard.set(size, forKey: "tasbeehRound") }
    }
    var step: Int { total == 0 ? 0 : (total-1) % size + 1 }
    var profile: [Double] { UserDefaults.standard.array(forKey: "tapProfile") as? [Double] ?? [] }
    private let motion = CMMotionManager()
    private var runtime: WKExtendedRuntimeSession?
    private var timer: Timer?
    private var detector = TapPulse(threshold: 0.12, maximum: 8)
    private var peaks = [Double]()

    func stop(_ reason: String) {
        timer?.invalidate()
        motion.stopDeviceMotionUpdates()
        mode = .off
        status = reason
        let session = runtime
        runtime = nil
        if session?.state == .running { session?.invalidate() }
    }

    private func timeout(_ seconds: Double) {
        timer?.invalidate()
        timer = Timer.scheduledTimer(withTimeInterval: seconds, repeats: false) { [weak self] _ in
            guard let self else { return }
            self.stop(self.mode == .practice ? "Calibration timed out" : "Auto paused")
            WKInterfaceDevice.current().play(.retry)
        }
    }

    func add(manual: Bool) {
        total += 1
        if manual || total % size == 0 { detector.suppress(ProcessInfo.processInfo.systemUptime) }
        if total % size == 0 { WKInterfaceDevice.current().play(.success) }
        if mode == .counting { timeout(120) }
    }

    func begin(_ requested: Mode) {
        guard motion.isDeviceMotionAvailable else { status = "Motion unavailable · use +1"; return }
        guard mode == .off, requested == .practice || profile.count == 2 else { return }
        peaks = []
        detector = requested == .practice ? TapPulse(threshold: 0.12, maximum: 8)
            : TapPulse(threshold: profile[0], maximum: profile[1])
        let session = WKExtendedRuntimeSession()
        runtime = session
        session.delegate = self
        session.start()
        mode = requested
        status = requested == .practice ? "Tap thumb to fingers · 0/10"
            : requested == .listening ? "Double pinch to start" : "Auto counting"
        timeout(requested == .counting ? 120 : 30)
        motion.deviceMotionUpdateInterval = 0.02
        motion.startDeviceMotionUpdates(to: .main) { [weak self, weak session] data, _ in
            guard let self, self.mode != .off, self.runtime === session else { return }
            guard let data else { self.stop("Check motion access"); return }
            let a = data.userAcceleration
            let r = data.rotationRate
            let acceleration = sqrt(a.x*a.x + a.y*a.y + a.z*a.z) * 9.81
            let rotation = sqrt(r.x*r.x + r.y*r.y + r.z*r.z)
            guard let peak = self.detector.sample(acceleration, rotation: rotation, time: data.timestamp) else { return }
            switch self.mode {
            case .practice:
                self.peaks.append(peak)
                self.status = "Tap thumb to fingers · \(self.peaks.count)/10"
                if self.peaks.count == 10 {
                    let sorted = self.peaks.sorted()
                    let threshold = max(0.12, min(sorted[0]*0.85, sorted[5]*0.65))
                    UserDefaults.standard.set([threshold, sorted[8]*2.2], forKey: "tapProfile")
                    self.stop("Calibrated")
                }
            case .listening:
                if self.detector.doublePinch(data.timestamp) {
                    self.mode = .counting
                    self.status = "Auto counting"
                    self.timeout(120)
                }
            case .counting: self.add(manual: false)
            case .off: break
            }
        }
    }
    func extendedRuntimeSessionDidStart(_ session: WKExtendedRuntimeSession) {
        if runtime !== session { session.invalidate() }
    }
    func extendedRuntimeSessionWillExpire(_ session: WKExtendedRuntimeSession) {
        if runtime === session { stop("Auto paused") }
    }
    func extendedRuntimeSession(_ session: WKExtendedRuntimeSession, didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?) {
        if runtime === session { stop("Auto paused") }
    }
}

struct TasbeehView: View {
    @StateObject private var tracker = TasbeehTracker()
    @State private var reset = false
    var body: some View {
        ScrollView {
            Button("\(tracker.step) / \(tracker.size)   +1") { tracker.add(manual: true) }
                .font(.title3).tint(.mint)
                .accessibilityLabel("\(tracker.step) of \(tracker.size). Add one")
            Text("\(tracker.total / tracker.size) rounds · \(tracker.total) total").font(.caption)
            Text(tracker.status).foregroundStyle(.mint)
            if tracker.mode == .off {
                if tracker.profile.count == 2 {
                    Button("Start auto now") { tracker.begin(.counting) }
                    Button("Listen for double pinch") { tracker.begin(.listening) }
                }
                Button("Calibrate taps") { tracker.begin(.practice) }
            } else {
                Button(tracker.mode == .counting ? "Pause auto" : "Cancel") { tracker.stop("Auto paused") }
            }
            Button("−1") { tracker.total = max(0, tracker.total - 1) }
            Picker("Round size", selection: $tracker.size) {
                ForEach([33,34,100], id: \.self) { Text("\($0)") }
            }.pickerStyle(.wheel).frame(height: 80)
            Button("Reset", role: .destructive) { reset = true }
                .alert("Reset the Tasbeeh count?", isPresented: $reset) {
                    Button("Cancel", role: .cancel) {}
                    Button("Reset", role: .destructive) {
                        tracker.stop("Manual")
                        tracker.total = 0
                    }
                }
        }
        .navigationTitle("Tasbeeh")
        .onDisappear { tracker.stop("Manual") }
    }
}
