package app.nur.watch;

import android.content.Context;
import android.graphics.*;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import org.json.*;

/** The sky of the phone's Today page on a round face. The rim is the 24 hours, day above the horizon and night below. */
final class Sky {
    private static final int SIZE = 454;
    /** How far the scene is darkened: a little behind a few large words, more behind text to read. */
    static final int GLANCE = 0x8c0b0e20, READ = 0xc80b0e20;
    private static final int[] SCENES = {
            R.drawable.sky_dawn, R.drawable.sky_summit, R.drawable.sky_path, R.drawable.sky_qibla, R.drawable.sky_moonless };

    /** The start of each prayer today. One that is over may be missing after a sync, so its next one stands in. 0 is unknown. */
    static long[] times(Context context) {
        long[] times = new long[5];
        LocalDate today = LocalDate.now();
        try {
            JSONArray plan = new JSONArray(Plan.store(context).getString("plan", "[]"));
            for (int i = 0; i < plan.length(); i++) {
                JSONObject row = plan.getJSONObject(i);
                int prayer = index(row.optString("name"));
                long at = row.optLong("startsAt", row.optLong("at"));
                if (prayer >= 0 && times[prayer] == 0
                        && !Instant.ofEpochMilli(at).atZone(ZoneId.systemDefault()).toLocalDate().isBefore(today)) times[prayer] = at;
            }
        } catch (JSONException ignored) { }
        return times;
    }

    static int index(String name) {
        for (int i = 0; i < Reports.PRAYERS.length; i++) if (Reports.PRAYERS[i].equals(name)) return i;
        return -1;
    }

    /** The scene of the hour: the current prayer's, or the bright one between sunrise and Dhuhr. */
    static int scene(Context context) {
        JSONObject now = Plan.currentPrayer(context);
        if (now != null) return index(now.optString("name"));
        if (Plan.next(context) != null) return 1;
        int hour = LocalTime.now().getHour();
        return hour < 5 || hour >= 20 ? 4 : hour < 8 ? 0 : hour < 15 ? 1 : hour < 18 ? 2 : 3;
    }

    /** Where a moment stands on the ring. The horizon is always level: sunrise at its left end, Maghrib at its right, day above and night below. */
    private static float angle(long at, long sunrise, long sunset) {
        float day = clockwise(sunrise, sunset), since = clockwise(sunrise, at);
        return since < day ? 180 + 180 * since / day : 180 * (since - day) / (DAY - day);
    }

    private static final float DAY = 86_400_000f;

    /** Milliseconds from one time of day to the next time the other comes round. */
    private static float clockwise(long from, long to) { return Math.floorMod(to - from, (long) DAY); }

    private static long sunrise(Context context) {
        JSONObject fajr = null;
        try {
            JSONArray plan = new JSONArray(Plan.store(context).getString("plan", "[]"));
            for (int i = 0; i < plan.length() && fajr == null; i++)
                if ("Fajr".equals(plan.getJSONObject(i).optString("name")) && plan.getJSONObject(i).optLong("endsAt") > System.currentTimeMillis() - (long) DAY)
                    fajr = plan.getJSONObject(i);
        } catch (JSONException ignored) { }
        return fajr == null ? 0 : fajr.optLong("endsAt");
    }

    /** The next moonrise and the next moonset, or 0 when the phone has not sent them. */
    static long[] moon(Context context) {
        long[] turns = new long[2];
        long now = System.currentTimeMillis();
        try {
            JSONArray plan = new JSONArray(Plan.store(context).getString("plan", "[]"));
            for (int i = 0; i < plan.length() && (turns[0] == 0 || turns[1] == 0); i++) {
                JSONArray moon = plan.getJSONObject(i).optJSONArray("moon");
                for (int k = 0; moon != null && k < moon.length(); k++) {
                    int which = moon.getJSONArray(k).getInt(1) == 1 ? 0 : 1;
                    if (moon.getJSONArray(k).getLong(0) > now && turns[which] == 0) turns[which] = moon.getJSONArray(k).getLong(0);
                }
            }
        } catch (JSONException ignored) { }
        return turns;
    }

    /** The age of the moon: 0 new, 0.5 full. The same low-precision formula as moon.js on the phone. */
    static double moonPart(long at) {
        double t = (at / 86400000d - 10957.5) / 36525;
        double part = 218.32 + 481267.881 * t + 6.29 * sin(135 + 477198.87 * t) - 1.27 * sin(259.3 - 413335.36 * t)
                + 0.66 * sin(235.7 + 890534.22 * t) + 0.21 * sin(269.9 + 954397.74 * t) - 0.19 * sin(357.5 + 35999.05 * t) - 0.11 * sin(186.5 + 966404.03 * t)
                - (280.46 + 36000.77 * t + 1.915 * sin(357.53 + 35999.05 * t) + 0.02 * sin(715.06 + 71998.1 * t));
        return ((part % 360) + 360) % 360 / 360;
    }

