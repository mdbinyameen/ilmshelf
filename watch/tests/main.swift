import Foundation
var pair = Pair(target:SIMD3<Double>(1,0,0))
var n=0,t=0.0
func pose(_ x:Double,_ len:Int){
 for _ in 0..<len {t+=0.05;if pair.sample(SIMD3(x,sqrt(1-x*x),0),t){n+=1}}
}
pose(1,6);pose(0,40)
for i in 1...4 {pose(0.5,60);pose(1,44);pose(0,23);pose(0.99,48);pose(0,48);precondition(n==i)}
pose(1,60);pose(0,650);pose(1,60);precondition(n==4)
print("watchOS motion replay passed")

var sequence = PrayerSequence(bow: SIMD3(0,1,0), down: Pair(target: SIMD3(0,0,1)))
var completed = 0
for _ in 1...3 {
    for vector in [SIMD3<Double>(0,1,0), SIMD3(1,0,0), SIMD3(0,0,1), SIMD3(1,0,0), SIMD3(0,0,1)] {
        for _ in 0..<28 {
            t += 0.05
            if sequence.sample(vector,t) { completed += 1 }
        }
    }
}
precondition(sequence.bows == 3 && sequence.sujood == 6 && completed == 3)
var pulse = TapPulse(threshold: 0.2, maximum: 2)
var hits = 0
for i in 0...150 {
    let value = [40,41,60,80,120].contains(i) ? 0.5 : 0.0
    if pulse.sample(value, rotation: i == 80 ? 3.6 : 0, time: Double(i)/50) != nil {
        hits += 1
        let started = pulse.doublePinch(Double(i)/50)
        precondition(started == (hits == 2))
    }
}
precondition(hits == 3)
print("Prayer sequence and Tasbeeh pulse tests passed")


let watchPoses: [SIMD3<Double>] = [
    SIMD3(1, 0, 0), SIMD3(0, 1, 0), SIMD3(0, -1, 0), SIMD3(0, 0, 1), SIMD3(-1, 0, 0)
]
for target in [2, 3, 4] {
    var tracking = WatchPrayerSequence(poses: watchPoses)
    for index in 0..<target {
        for position in [0, 1, 2, 3, 4, 3] {
            for _ in 0..<25 {
                t += 0.05
                tracking.sample(watchPoses[position], at: t)
            }
        }
        precondition(tracking.rakats == index + 1)
        precondition(tracking.sitting == index + 1 + (index > 1 ? 1 : 0))
        if index == target - 1 || index == 1 {
            for _ in 0..<60 {
                t += 0.05
                tracking.sample(watchPoses[4], at: t)
            }
        }
    }
    precondition(tracking.bows == target && tracking.sujood == target * 2)
    precondition(tracking.sitting == target + (target == 2 ? 1 : 2))
    precondition(tracking.durations.allSatisfy { $0 > 0 })
}
// One position is never recognised in the first rakat, so standing up must still move on.
for missing in [3, 4] {
    var tracking = WatchPrayerSequence(poses: watchPoses)
    for rakat in 0..<2 {
        for position in [0, 1, 2, 3, 4, 3] where rakat > 0 || position != missing || missing == 3 && tracking.sujood == 0 {
            for _ in 0..<40 {
                t += 0.05
                tracking.sample(watchPoses[position], at: t)
            }
        }
    }
    precondition(tracking.rakats == 2 && tracking.bows == 2 && tracking.uncertain == 1, "Stuck with \(tracking)")
}
print("Five-position watchOS replay passed for 2, 3 and 4 rakats")
