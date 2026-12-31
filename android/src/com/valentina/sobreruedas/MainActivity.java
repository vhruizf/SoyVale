package com.valentina.sobreruedas;

import android.accounts.Account;
import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.Window;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import org.json.JSONObject;

/** Contenedor del juego: WebView a pantalla completa + puente para iniciar sesión con la cuenta de Google del teléfono. */
public class MainActivity extends Activity {
    private static final int REQ_FILE = 1, REQ_ACCOUNT = 2;
    private WebView web;
    private ValueCallback<Uri[]> fileCb;

    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        requestWindowFeature(Window.FEATURE_NO_TITLE);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) fileCb.onReceiveValue(null);
                fileCb = cb;
                try { startActivityForResult(p.createIntent(), REQ_FILE); } catch (Exception e) { fileCb = null; return false; }
                return true;
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        setContentView(web);
        immersive();
        web.loadUrl("file:///android_asset/index.html");
    }

    /** Métodos que el juego puede llamar desde JavaScript (window.AndroidApp). */
    public class Bridge {
        @JavascriptInterface
        public void googleSignIn() {
            runOnUiThread(new Runnable() { public void run() { pickAccount(); } });
        }
        @JavascriptInterface
        public boolean hasGoogle() { return true; }
        @JavascriptInterface
        public String version() { return "3"; }
    }

    @SuppressWarnings("deprecation")
    private void pickAccount() {
        try {
            Intent i;
            if (Build.VERSION.SDK_INT >= 23) {
                i = AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"}, null, null, null, null);
            } else {
                i = AccountManager.newChooseAccountIntent(null, null, new String[]{"com.google"}, false, null, null, null, null);
            }
            startActivityForResult(i, REQ_ACCOUNT);
        } catch (Exception e) {
            sendAuth(null, "No se pudo abrir el selector de cuentas de Google.");
        }
    }

    private void sendAuth(String email, String error) {
        try {
            JSONObject o = new JSONObject();
            if (email != null) o.put("email", email);
            if (error != null) o.put("error", error);
            final String js = "window.onAndroidGoogle&&window.onAndroidGoogle(" + o.toString() + ")";
            web.post(new Runnable() { public void run() { web.evaluateJavascript(js, null); } });
        } catch (Exception ignored) { }
    }

    @Override
    protected void onActivityResult(int req, int res, Intent data) {
        if (req == REQ_FILE) {
            if (fileCb != null) fileCb.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(res, data));
            fileCb = null;
        } else if (req == REQ_ACCOUNT) {
            if (res == RESULT_OK && data != null) {
                String name = data.getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
                sendAuth(name, name == null ? "No se eligió ninguna cuenta." : null);
            } else sendAuth(null, "cancel");
        } else super.onActivityResult(req, res, data);
    }

    private void immersive() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN
            | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN);
    }

    @Override
    public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) immersive(); }

    @Override
    public void onBackPressed() { web.evaluateJavascript("window.press&&window.press('start')", null); }

    @Override
    protected void onPause() {
        web.evaluateJavascript("window.onAppPause&&window.onAppPause()", null);
        super.onPause();
        web.onPause();
    }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); immersive(); }
}
