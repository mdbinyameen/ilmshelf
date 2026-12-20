package app.nur.watch;
final class Pair {
    boolean inside;
    double first=-1, since=-1, previous=-1;
    boolean sample(double dot, double t) {
        if(previous>=0 && t-previous>1.5){first=since=-1;inside=false;}
        previous=t;
        if(t-first>30) first=-1;
        if(!(inside ? dot<0.80 : dot>0.94)){since=-1;return false;}
        if(since<0) since=t;
        if(t-since<(inside ? 0.45 : 0.8)) return false;
        since=-1;
        inside=!inside;
        if(!inside) return false;
        if(first>=0 && t-first>=2){first=-1;return true;}
        first=t;
        return false;
    }
}
