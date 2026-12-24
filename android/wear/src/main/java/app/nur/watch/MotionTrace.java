package app.nur.watch;

import java.io.BufferedWriter;
import java.io.File;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.StandardCopyOption;

/** Saves the exact inputs to Pair for replay, along with its decisions. */
final class MotionTrace {
    static final String FILE_NAME = "prayer-trace.csv";
    static final String VERSION = "# ilmshelf-motion-trace,2";
    static final String V1_COLUMNS = "sensor_seconds,gravity_x,gravity_y,gravity_z,"
            + "rotation_w,rotation_x,rotation_y,rotation_z,moving,altitude_m,passive,"
            + "next_before,next_after,bows,sujood,rakats,extra_sujood,takbir";

    static final String COLUMNS = V1_COLUMNS + ",altitude_drop_m,phase_before,phase_after,matched_pose,uncertain_rakats";

    private final File destination, pending;
    private final BufferedWriter writer;
    private final StringBuilder row = new StringBuilder(256);
    private int samples;

    MotionTrace(File directory, Pair pair) throws IOException {
        destination = new File(directory, FILE_NAME);
        pending = new File(directory, FILE_NAME + ".tmp");
        writer = Files.newBufferedWriter(pending.toPath());
        try {
            writer.write(VERSION + "\n# armed," + pair.armed() + "\n");
            String[] names = {"stand", "bow", "sujood", "jalsah", "arms_down"};
            double[][] poses = pair.calibratedPoses();
            for (int i = 0; i < poses.length; i++) {
                row.setLength(0);
                row.append("# calibration,").append(names[i]);
                vector(poses[i], 3);
                row.append(',');
                if (Double.isFinite(pair.heightDrop(i))) row.append(pair.heightDrop(i));
                writer.write(row.toString());
                writer.newLine();
            }
            writer.write(COLUMNS);
            writer.newLine();
        } catch (IOException failure) {
            discard();
            throw failure;
        }
    }

    private void vector(double[] values, int width) {
        for (int i = 0; i < width; i++) {
            row.append(',');
            if (values != null) row.append(values[i]);
        }
    }

    void sample(double[] gravity, double[] rotation, boolean moving, double time,
                double altitude, boolean passive, String before, int phaseBefore, Pair pair) throws IOException {
        row.setLength(0);
        row.append(time);
        vector(gravity, 3);
        vector(rotation, 4);
        row.append(',').append(moving).append(',');
        if (Double.isFinite(altitude)) row.append(altitude);
        row.append(',').append(passive).append(',').append(before).append(',').append(pair.next())
                .append(',').append(pair.bows).append(',').append(pair.sujood)
                .append(',').append(pair.rakats).append(',').append(pair.extraSujood).append(',').append(pair.takbir)
                .append(',');
        if (Double.isFinite(pair.altitudeDrop())) row.append(pair.altitudeDrop());
        row.append(',').append(phaseBefore).append(',').append(pair.phase())
                .append(',').append(pair.matchedPose()).append(',').append(pair.uncertainRakats);
        writer.write(row.toString());
        writer.newLine();
        samples++;
    }

    void save() throws IOException {
        if (samples == 0) throw new IOException("No samples captured");
        writer.close();
        Files.move(pending.toPath(), destination.toPath(), StandardCopyOption.ATOMIC_MOVE,
                StandardCopyOption.REPLACE_EXISTING);
    }

    void discard() {
        try {
            writer.close();
        } catch (IOException ignored) { }
        try {
            Files.deleteIfExists(pending.toPath());
        } catch (IOException ignored) { }
    }
}
