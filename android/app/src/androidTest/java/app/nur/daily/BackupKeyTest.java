package app.nur.daily;

import static org.junit.Assert.*;

import androidx.test.ext.junit.runners.AndroidJUnit4;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.security.*;
import javax.crypto.Cipher;
import javax.crypto.spec.*;
import org.junit.Test;
import org.junit.runner.RunWith;

@RunWith(AndroidJUnit4.class)
public class BackupKeyTest {
    @Test public void encryptsWithAKeyThatCannotBeReadBack() throws Exception {
        String salt = "AAAAAAAAAAAAAAAAAAAAAA==";
        byte[] key = new byte[32], text = "Reading · قرآن".getBytes(StandardCharsets.UTF_8);
        new SecureRandom().nextBytes(key);
        BackupFile.keepKey(salt, key);
        try {
            KeyStore store = KeyStore.getInstance("AndroidKeyStore");
            store.load(null);
            assertNull(store.getKey("ilmshelf-backup-" + salt, null).getEncoded());
            byte[][] sealed = BackupFile.seal(salt, text);
            assertEquals(12, sealed[0].length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, sealed[0]));
            assertArrayEquals(text, cipher.doFinal(sealed[1]));
        } finally {
            BackupFile.forgetKey(salt);
        }
        assertThrows(IOException.class, () -> BackupFile.seal(salt, text));
    }
}
