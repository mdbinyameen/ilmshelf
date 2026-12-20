package app.nur.watch;
class Replay{
 static Pair p=new Pair();static double t;static int n;
 static void pose(double x,int len){for(int i=0;i<len;i++){t+=0.05;if(p.sample(x,t))n++;}}
 public static void main(String[] args){
 pose(1,6);pose(0,40);
 for(int i=1;i<=4;i++){pose(0.5,60);pose(1,44);pose(0,23);pose(0.99,48);pose(0,48);assert n==i;}
 pose(1,60);pose(0,650);pose(1,60);assert n==4;
 System.out.println("Wear OS motion replay passed");
 }}
