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
