package app.nur.daily;

import static org.junit.Assert.assertEquals;
import android.view.HapticFeedbackConstants;
import org.junit.Test;

public class TouchFeedbackTest {
    @Test public void olderPhonesGetAnEffectTheyKnow() {
        assertEquals(HapticFeedbackConstants.LONG_PRESS, TouchFeedback.effect("done", 29));
        assertEquals(HapticFeedbackConstants.CONFIRM, TouchFeedback.effect("done", 30));
        assertEquals(HapticFeedbackConstants.CLOCK_TICK, TouchFeedback.effect("tick", 33));
        assertEquals(HapticFeedbackConstants.SEGMENT_FREQUENT_TICK, TouchFeedback.effect("tick", 34));
        assertEquals(HapticFeedbackConstants.CONTEXT_CLICK, TouchFeedback.effect("tap", 24));
    }
}
