package app.nur.daily;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.security.keystore.KeyProperties;
import android.security.keystore.KeyProtection;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.*;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.util.Arrays;
import java.util.concurrent.*;
import javax.crypto.Cipher;
import javax.crypto.spec.SecretKeySpec;

/** Keeps one backup file, picked by the reader, up to date in any place Android's file picker offers. */
@CapacitorPlugin(name="BackupFile")
public class BackupFile extends Plugin {
    private static final int ACCESS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final String FILE = "ilmshelf-auto-backup.ilmshelf";
    private static final ExecutorService files = Executors.newSingleThreadExecutor();

    private ContentResolver resolver() { return getContext().getContentResolver(); }

    /** Only a file the reader picked for this, and that Android still lets us write. */
    private Uri picked(PluginCall call) throws IOException {
        String uri = call.getString("uri", "");
        for (android.content.UriPermission kept : resolver().getPersistedUriPermissions())
            if (kept.isWritePermission() && kept.getUri().toString().equals(uri)) return kept.getUri();
        throw new IOException("This file can no longer be opened");
    }

    @PluginMethod public void create(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType("application/octet-stream")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name", FILE))
            .addFlags(ACCESS | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
        try {
            startActivityForResult(call, intent, "created");
        } catch (android.content.ActivityNotFoundException e) {
            call.reject("This device has no file picker");
        }
    }

    @ActivityCallback private void created(PluginCall call, ActivityResult result) {
        if (call == null) return;
        Uri uri = result.getData() == null ? null : result.getData().getData();
        if (result.getResultCode() != Activity.RESULT_OK || uri == null) { call.reject("Cancelled"); return; }
        try {
            resolver().takePersistableUriPermission(uri, ACCESS);
        } catch (SecurityException e) {
            call.reject("This place does not allow automatic saving");
            return;
        }
        String name = FILE;
        try (Cursor row = resolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (row != null && row.moveToFirst() && row.getString(0) != null) name = row.getString(0);
        } catch (RuntimeException ignored) {}
        call.resolve(new JSObject().put("uri", uri.toString()).put("name", name));
    }

    @PluginMethod public void write(PluginCall call) {
        files.execute(() -> {
            try {
                Uri uri = picked(call);
                byte[] text = call.getString("text", "").getBytes(StandardCharsets.UTF_8);
                if (text.length == 0) throw new IOException("Nothing to save");
                // "t" clears the older, possibly longer, copy.
                try (OutputStream out = resolver().openOutputStream(uri, "wt")) {
                    if (out == null) throw new IOException("Could not open the file");
                    out.write(text);
                }
                if (!Arrays.equals(text, read(uri, text.length))) throw new IOException("The file was not saved in full");
                call.resolve();
            } catch (IOException | RuntimeException e) {
                call.reject("Could not save the backup");
            }
        });
    }

    private byte[] read(Uri uri, int expected) throws IOException {
        try (InputStream in = resolver().openInputStream(uri)) {
            if (in == null) throw new IOException("Could not read the file");
            ByteArrayOutputStream text = new ByteArrayOutputStream(expected);
            byte[] buffer = new byte[65536];
            for (int n; (n = in.read(buffer)) >= 0 && text.size() <= expected;) text.write(buffer, 0, n);
            return text.toByteArray();
        }
    }

    private static KeyStore keys() throws GeneralSecurityException, IOException {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        return store;
    }

    /** Each backup key has its own salt, so the salt names it. */
    private static String alias(String salt) throws IOException {
        if (salt == null || !salt.matches("[A-Za-z0-9+/]{22}==")) throw new IOException("Unknown key");
        return "ilmshelf-backup-" + salt;
    }

    static void keepKey(String salt, byte[] key) throws GeneralSecurityException, IOException {
        if (key.length != 32) throw new IOException("Unknown key");
        keys().setEntry(alias(salt), new KeyStore.SecretKeyEntry(new SecretKeySpec(key, "AES")),
            new KeyProtection.Builder(KeyProperties.PURPOSE_ENCRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build());
    }

    /** The first part is the nonce, the second the encrypted text. */
    static byte[][] seal(String salt, byte[] text) throws GeneralSecurityException, IOException {
        Key key = keys().getKey(alias(salt), null);
        if (key == null) throw new IOException("Unknown key");
        Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
        cipher.init(Cipher.ENCRYPT_MODE, key);
        return new byte[][] { cipher.getIV(), cipher.doFinal(text) };
    }

    static void forgetKey(String salt) throws GeneralSecurityException, IOException { keys().deleteEntry(alias(salt)); }

    @PluginMethod public void keepKey(PluginCall call) {
        files.execute(() -> {
            try {
                keepKey(call.getString("salt"), Base64.decode(call.getString("key", ""), Base64.NO_WRAP));
                call.resolve();
            } catch (GeneralSecurityException | IOException | RuntimeException e) {
                call.reject("Could not store the backup key on this device");
            }
        });
    }

    @PluginMethod public void seal(PluginCall call) {
        files.execute(() -> {
            try {
                byte[][] sealed = seal(call.getString("salt"), call.getString("text", "").getBytes(StandardCharsets.UTF_8));
                call.resolve(new JSObject().put("iv", Base64.encodeToString(sealed[0], Base64.NO_WRAP))
                    .put("ciphertext", Base64.encodeToString(sealed[1], Base64.NO_WRAP)));
            } catch (GeneralSecurityException | IOException | RuntimeException e) {
                call.reject("Could not encrypt the backup");
            }
        });
    }

    /** Gives the access back and deletes the key. The file stays where it is. */
    @PluginMethod public void forget(PluginCall call) {
        try { forgetKey(call.getString("salt")); } catch (GeneralSecurityException | IOException | RuntimeException ignored) {}
        try {
            resolver().releasePersistableUriPermission(picked(call), ACCESS);
        } catch (IOException | SecurityException ignored) {}
        call.resolve();
    }
}
