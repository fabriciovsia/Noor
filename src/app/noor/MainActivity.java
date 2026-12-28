package app.noor;

import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebView;
import android.widget.Toast;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;

/** Hosts the local web UI. The app has no internet permission. */
public class MainActivity extends Activity {
    private static final int EXPORT = 1, IMPORT = 2;
    private WebView web;

    @Override protected void onCreate(Bundle state) {
        super.onCreate(state);
        web = new WebView(this);
        web.getSettings().setJavaScriptEnabled(true);
        web.setBackgroundColor(0);
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "Android");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
        Reminders.reschedule(this);
    }

    private String data() { return Reminders.prefs(this).getString("data", "{}"); }

    class Bridge {
        @JavascriptInterface public String load() { return data(); }
        @JavascriptInterface public void save(String json) { Reminders.prefs(MainActivity.this).edit().putString("data", json).apply(); }
        @JavascriptInterface public void schedule() { Reminders.reschedule(MainActivity.this); }
        @JavascriptInterface public boolean systemDark() {
            return (getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
        }
        @JavascriptInterface public String systemLanguage() { return getResources().getConfiguration().locale.getLanguage(); }
        @JavascriptInterface public void bars(final String color, final boolean light) {
            runOnUiThread(new Runnable() { public void run() {
                int c = Color.parseColor(color);
                getWindow().setStatusBarColor(c);
                getWindow().setNavigationBarColor(c);
                getWindow().getDecorView().setBackgroundColor(c);
                int flags = 0;
                if (light) {
                    flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
                    if (Build.VERSION.SDK_INT >= 26) flags |= 0x10; // light navigation bar
                }
                getWindow().getDecorView().setSystemUiVisibility(flags);
            }});
        }
        @JavascriptInterface public void askNotifications() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 3);
            }
        }
        @JavascriptInterface public void test(String title) {
            Reminders.set(MainActivity.this, System.currentTimeMillis() + 10000, Reminders.TEST_ID, title, "Noor");
        }
        @JavascriptInterface public void toast(final String text) {
            runOnUiThread(new Runnable() { public void run() { Toast.makeText(MainActivity.this, text, Toast.LENGTH_LONG).show(); } });
        }
        @JavascriptInterface public void open(String url) {
            Uri uri = Uri.parse(url);
            String scheme = uri.getScheme();
            if (!"http".equalsIgnoreCase(scheme) && !"https".equalsIgnoreCase(scheme)) return;
            try { startActivity(new Intent(Intent.ACTION_VIEW, uri)); } catch (Exception ignored) { }
        }
        @JavascriptInterface public void exportFile(String name) {
            Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("application/json");
            i.putExtra(Intent.EXTRA_TITLE, name);
            startActivityForResult(i, EXPORT);
        }
        @JavascriptInterface public void importFile() {
            Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
            i.addCategory(Intent.CATEGORY_OPENABLE);
            i.setType("*/*");
            startActivityForResult(i, IMPORT);
        }
    }

    private void js(String code) { web.evaluateJavascript(code, null); }

    @Override protected void onActivityResult(int request, int result, Intent intent) {
        if (result != RESULT_OK || intent == null || intent.getData() == null) return;
        Uri uri = intent.getData();
        try {
            if (request == EXPORT) {
                OutputStream out = getContentResolver().openOutputStream(uri, "wt");
                out.write(data().getBytes("UTF-8"));
                out.close();
                js("fileDone(true)");
            } else {
                InputStream in = getContentResolver().openInputStream(uri);
                ByteArrayOutputStream buffer = new ByteArrayOutputStream();
                byte[] chunk = new byte[4096];
                int n;
                while ((n = in.read(chunk)) > 0) {
                    buffer.write(chunk, 0, n);
                    if (buffer.size() > 5000000) throw new Exception("file too large");
                }
                in.close();
                js("restore(" + JSONObject.quote(buffer.toString("UTF-8")) + ")");
            }
        } catch (Exception e) {
            js("fileDone(false)");
        }
    }

    @Override public void onConfigurationChanged(Configuration config) {
        super.onConfigurationChanged(config);
        js("applyTheme()");
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("back()", new ValueCallback<String>() {
            public void onReceiveValue(String handled) { if (!"true".equals(handled)) finish(); }
        });
    }
}
