import SwiftUI
import CoreMotion
import WatchKit

final class Session: NSObject, ObservableObject, WKExtendedRuntimeSessionDelegate {
    private let motion = CMMotionManager()
    private var runtime: WKExtendedRuntimeSession?
    private var deadline = 0.0
    private var buffer: [SIMD3<Double>] = []
    private var training: [SIMD3<Double>] = []
    private var started = Date.now
    private var lastLive = Date.distantPast
    private var data: WatchData?
    private var saved: [SIMD3<Double>] {
        (UserDefaults.standard.array(forKey: "prayerCalibrationV2") as? [[Double]] ?? [])
            .filter { $0.count == 3 }.map { SIMD3($0) }
    }
    var calibrated: Bool { saved.count == 5 }

    @Published private(set) var sequence: WatchPrayerSequence?
    @Published private(set) var active = false
    @Published private(set) var calibrating = false
    @Published private(set) var message = ""
    @Published private(set) var last: WatchPrayerReport?
    @Published private(set) var prayer: String?
    @Published private(set) var kind = ""
    @Published private(set) var target = 0
    @Published var count = UserDefaults.standard.integer(forKey: "count") {
        didSet { UserDefaults.standard.set(count, forKey: "count") }
    }

    func beginTraining() { begin(train: true) }

    func begin(_ prayer: String?, kind: String, target: Int, data: WatchData) {
        guard calibrated else { message = "Calibrate first"; return }
        self.prayer = prayer
        self.kind = kind
        self.target = target
        self.data = data
        started = .now
        lastLive = .distantPast
        begin(train: false)
    }

    private func begin(train: Bool) {
        guard !active else { return }
        guard motion.isAccelerometerAvailable else { message = "Motion unavailable"; return }
        calibrating = train
        training = []
        buffer = []
        deadline = 0
        sequence = train ? nil : WatchPrayerSequence(poses: saved)
        message = train ? "Hold Qiyam" : "Qiyam"
        active = true
        let session = WKExtendedRuntimeSession()
        runtime = session
        session.delegate = self
        session.start()
        motion.accelerometerUpdateInterval = 0.05
        motion.startAccelerometerUpdates(to: .main) { [weak self, weak session] sample, _ in
            guard let self, self.active, self.runtime === session else { return }
            guard let sample else { self.stop("Check motion access", interrupted: true); return }
            let a = sample.acceleration
            let vector = SIMD3(a.x, a.y, a.z)
            let length = sqrt(WatchPrayerSequence.dot(vector, vector))
            let steady = abs(length - 1) < 0.13 ? vector / length : nil
            if self.calibrating {
                self.calibrate(steady, at: sample.timestamp)
            } else if var tracker = self.sequence {
                let previous = tracker.rakats
                tracker.sample(steady, at: sample.timestamp)
                if tracker.rakats > previous {
                    self.count += 1
                    WKInterfaceDevice.current().play(.click)
                }
                if self.sequence?.cue != tracker.cue { self.message = tracker.cue }
                self.sequence = tracker
                if Date.now.timeIntervalSince(self.lastLive) >= 2 { self.publish(active: true) }
            }
        }
    }

    private func calibrate(_ vector: SIMD3<Double>?, at time: Double) {
        if deadline == 0 { deadline = time + 6 }
        message = "Hold \(WatchPrayerSequence.calibration[training.count]) · \(max(0, Int(ceil(deadline - time))))s"
        if time >= deadline - 1.1, let vector { buffer.append(vector) }
        guard time >= deadline else { return }
        let average = buffer.reduce(SIMD3<Double>.zero, +) / Double(max(buffer.count, 1))
        let length = sqrt(WatchPrayerSequence.dot(average, average))
        guard buffer.count >= 12, length > 0.97 else { stop("Unsteady · retry"); return }
        let normalized = average / length
        for (index, previous) in training.enumerated() {
            let bothStanding = index == 0 && training.count == 2
            if !bothStanding && WatchPrayerSequence.dot(normalized, previous) >= 0.96 {
                stop("Poses too alike · retry")
                return
            }
        }
        training.append(normalized)
        buffer = []
        deadline = time + 6
        WKInterfaceDevice.current().play(.click)
        if training.count == 5 {
            UserDefaults.standard.set(training.map { [$0.x, $0.y, $0.z] }, forKey: "prayerCalibrationV2")
            stop("Calibrated")
        }
    }

    private func publish(active: Bool) {
        guard let sequence, let data else { return }
        lastLive = .now
        var payload: [String: Any] = [
            "active": active, "start": Int(started.timeIntervalSince1970 * 1_000),
            "updated": lastLive.timeIntervalSince1970 * 1_000, "name": kind, "manual": true,
            "rakats": sequence.rakats, "bows": sequence.bows, "sujood": sequence.sujood
        ]
        if let prayer { payload["prayer"] = prayer }
        data.sendLive(payload)
    }

    func stop(_ reason: String = "Review estimate", interrupted: Bool = false) {
        guard active else { return }
        if !calibrating, let sequence, sequence.bows > 0 {
            let report = WatchPrayerReport(start: started.timeIntervalSince1970 * 1_000,
                seconds: max(0, Int(Date.now.timeIntervalSince(started))), name: kind, prayer: prayer,
                rakats: sequence.rakats, bows: sequence.bows, sujood: sequence.sujood,
                qiyam: sequence.qiyam, sitting: sequence.sitting,
                uncertainRakats: sequence.uncertain + (sequence.incomplete ? 1 : 0),
                interrupted: interrupted, positions: sequence.durations, steps: sequence.steps)
            last = report
            data?.save(report)
            publish(active: false)
        }
        motion.stopAccelerometerUpdates()
        let session = runtime
        runtime = nil
        if session?.state == .running { session?.invalidate() }
        calibrating = false
        active = false
        message = reason
    }

    func extendedRuntimeSessionDidStart(_ session: WKExtendedRuntimeSession) {
        if runtime !== session { session.invalidate() }
    }

    func extendedRuntimeSessionWillExpire(_ session: WKExtendedRuntimeSession) {
        if runtime === session { stop("Time up · review", interrupted: true) }
    }

    func extendedRuntimeSession(_ session: WKExtendedRuntimeSession,
                                didInvalidateWith reason: WKExtendedRuntimeSessionInvalidationReason, error: Error?) {
        if runtime === session { stop("Paused · review", interrupted: true) }
    }
}
