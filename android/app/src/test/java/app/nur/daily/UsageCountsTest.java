package app.nur.daily;

import static org.junit.Assert.*;
import org.junit.Test;

public class UsageCountsTest {
    @Test public void onlyShortFixedNamesAreCounted() {
        for (String name : new String[] { "quran", "english_rwwad", "none" }) assertTrue(UsageCounts.plain(name));
        for (String name : new String[] { null, "", "how to pray", "51.5,-0.12", "Quran", "a".repeat(37) }) assertFalse(UsageCounts.plain(name));
    }
}
