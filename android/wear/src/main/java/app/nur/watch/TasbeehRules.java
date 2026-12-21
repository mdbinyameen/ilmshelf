package app.nur.watch;

final class TasbeehRules {
    static final long IDLE_MS = 120_000;
    static int size(int saved) { return saved == 34 || saved == 100 ? saved : 33; }
    static int step(int total, int size) { return total == 0 ? 0 : (total - 1) % size + 1; }
    static boolean detected(boolean takbir, int bows) { return takbir || bows > 0; }
}
