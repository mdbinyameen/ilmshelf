package app.nur.watch;
class Replay {
    static final double[] stand={1,0,0}, bow={0,1,0}, down={0,0,1};
    static double t;
    static Pair p;
    static void pose(double[] v,int n){
        for(int i=0;i<n;i++) p.sample(v,t+=.05);
    }
    public static void main(String[] args){
        Calibration cal=new Calibration(0);
        while(cal.step<3 && t<22){
            cal.sample(new double[][]{stand,bow,down}[cal.step],t+=.05);
            assert cal.error==null;
        }
        assert cal.step==3;
        assert !Pair.distinct(new double[][]{stand,stand,down});
        p=new Pair(cal.poses);
        pose(stand,40);pose(down,40);pose(stand,40);
        assert p.sujood==0;
        for(int i=1;i<=2;i++){
            pose(stand,30);pose(bow,30);pose(stand,9);
            pose(new double[]{.4,0,.9165},16);
            pose(bow,9);pose(down,80);
            assert p.rakats==i && p.bows==i && p.sujood==2*i;
        }
        System.out.println(p.bows+" bows, "+p.sujood+" sujood, "+p.rakats+" rakats");
        pose(stand,40);pose(bow,30);pose(stand,20);pose(down,200);
        pose(stand,10);pose(down,4);pose(stand,20);
        assert p.rakats==2;
        t+=5;pose(down,80);
        assert p.rakats==2;
        System.out.println("Held pose, brief motion and dropped signal passed");
    }
}
