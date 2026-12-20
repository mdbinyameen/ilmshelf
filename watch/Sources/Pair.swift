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
