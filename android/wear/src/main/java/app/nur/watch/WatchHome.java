package app.nur.watch;

import android.app.Activity;
import android.content.Intent;
import android.content.res.ColorStateList;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.RippleDrawable;
import android.os.Bundle;
import android.view.Gravity;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;

public class WatchHome extends Activity {
    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        ScrollView scroll = new ScrollView(this);
        scroll.setBackgroundColor(NibrasTile.INK);
        scroll.setFillViewport(true);
        scroll.setVerticalScrollBarEnabled(false);

        LinearLayout home = new LinearLayout(this);
        home.setOrientation(LinearLayout.VERTICAL);
        home.setGravity(Gravity.CENTER);
        home.setPadding(0, dp(26), 0, dp(26));
        scroll.addView(home);

        TextView heading = new TextView(this);
        heading.setText("IlmShelf");
        heading.setTextSize(17);
        heading.setTextColor(NibrasTile.BRASS);
        heading.setTypeface(getResources().getFont(R.font.dm_sans));
        heading.setGravity(Gravity.CENTER);
        heading.setAccessibilityHeading(true);
        heading.setPadding(0, 0, 0, dp(8));
        home.addView(heading);

        int width = Math.round(getResources().getConfiguration().screenWidthDp * .36f);
        LinearLayout top = shortcutRow(home);
        shortcut(top, "Prayer", R.drawable.ic_tile_prayer, NibrasTile.COPPER, width,
                new Intent(this, Counter.class));
        shortcut(top, "Tasbeeh", R.drawable.ic_tile_tasbeeh, NibrasTile.TRACK, width,
                new Intent(this, Tasbeeh.class));
        LinearLayout bottom = shortcutRow(home);
        shortcut(bottom, "Daily Ayah", R.drawable.ic_tile_ayah, NibrasTile.OLIVE, width,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Ayah"));
        shortcut(bottom, "Today’s Fact", R.drawable.ic_tile_fact, NibrasTile.TRACK, width,
                new Intent(this, Readings.class).putExtra(Readings.EXTRA_SECTION, "Fact"));
        setContentView(scroll);
    }

    private LinearLayout shortcutRow(LinearLayout home) {
        LinearLayout row = new LinearLayout(this);
        row.setGravity(Gravity.CENTER);
        home.addView(row);
        return row;
    }

    private void shortcut(LinearLayout row, String title, int icon, int color, int width, Intent target) {
        Button button = new Button(this);
        int textColor = color == NibrasTile.COPPER ? NibrasTile.FOREGROUND : NibrasTile.CREAM;
        button.setText(title);
        button.setAllCaps(false);
        button.setTextColor(textColor);
        button.setTextSize(12);
        button.setTypeface(getResources().getFont(R.font.dm_sans));
        button.setGravity(Gravity.CENTER);
        button.setMinimumHeight(dp(48));
        button.setMinHeight(dp(48));
        button.setMinWidth(0);
        button.setPadding(dp(1), dp(5), dp(1), dp(4));
        button.setCompoundDrawablePadding(dp(2));
        android.graphics.drawable.Drawable artwork = getDrawable(icon).mutate();
        artwork.setBounds(0, 0, dp(17), dp(17));
        artwork.setTint(color == NibrasTile.COPPER ? textColor : NibrasTile.BRASS);
        button.setCompoundDrawables(null, artwork, null, null);

        GradientDrawable surface = new GradientDrawable();
        surface.setColor(color);
        surface.setCornerRadius(dp(20));
        button.setBackground(new RippleDrawable(ColorStateList.valueOf(0x35ffffff), surface, null));
        button.setBackgroundTintList(null);
        button.setOnClickListener(view -> startActivity(target));
        LinearLayout.LayoutParams size = new LinearLayout.LayoutParams(dp(width), -2);
        size.setMargins(dp(2), dp(2), dp(2), dp(2));
        row.addView(button, size);
    }

    private int dp(int value) {
        return Math.round(value * getResources().getDisplayMetrics().density);
    }
}
