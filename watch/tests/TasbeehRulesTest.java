package app.nur.watch;

public class TasbeehRulesTest {
    public static void main(String[] args) {
        assert TasbeehRules.size(15) == 33;
        for (int n : new int[]{33,34,100}) {
            assert TasbeehRules.size(n) == n;
            assert TasbeehRules.step(0,n) == 0;
            assert TasbeehRules.step(n,n) == n;
            assert TasbeehRules.step(n+1,n) == 1;
        }
        assert !TasbeehRules.detected(false,0);
        assert TasbeehRules.detected(true,0);
        assert TasbeehRules.detected(false,1);
        assert TasbeehRules.IDLE_MS == 120000;
    }
}
