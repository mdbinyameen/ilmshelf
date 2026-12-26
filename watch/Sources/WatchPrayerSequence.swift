import Foundation

struct WatchPrayerSequence {
    static let positions = ["Qiyam", "Ruku", "Iʿtidal", "First sujood", "Jalsah",
                            "Second or extra sujood", "Sitting or rising after sujood"]
    static let calibration = ["Qiyam", "Ruku", "Iʿtidal", "Sujood", "Jalsah"]
    private let poses: [SIMD3<Double>]
    private var phase = 0
    private var candidate: Int?
    private var since = 0.0
    private var lastTime: Double?
    private var lastObserved = false
    private var sittingAfterPair = false
    private(set) var rakats = 0
    private(set) var qiyam = 0
    private(set) var bows = 0
    private(set) var sujood = 0
    private(set) var sitting = 0
    private(set) var uncertain = 0
    /// When each position was recognised, in seconds from the start. Shown only in a problem report.
    private(set) var steps = [String]()
    private var startTime: Double?
    private(set) var durations = [Double](repeating: 0, count: 7)

    /// The position the wearer is in. It stays until the next one is recognised.
    var now: String {
        ["Qiyam", "Qiyam", "Ruku", "Iʿtidal", "First sujood", "Jalsah",
         sittingAfterPair ? (rakats == 1 ? "Jalsah" : "Tashahhud") : "Second sujood"][phase]
    }
    var cue: String {
        if phase == 6 && sittingAfterPair && rakats > 1 { return rakats > 2 ? "Salam" : "Qiyam or Salam" }
        let afterSujood = rakats == 3 ? "Qiyam or Tashahhud" : rakats > 0 && rakats % 2 == 0 ? "Tashahhud" : "Qiyam"
        return ["Qiyam", "Ruku", "Iʿtidal", "First sujood", "Jalsah", "Second sujood", afterSujood][phase]
    }
    var progress: Int { phase == 6 ? 0 : phase }
    var incomplete: Bool { phase >= 2 && phase <= 5 }

    init(poses: [SIMD3<Double>]) { self.poses = poses }

    static func dot(_ a: SIMD3<Double>, _ b: SIMD3<Double>) -> Double {
        let v = a * b
        return v.x + v.y + v.z
    }

    mutating func sample(_ vector: SIMD3<Double>?, at time: Double) {
        let before = phase
        startTime = startTime ?? time
        defer {
            if phase != before, steps.count < 200 { steps.append("\(Int(time - (startTime ?? time)))s \(cue)") }
        }
        let elapsed = lastTime.map { time - $0 } ?? 0
        guard elapsed >= 0 else { return }
        lastTime = time
        if elapsed > 1.5 {
            if incomplete { uncertain += 1 }
            phase = 0
            sittingAfterPair = false
        }
        if elapsed > 0.18 {
            candidate = nil
            lastObserved = false
        }
        guard let vector else { candidate = nil; lastObserved = false; return }
        let scores = poses.map { Self.dot($0, vector) }
        guard let best = scores.indices.max(by: { scores[$0] < scores[$1] }),
              scores[best] >= 0.88 else { candidate = nil; lastObserved = false; return }
        let previousPose = [0, 0, 1, 2, 3, 4, 3][phase]
        let observed = phase == 6 && sittingAfterPair ? 4 : previousPose
        if best == observed {
            let position = phase == 6 && sittingAfterPair ? 6 : [0, 0, 1, 2, 3, 4, 5][phase]
            if lastObserved { durations[position] += elapsed }
            lastObserved = true
        } else {
            lastObserved = false
        }
        // A held second sujood can only exit to sitting or the next Qiyam.
        let expected = [0, 1, 2, 3, 4, 3, 0][phase]
        // Never stay stuck on a position that was not recognised. The order of prayer shows what was passed.
        let stoodUp = (phase == 4 || phase == 5) && (best == 0 || best == 2)
        let wentDown = (phase == 1 && bows > 0 || phase == 2) && best == 3
        let floorLikeSeat = phase == 3 && best == 4
        if stoodUp || wentDown || floorLikeSeat {
            if candidate != best { candidate = best; since = time; return }
            guard time - since >= (floorLikeSeat ? 2 : stoodUp ? 1.5 : 0.8) else { return }
            candidate = nil
            lastObserved = false
            if stoodUp {
                rakats += 1
                uncertain += 1
                qiyam += 1
                sittingAfterPair = false
                phase = 1
            } else {
                sujood += 1
                phase = 4
            }
            return
        }
        let finalSeat = phase == 6 && best == 4 && !sittingAfterPair
        let standingOrRise = (phase == 0 || phase == 2 || phase == 6) && (best == 0 || best == 2)
        guard best == expected || finalSeat || standingOrRise else { candidate = nil; return }
        if candidate != best { candidate = best; since = time; return }
        guard time - since >= (best == 3 ? 0.35 : best == 4 ? 0.15 : 0.24) else { return }
        candidate = nil
        lastObserved = false
        if finalSeat {
            sitting += 1
            sittingAfterPair = true
            durations[6] += time - since
            return
        }
        switch phase {
        case 0, 6: qiyam += 1
        case 1: bows += 1
        case 3: sujood += 1
        case 4: sitting += 1
        case 5: sujood += 1; rakats += 1; sittingAfterPair = false
        default: break
        }
        durations[[0, 1, 2, 3, 4, 5, 0][phase]] += time - since
        phase = phase == 6 ? 1 : phase + 1
    }
}
