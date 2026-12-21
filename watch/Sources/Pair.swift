import Foundation

// Unit gravity vectors. Only count settled poses with a clear exit between them.
struct Pair {
    var target: SIMD3<Double>
    var inside = false
    var first: Double?
    var since: Double?
    var previous: Double?
    mutating func sample(_ v: SIMD3<Double>, _ t: Double) -> Bool {
        if let p = previous, t-p > 1.5 { first = nil; since = nil; inside = false }
        previous = t
        if let f = first, t-f > 30 { first = nil }
        let d = target*v
        let dot = d.x+d.y+d.z
        guard inside ? dot < 0.80 : dot > 0.94 else { since = nil; return false }
        if since == nil { since = t }
        guard t - (since ?? t) >= (inside ? 0.45 : 0.8) else { return false }
        since = nil
        inside.toggle()
        guard inside else { return false }
        if let f = first, t-f >= 2 { first = nil; return true }
        first = t
        return false
    }
}

struct PrayerSequence {
    var bow: SIMD3<Double>
    var down: Pair
    var waiting = true
    var bowSince: Double?
    var bows = 0
    var sujood = 0
    var previous: Double?
    mutating func sample(_ v: SIMD3<Double>, _ t: Double) -> Bool {
        if let previous, t-previous > 1.5 { waiting = true; bowSince = nil }
        previous = t
        let s = v * bow
        if s.x+s.y+s.z > 0.94 {
            if bowSince == nil { bowSince = t }
            if t-(bowSince ?? t) >= 0.45 && (waiting || down.first != nil) {
                bows += 1
                waiting = false
                down = Pair(target: down.target)
            }
        } else { bowSince = nil }
        guard !waiting else { return false }
        let wasInside = down.inside
        let complete = down.sample(v,t)
        if !wasInside && down.inside { sujood += 1 }
        if complete { waiting = true; bowSince = nil }
        return complete
    }
}

struct TapPulse {
    var threshold: Double
    var maximum: Double
    private var start: Double?
    private var peak = 0.0
    private var quiet = false
    private var blocked = 0.0
    private var previous = -Double.infinity
    private var firstPinch: Double?

    init(threshold: Double, maximum: Double) {
        self.threshold = threshold
        self.maximum = maximum
    }

    mutating func suppress(_ time: Double) {
        blocked = time + 0.42
        start = nil
        quiet = false
        firstPinch = nil
    }

    mutating func doublePinch(_ time: Double) -> Bool {
        if let firstPinch, time - firstPinch <= 0.8 {
            self.firstPinch = nil
            return true
        }
        firstPinch = time
        return false
    }

    mutating func sample(_ value: Double, rotation: Double, time: Double) -> Double? {
        guard time > previous else { return nil }
        if time - previous > 0.1 || rotation > 1.7 || value > maximum { suppress(time) }
        previous = time
        guard time >= blocked else { return nil }
        if value < threshold * 0.55 {
            defer { start = nil; quiet = true }
            if let start, time - start <= 0.16 {
                blocked = time + 0.24
                return peak
            }
        } else if let start {
            peak = max(peak, value)
            if time - start > 0.16 { self.start = nil; quiet = false }
        } else if quiet && value >= threshold {
            start = time
            peak = value
            quiet = false
        }
        return nil
    }
}
