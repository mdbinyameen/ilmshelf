package app.nur.daily;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.junit.Test;

public class SpeechChoicesTest {
    @Test public void thePhoneDecidesFirstThenOfflineThenGoogle() {
        List<SpeechChoices.Choice> choices = SpeechChoices.of(List.of(
            new String[] { "com.maker.voice", "Maker" }, new String[] { "com.google.android.googlequicksearchbox", "Google" }));
        assertNull(choices.get(0).service);
        assertFalse(choices.get(0).offline);
        assertTrue(choices.get(1).offline);
        assertEquals("Google", choices.get(2).service[1]);
        assertEquals("Maker", choices.get(3).service[1]);
    }

    @Test public void aPhoneWithoutListedServicesStillTriesOtherArabic() {
        assertEquals(4, SpeechChoices.of(List.of()).size());
    }
}
