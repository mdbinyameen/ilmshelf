import SwiftUI
import CoreMotion
import WatchKit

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
            Button {
                tracker.add(manual: true)
            } label: {
                ZStack {
                    Circle().strokeBorder(WatchStyle.surface, lineWidth: 4)
                    Circle().trim(from: 0, to: CGFloat(tracker.step) / CGFloat(tracker.size))
                        .stroke(WatchStyle.accent, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                        .rotationEffect(.degrees(-90)).padding(2)
                    VStack(spacing: 1) {
                        Text("\(tracker.step)").font(WatchStyle.serif(33)).monospacedDigit()
                        Text("of \(tracker.size)").font(.caption2).foregroundStyle(WatchStyle.muted)
                        Text("Tap to count").font(.caption2)
                    }
                }.frame(width: 106, height: 106)
            }.buttonStyle(.plain).accessibilityLabel("\(tracker.step) of \(tracker.size). Add one")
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
        .background(WatchStyle.ground)
        .navigationTitle("Tasbeeh")
        .onDisappear { tracker.stop("Manual") }
    }
}
