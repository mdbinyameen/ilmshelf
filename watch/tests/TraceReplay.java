package app.nur.watch;

import java.io.BufferedReader;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Locale;

/** Replays the exported recording through the same counter used on the watch. */
final class TraceReplay {
    public static void main(String[] args) throws IOException {
        if (args.length != 1) throw new IllegalArgumentException("Pass the prayer-trace.csv path");
        try (BufferedReader reader = args[0].endsWith(".gz")
                ? new BufferedReader(new java.io.InputStreamReader(new java.util.zip.GZIPInputStream(Files.newInputStream(Path.of(args[0])))))
                : Files.newBufferedReader(Path.of(args[0]))) {
            String version = reader.readLine();
            boolean legacy = "# nibras-motion-trace,1".equals(version);
            if (!legacy && !MotionTrace.VERSION.equals(version)) throw new IOException("Unknown trace version");
            boolean armed = Boolean.parseBoolean(reader.readLine().split(",")[1]);
            java.util.List<double[]> vectors = new java.util.ArrayList<>();
            double[] drops = new double[Pair.POSE_COUNT];
            String lineHeader = reader.readLine();
            while (lineHeader != null && lineHeader.startsWith("# calibration,")) {
                if (vectors.size() >= Pair.POSE_COUNT) throw new IOException("Too many calibration poses");
                String[] calibration = lineHeader.split(",", -1);
                if (!legacy) drops[vectors.size()] = number(calibration[5]);
                vectors.add(vector(calibration, 2, 3));
                lineHeader = reader.readLine();
            }
            double[][] poses = vectors.toArray(new double[0][]);
            if (poses.length != 3 && poses.length != Pair.POSE_COUNT) throw new IOException("Incomplete calibration");
            double[] heights = legacy ? null : java.util.Arrays.copyOf(drops, poses.length);
            String header = legacy ? MotionTrace.V1_COLUMNS : MotionTrace.COLUMNS;
            if (!header.equals(lineHeader)) throw new IOException("Unexpected columns");
            Pair pair = new Pair(poses, armed, heights);
            double start = Double.NaN;
            int rows = 0, differences = 0;
            for (String line; (line = reader.readLine()) != null; ) {
                String[] row = line.split(",", -1);
                if (row.length != (legacy ? 18 : 23)) throw new IOException("Invalid sample at row " + (rows + poses.length + 4));
                rows++;
                double seconds = Double.parseDouble(row[0]);
                if (Double.isNaN(start)) start = seconds;
                String before = pair.next();
                int phase = pair.phase();
                int uncertain = pair.uncertainRakats;
                int previous = pair.bows + pair.sujood;
                boolean raised = pair.takbir;
                pair.sample(vector(row, 1, 3), vector(row, 4, 4), Boolean.parseBoolean(row[8]),
                        seconds, number(row[9]),
                        Boolean.parseBoolean(row[10]));
                if (phase != pair.phase() || previous != pair.bows + pair.sujood
                        || raised != pair.takbir || uncertain != pair.uncertainRakats) {
                    System.out.printf(Locale.ROOT, "%.3fs  %s → %s  (%d Ruku, %d Sujood, %d rakats, %d uncertain)%n",
                            seconds - start, before, raised != pair.takbir ? "Takbir · " + pair.next() : pair.next(),
                            pair.bows, pair.sujood, pair.rakats, pair.uncertainRakats);
                }
                if (!row[11].equals(before) || !row[12].equals(pair.next())
                        || Integer.parseInt(row[13]) != pair.bows || Integer.parseInt(row[14]) != pair.sujood
                        || Integer.parseInt(row[15]) != pair.rakats || Integer.parseInt(row[16]) != pair.extraSujood
                        || Boolean.parseBoolean(row[17]) != pair.takbir
                        || (!legacy && (Double.compare(number(row[18]), pair.altitudeDrop()) != 0
                        || Integer.parseInt(row[19]) != phase || Integer.parseInt(row[20]) != pair.phase()
                        || !row[21].equals(pair.matchedPose()) || Integer.parseInt(row[22]) != pair.uncertainRakats))) {
                    differences++;
                }
            }
            if (rows == 0) throw new IOException("Trace has no samples");
            System.out.printf("%d samples, %d decisions differ from the watch recording%n", rows, differences);
            System.out.printf("Final: %d Ruku, %d Sujood, %d rakats, %d extra Sujood, %d uncertain%n",
                    pair.bows, pair.sujood, pair.rakats, pair.extraSujood, pair.uncertainAtEnd());
            System.out.printf("Detected positions: %d Qiyam, %d sitting%n", pair.qiyam, pair.sitting);
        }
    }

    private static double number(String value) {
        return value.isEmpty() ? Double.NaN : Double.parseDouble(value);
    }

    private static double[] vector(String[] row, int offset, int size) {
        if (row[offset].isEmpty()) return null;
        double[] vector = new double[size];
        for (int i = 0; i < size; i++) vector[i] = Double.parseDouble(row[offset + i]);
        return vector;
    }
}
