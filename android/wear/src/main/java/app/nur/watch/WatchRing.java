package app.nur.watch;

import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Paint;
import android.graphics.RectF;
import android.view.View;

final class WatchRing extends View {
    private final Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
    private final RectF bounds = new RectF();
    private int segments;
    private float fraction;
    private boolean[] loggedPrayers;
    private static final int[] PRAYER_COLORS = {
            0xffeac193, 0xffdf9c82, 0xffc6decf, 0xffc4b3d0, 0xff9ebfc9
    };

    static int prayerColor(int index) {
        return PRAYER_COLORS[index];
    }

    WatchRing(Context context, int segments) {
        super(context);
        this.segments = segments;
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(5 * getResources().getDisplayMetrics().density);
        paint.setStrokeCap(Paint.Cap.ROUND);
        setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_NO);
    }

    void setProgress(int value, int max) {
        setProgress(value, max, segments);
    }

    void setProgress(int value, int max, int segments) {
        float next = Math.max(0, Math.min(1, (float) value / Math.max(1, max)));
        if (fraction == next && this.segments == segments) return;
        this.segments = segments;
        fraction = next;
        invalidate();
    }

    private int currentPrayer = -1;

    void showDailyPrayers(boolean[] logged, int current) {
        loggedPrayers = logged;
        currentPrayer = current;
        invalidate();
    }

    @Override protected void onDraw(Canvas canvas) {
        super.onDraw(canvas);
        float centerX = getWidth() / 2f;
        float centerY = getHeight() / 2f;
        float radius = Math.min(centerX, centerY) - 2 * paint.getStrokeWidth();
        if (radius <= 0) return;
        if (loggedPrayers != null) {
            drawDailyPrayers(canvas, centerX, centerY, radius + paint.getStrokeWidth());
            return;
        }
        bounds.set(centerX - radius, centerY - radius, centerX + radius, centerY + radius);
        float slice = 360f / segments;
        float gap = segments > 1 ? 9f : 0f;
        for (int i = 0; i < segments; i++) {
            float start = -90 + i * slice + gap / 2;
            float sweep = slice - gap;
            paint.setColor(NibrasTile.TRACK);
            canvas.drawArc(bounds, start, sweep, false, paint);
            float progress = Math.min(1, fraction * segments - i);
            if (progress > 0) {
                paint.setColor(segments == 6 && i < 3 ? NibrasTile.BRASS : NibrasTile.COPPER);
                canvas.drawArc(bounds, start, progress * sweep, false, paint);
            }
        }
    }

    /** One arc per prayer, clockwise from Fajr at the top. */
    private void drawDailyPrayers(Canvas canvas, float centerX, float centerY, float radius) {
        bounds.set(centerX - radius, centerY - radius, centerX + radius, centerY + radius);
        float slice = 360f / loggedPrayers.length;
        float stroke = paint.getStrokeWidth();
        for (int i = 0; i < loggedPrayers.length; i++) {
            float start = -90 + i * slice + 5;
            paint.setStrokeWidth(i == currentPrayer ? stroke * 1.5f : stroke);
            paint.setColor(loggedPrayers[i] ? prayerColor(i) : NibrasTile.TRACK);
            canvas.drawArc(bounds, start, slice - 10, false, paint);
            if (i == currentPrayer && !loggedPrayers[i]) {
                paint.setStrokeWidth(stroke * .5f);
                paint.setColor(prayerColor(i));
                canvas.drawArc(bounds, start, slice - 10, false, paint);
            }
        }
        paint.setStrokeWidth(stroke);
    }
}
