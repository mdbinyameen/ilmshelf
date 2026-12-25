package app.nur.daily;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

/**
 * Opens one part of the app for the phone's assistant or an icon shortcut. It is not exported,
 * so no other app or website can use it to start the camera or microphone.
 */
public class OpenActivity extends Activity {
    static final String PLACE = "place";

    static Intent to(Context context, String place) {
        return new Intent(context, OpenActivity.class).setAction("open." + place).putExtra(PLACE, place)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
    }

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        PrayerBridge.open(getIntent().getStringExtra(PLACE));
        startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
        finish();
    }
}
