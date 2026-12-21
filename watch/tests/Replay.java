package app.nur.watch;
class Replay {
    static final double[] stand={1,0,0}, bow={0,1,0}, down={0,0,1};
    static double t;
    static Pair p;
    static void pose(double[] v,int n){
        for(int i=0;i<n;i++) p.sample(v,t+=.05);
    }
    static void window(double[] v, double[] orientation, int n, boolean noise) {
        for (int i = 0; i < n; i++) {
            p.sample(v, orientation, noise && i % 6 == 4, t += .04);
        }
    }

    static void holdAt(double[] pose, double altitude, int samples) {
        for(int i=0; i<samples; i++) p.sample(pose,null,false,t+=.02,altitude,true);
    }

    static void pressureReplay(double[][] calibration) {
        p = new Pair(calibration,true);
        holdAt(down,98.9,80);
        p.sample(bow,null,true,t+=.02,99.4,true);
        holdAt(stand,100,100);
        assert p.takbir && p.bows == 0;
        for (int i=1;i<=2;i++) {
            holdAt(stand,100,130);
            holdAt(new double[]{.67,.742,0},99.55,65);
            assert p.bows == i : "Altitude-assisted ruku";
            holdAt(stand,100,80);
            holdAt(down,98.9,92);
            assert p.sujood==2*i-2 : "Short sujood";
            holdAt(down,98.9,40);
            holdAt(bow,99.5,67);
            assert p.next().equals("Sit");
            holdAt(bow,99.5,40);
            holdAt(down,98.9,140);
            assert p.rakats==i && p.extraSujood==0;
            holdAt(bow,99.5,80);
        }
        for (double duration:p.seconds) assert duration>0;
        System.out.println("Passed wrist raise, pressure-assisted bows, dwell and position times");
    }

    static void variableMotion(double[][] poses) {
        p = new Pair(poses);
        double[] downOrientation = {1, 0, 0, 0};
        double[] seatedOrientation = {Math.cos(Math.PI/9), 0, 0, Math.sin(Math.PI/9)};
        for (int i = 1; i <= 2; i++) {
            window(stand, null, 16, false);
            window(bow, null, 16, true);
            window(stand, null, 10, false);
            window(down, downOrientation, 17, true);
            // A held prostration cannot complete a pair by itself.
            window(down, downOrientation, 30, false);
            assert p.rakats == i - 1 && p.sujood == 2*i - 1;
            // Wrist rotation can distinguish sitting even if downward tilt looks the same.
            window(down, seatedOrientation, 12, false);
            window(down, seatedOrientation, 20, false);
            assert p.rakats == i - 1 && p.sujood == 2*i - 1;
            // Quaternion sign can change without changing the physical orientation.
            window(down, new double[]{-1, 0, 0, 0}, 17, true);
            assert p.rakats == i && p.bows == i && p.sujood == 2*i;
        }
        System.out.println("Passed intermittent movement noise and same-tilt sitting replay");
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
        pressureReplay(cal.poses);
        variableMotion(cal.poses);
        for (int samples : new int[]{0, 7}) {
            p = new Pair(cal.poses);
            pose(stand,30); pose(bow,20); pose(stand,20);
            pose(down,20); pose(bow,15); pose(down,20);
            pose(stand,30); pose(bow,samples); pose(stand,15);
            pose(down,30); pose(bow,15); pose(down,20);
            assert p.extraSujood == 0 : "False alert after returning to standing";
            if (samples == 0) assert p.bows == 1 : "Sitting counted as a bow";
            if (samples > 0) assert p.rakats == 2 && p.bows == 2 && p.sujood == 4;
        }
        p = new Pair(cal.poses);
        pose(stand,30);pose(down,240);pose(bow,30);
        assert p.bows==0 : "A stale standing pose armed an unrelated bow";
        pose(stand,3000);pose(bow,20);
        assert p.bows==1 : "A long continuous stand must allow the first bow";
        p = new Pair(cal.poses,true);
        for(int i=1;i<=2;i++){
            pose(bow,15);
            assert p.bows==i && p.sujood==2*(i-1);
            pose(stand,20);pose(down,20);
            assert p.sujood==2*i-1;
            pose(bow,16);pose(down,30);
            if(i==1)pose(stand,30);
        }
        pose(bow,20);pose(down,100);
        assert p.extraSujood==1 && p.sujood==5 && p.rakats==2 && p.bows==2;
        pose(stand,20);pose(bow,20);pose(stand,20);pose(down,20);pose(bow,20);pose(down,20);
        assert p.extraSujood==1 && p.sujood==7 && p.rakats==3;
        System.out.println("Passed automatic first bow, extra prostration and recovery");
    }
}
