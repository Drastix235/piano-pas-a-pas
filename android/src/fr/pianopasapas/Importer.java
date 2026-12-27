package fr.pianopasapas;

import android.database.Cursor;
import android.net.Uri;
import android.provider.OpenableColumns;
import android.util.Base64;

import org.json.JSONObject;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.List;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/** Lit un ou plusieurs fichiers MIDI, y compris rangés dans des archives ZIP, hors du fil de l'interface. */
final class Importer implements Runnable {
    private static final int MAX = 3000000, FILES = 400;
    private final MainActivity a;
    private final List<Uri> list;
    private int sent, bad;

    Importer(MainActivity a, List<Uri> list) {
        this.a = a;
        this.list = list;
    }

    @Override
    public void run() {
        for (Uri u : list) {
            if (sent >= FILES) break;
            try (InputStream in = new BufferedInputStream(a.getContentResolver().openInputStream(u))) {
                in.mark(8);
                boolean zip = in.read() == 'P' && in.read() == 'K';
                in.reset();
                if (zip) unzip(new ZipInputStream(in));
                else file(name(u), in);
            } catch (Exception e) {
                bad++;
            }
        }
        post("{\"type\":\"filesend\",\"bad\":" + bad + "}");
    }

    private void unzip(ZipInputStream z) throws IOException {
        ZipEntry e;
        while ((e = z.getNextEntry()) != null && sent < FILES) {
            String n = e.getName().substring(e.getName().lastIndexOf('/') + 1), l = n.toLowerCase();
            if (e.isDirectory() || n.startsWith(".") || !(l.endsWith(".mid") || l.endsWith(".midi") || l.endsWith(".kar"))) continue;
            file(n, z);
        }
    }

    private void file(String name, InputStream in) throws IOException {
        ByteArrayOutputStream o = new ByteArrayOutputStream();
        byte[] b = new byte[16384];
        int n;
        while ((n = in.read(b)) > 0) {
            if (o.size() + n > MAX) {
                bad++;
                return;
            }
            o.write(b, 0, n);
        }
        sent++;
        post("{\"type\":\"file\",\"name\":" + JSONObject.quote(name) + ",\"data\":\"" + Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP) + "\"}");
    }

    private String name(Uri u) {
        try (Cursor c = a.getContentResolver().query(u, new String[]{OpenableColumns.DISPLAY_NAME}, null, null, null)) {
            if (c != null && c.moveToFirst() && c.getString(0) != null) return c.getString(0);
        } catch (Exception ignored) {
        }
        return "Morceau importé";
    }

    private void post(String json) {
        a.runOnUiThread(new Ui(a, Ui.SEND, json));
    }
}
