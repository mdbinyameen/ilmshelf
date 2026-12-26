package app.nur.daily;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNull;
import org.junit.Test;

public class LibraryPackClientTest {
    @Test public void coreRemainsReadableBeforePlayDelivery() {
        assertNull(LibraryPackClient.packForPath("/quran/verses.json"));
        assertNull(LibraryPackClient.packForPath("/books/catalog.json"));
        assertNull(LibraryPackClient.packForPath("/hybrid-starter/index.json"));
        assertNull(LibraryPackClient.packForPath("/privacy.html"));
    }

    @Test public void delayedContentUsesItsOwnPack() {
        assertEquals("hybrid_search", LibraryPackClient.packForPath("/hybrid/index.json"));
    }
}
