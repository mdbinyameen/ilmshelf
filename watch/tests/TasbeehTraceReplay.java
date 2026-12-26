package app.nur.watch;

import java.io.*;
import java.nio.file.*;
import java.util.*;

/** Replays the live linear-acceleration detector and compares pulses with hand-marked counts. */
final class TasbeehTraceReplay {
    public static void main(String[] args) throws IOException {
        if (args.length != 1 && args.length != 3)
            throw new IllegalArgumentException("Usage: TasbeehTraceReplay trace.csv [threshold maximum]");
        try (BufferedReader reader = Files.newBufferedReader(Path.of(args[0]))) {
            String header = reader.readLine();
            if (header == null || !(header.startsWith("# ilmshelf-tasbeeh-trace,1,") || header.startsWith("# nibras-tasbeeh-trace,1,")))
                throw new IOException("Unknown Tasbeeh trace");
            String[] meta = header.split(",");
            double threshold = Double.parseDouble(args.length == 3 ? args[1] : meta[3]);
            double maximum = Double.parseDouble(args.length == 3 ? args[2] : meta[4]);
            TasbeehMotion.Profile profile = new TasbeehMotion.Profile(threshold, maximum);
            if (!"kind,sensor_ns,x,y,z".equals(reader.readLine())) throw new IOException("Unexpected columns");
            TasbeehMotion detector = new TasbeehMotion(profile);
            TasbeehMotion.GestureStart gesture = new TasbeehMotion.GestureStart();
            List<Double> marks = new ArrayList<>(), pulses = new ArrayList<>();
            TasbeehMotion.Sharp sharp = new TasbeehMotion.Sharp();
            double gyroTime = Double.NEGATIVE_INFINITY, rotation = 0;
            int linear = 0, raw = 0, gyros = 0, starts = 0;
            double firstLinear = 0, lastLinear = 0;
            for (String line; (line = reader.readLine()) != null; ) {
                String[] row = line.split(",");
                double time = Long.parseLong(row[1]) / 1e9;
                switch (row[0]) {
                    case "g":
                        rotation = magnitude(row);
                        gyroTime = time;
                        gyros++;
                        break;
                    case "a":
                        raw++;
                        break;
                    case "l":
                        if (linear++ == 0) firstLinear = time;
                        lastLinear = time;
                        double acceleration = sharp.magnitude(time, Double.parseDouble(row[2]),
                                Double.parseDouble(row[3]), Double.parseDouble(row[4]));
                        double speed = Math.abs(time - gyroTime) < .12 ? rotation : Double.NaN;
                        if (!Double.isFinite(speed) || speed > TasbeehMotion.MAX_ROTATION
                                || acceleration > profile.maximum) gesture.reset();
                        if (profile.valid() && detector.sample(time, acceleration, speed) > 0) {
                            pulses.add(time);
                            if (gesture.tap(time)) starts++;
                        }
                        break;
                    case "m":
                    case "p":
                        marks.add(time);
                        break;
                    default:
                        throw new IOException("Unknown sample type " + row[0]);
                }
            }
            double hz = lastLinear > firstLinear ? (linear - 1) / (lastLinear - firstLinear) : 0;
            System.out.printf(Locale.ROOT, "%s: %d accelerometer, %d gyro, %d linear (%.1f Hz), %d marks%n",
                    meta[2], raw, gyros, linear, hz, marks.size());
            if (!profile.valid() || linear == 0) {
                System.out.println("Unscored: a calibrated profile and linear acceleration are required.");
                return;
            }
            int matched = 0, i = 0, j = 0;
            // A marker can trail an actual contact. Each pulse can match at most one mark.
            while (i < pulses.size() && j < marks.size()) {
                double delay = marks.get(j) - pulses.get(i);
                if (delay > .40) i++;
                else if (delay < -.10) j++;
                else { matched++; i++; j++; }
            }
            int missed = marks.size() - matched, falseCounts = pulses.size() - matched;
            System.out.printf("%d detected pulses, %d missed, %d false, %d double-pinch candidates%n",
                    pulses.size(), missed, falseCounts, starts);
            if (!marks.isEmpty()) System.out.printf(Locale.ROOT, "Per 15 marked: %.2f missed, %.2f false%n",
                    15.0 * missed / marks.size(), 15.0 * falseCounts / marks.size());
        }
    }

    private static double magnitude(String[] row) {
        double x = Double.parseDouble(row[2]), y = Double.parseDouble(row[3]), z = Double.parseDouble(row[4]);
        return Math.sqrt(x*x + y*y + z*z);
    }
}