    private static double sin(double degrees) { return Math.sin(Math.toRadians(degrees)); }

    static String clock(Context context, long at) {
        return android.text.format.DateFormat.format(android.text.format.DateFormat.is24HourFormat(context) ? "H:mm" : "h:mm", new java.util.Date(at)).toString();
    }

    /** The scene, dark enough for text. */
    private static Bitmap picture(Context context, int shade) {
        Bitmap picture = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888);
        Canvas canvas = new Canvas(picture);
        canvas.drawBitmap(BitmapFactory.decodeResource(context.getResources(), SCENES[scene(context)]), null,
                new RectF(0, 0, SIZE, SIZE), new Paint(Paint.FILTER_BITMAP_FLAG));
        canvas.drawColor(shade);
        return picture;
    }

    /** Draws the day around the edge when the prayer times are known. With labels it also has the horizon and every time. */
    private static Bitmap rim(Context context, Bitmap picture, boolean labels) {
        long[] times = times(context);
        long sunrise = sunrise(context), sunset = times[3];
        if (times[0] == 0 || times[4] == 0 || sunrise == 0) return picture;
        Canvas canvas = new Canvas(picture);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setTypeface(context.getResources().getFont(R.font.figtree));
        RectF ring = new RectF(16, 16, SIZE - 16, SIZE - 16);
        float middle = SIZE / 2f;
        if (labels) {
            paint.setColor(0x59060818);
            canvas.drawRect(0, middle, SIZE, SIZE, paint);
            paint.setStrokeWidth(2);
            paint.setColor(0x99ffffff);
            canvas.drawLine(16, middle, SIZE - 16, middle, paint);
        }
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeCap(Paint.Cap.ROUND);
        paint.setStrokeWidth(5);
        paint.setColor(0x4dffffff);
        canvas.drawOval(ring, paint);
        JSONObject current = Plan.currentPrayer(context);
        int now = current == null ? -1 : index(current.optString("name"));
        if (now >= 0) {
            float from = angle(current.optLong("startsAt"), sunrise, sunset), to = angle(current.optLong("endsAt"), sunrise, sunset);
            paint.setStrokeWidth(8);
            paint.setColor(NibrasTile.BRASS);
            canvas.drawArc(ring, from, (to - from + 360) % 360, false, paint);
        }
        paint.setStyle(Paint.Style.FILL);
        for (int i = 0; i < 5; i++) dot(canvas, paint, ring, angle(times[i], sunrise, sunset), i == now ? 10 : 7, i == now ? NibrasTile.BRASS : Color.WHITE);
        dot(canvas, paint, ring, 180, 7, 0xffffb35c);

        long clock = System.currentTimeMillis();
        long[] moon = moon(context);
        for (int which = 0; which < 2; which++) if (moon[which] > 0 && moon[which] - clock < DAY) {
            double turn = Math.toRadians(angle(moon[which], sunrise, sunset));
            triangle(canvas, paint, middle + 190 * (float) Math.cos(turn), middle + 190 * (float) Math.sin(turn), which == 0);
        }
        float here = angle(clock, sunrise, sunset);
        boolean day = here >= 180, moonUp = moon[1] > 0 && (moon[0] == 0 || moon[1] < moon[0]);
        if (day) {
            dot(canvas, paint, ring, here, 21, 0x40ffc45a);
            dot(canvas, paint, ring, here, 13, 0xffffd56e);
        } else if (moonUp) moonFace(canvas, paint, ring, here, moonPart(clock));
        else {
            dot(canvas, paint, ring, here, 17, 0x38dfe3ff);
            dot(canvas, paint, ring, here, 8, 0xffdfe3ff);
        }
        if (!labels) return picture;

        // The two ends of the horizon hold two labels each: one above it and one below.
        label(canvas, paint, "Sunrise", clock(context, sunrise), 34, middle - 46, Paint.Align.LEFT, 0xffffc98a);
        label(canvas, paint, "Maghrib", clock(context, times[3]), SIZE - 34, middle - 46, Paint.Align.RIGHT, now == 3 ? NibrasTile.BRASS : NibrasTile.CREAM);
        for (int i : new int[] { 0, 1, 2, 4 }) {
            double turn = Math.toRadians(angle(times[i], sunrise, sunset));
            float x = middle + 163 * (float) Math.cos(turn), y = middle + 163 * (float) Math.sin(turn);
            // Close to the horizon, a night label moves down so that it never touches the line.
            if (i == 0 || i == 4) y = Math.max(y, middle + 46);
            label(canvas, paint, Reports.PRAYERS[i], clock(context, times[i]), x, y - 14, Paint.Align.CENTER, i == now ? NibrasTile.BRASS : NibrasTile.CREAM);
        }
        return picture;
    }

    private static void label(Canvas canvas, Paint paint, String name, String time, float x, float y, Paint.Align align, int color) {
        paint.setTextAlign(align);
        paint.setColor(color);
        paint.setTextSize(18);
        canvas.drawText(name, x, y + 4, paint);
        paint.setTextSize(24);
        canvas.drawText(time, x, y + 28, paint);
        paint.setTextAlign(Paint.Align.LEFT);
    }

    /** Points up for moonrise and down for moonset. */
    private static void triangle(Canvas canvas, Paint paint, float x, float y, boolean up) {
        Path path = new Path();
        float side = up ? 7 : -7;
        path.moveTo(x, y - side);
        path.lineTo(x + 8, y + side);
        path.lineTo(x - 8, y + side);
        path.close();
        paint.setColor(0xffc9d6ff);
        canvas.drawPath(path, paint);
    }

    /** The moon with its lit part, as seen from the north. */
    private static void moonFace(Canvas canvas, Paint paint, RectF ring, float angle, double part) {
        double turn = Math.toRadians(angle);
        float x = ring.centerX() + (ring.width() / 2 - 3) * (float) Math.cos(turn), y = ring.centerY() + (ring.width() / 2 - 3) * (float) Math.sin(turn), r = 15;
        paint.setColor(0x38dfe3ff);
        canvas.drawCircle(x, y, 20, paint);
        paint.setColor(0xff3a4060);
        canvas.drawCircle(x, y, r, paint);
        paint.setColor(0xffeef0ff);
        float width = (float) Math.abs(Math.cos(2 * Math.PI * part)) * r;
        boolean waxing = part < .5, crescent = part < .25 || part > .75;
        Path lit = new Path(), middle = new Path();
        lit.addArc(new RectF(x - r, y - r, x + r, y + r), waxing ? -90 : 90, 180);
        lit.close();
        middle.addOval(new RectF(x - width, y - r, x + width, y + r), Path.Direction.CW);
        lit.op(middle, crescent ? Path.Op.DIFFERENCE : Path.Op.UNION);
        canvas.drawPath(lit, paint);
    }

    /** Moonrise and moonset in words, in the order they come, or nothing. */
    static String moonWords(Context context) {
        long[] moon = moon(context);
        if (moon[0] == 0 || moon[1] == 0) return "";
        String rise = "\u25b2 " + clock(context, moon[0]), set = "\u25bc " + clock(context, moon[1]);
        return moon[0] < moon[1] ? "Moon " + rise + "  " + set : "Moon " + set + "  " + rise;
    }

    /** Puts the sky behind a scrolling screen. It stays still while the content moves. */
    static void behind(android.view.View view, int shade) {
        view.setBackground(new android.graphics.drawable.BitmapDrawable(view.getResources(), picture(view.getContext(), shade)));
    }

    static void rimBehind(android.view.View view) {
        view.setBackground(new android.graphics.drawable.BitmapDrawable(view.getResources(),
                rim(view.getContext(), Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888), true)));
    }

    static void roundButton(android.widget.Button button) {
        android.graphics.drawable.GradientDrawable shape = new android.graphics.drawable.GradientDrawable();
        shape.setColor(0xd92b3052);
        float density = button.getResources().getDisplayMetrics().density;
        shape.setCornerRadius(22 * density);
        // The gap keeps buttons apart while each stays 48 high to the finger.
        button.setBackground(new android.graphics.drawable.InsetDrawable(new android.graphics.drawable.RippleDrawable(
                android.content.res.ColorStateList.valueOf(0x35ffffff), shape, null), 0, Math.round(2 * density), 0, Math.round(2 * density)));
        button.setStateListAnimator(null);
    }

    private static void dot(Canvas canvas, Paint paint, RectF ring, float angle, float radius, int color) {
        double turn = Math.toRadians(angle);
        paint.setColor(color);
        // A large dot moves inwards so that the edge of the watch never cuts it.
        float way = ring.width() / 2 - Math.max(0, radius - 13) / 2;
        canvas.drawCircle(ring.centerX() + way * (float) Math.cos(turn), ring.centerY() + way * (float) Math.sin(turn), radius, paint);
    }

    static byte[] file(Context context, boolean labels) {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        rim(context, picture(context, GLANCE), labels).compress(Bitmap.CompressFormat.JPEG, 88, out);
        return out.toByteArray();
    }

    /** Changes whenever the picture would: every ten minutes, with each prayer and with new times. */
    static String version(Context context) {
        JSONObject current = Plan.currentPrayer(context);
        return System.currentTimeMillis() / 600_000 + "-" + scene(context) + (current == null ? "" : current.optString("name")) + "-" + java.util.Arrays.hashCode(times(context)) + "-" + java.util.Arrays.hashCode(moon(context))
                + android.text.format.DateFormat.is24HourFormat(context);
    }
}
