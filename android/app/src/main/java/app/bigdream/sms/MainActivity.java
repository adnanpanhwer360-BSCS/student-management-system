package app.bigdream.sms;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

/** Shows the website as an app. The website keeps its own copy of the data, so the app also works without internet. */
public class MainActivity extends Activity {
    private static final String SITE = "https://adnanpanhwer360-bscs.github.io/student-management-system/";
    private static final int PICK_FILE = 1;

    private WebView web;
    private View noInternet;
    private ValueCallback<Uri[]> picked;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(getColor(R.color.page));
        web = new WebView(this);
        noInternet = makeNoInternet();
        root.addView(web, match());
        root.addView(noInternet, match());
        setContentView(root);

        // Keeps the page out from under the clock, the camera, the buttons and the keyboard
        root.setOnApplyWindowInsetsListener((v, in) -> {
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets i = in.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            }
            v.setPadding(in.getSystemWindowInsetLeft(), in.getSystemWindowInsetTop(), in.getSystemWindowInsetRight(), in.getSystemWindowInsetBottom());
            return in.consumeSystemWindowInsets();
        });

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100);
        CookieManager.getInstance().setAcceptCookie(false);
        web.setBackgroundColor(getColor(R.color.page));
        web.addJavascriptInterface(new Phone(), "AndroidApp");
        web.setWebViewClient(new Pages());
        web.setWebChromeClient(new Files());
        web.setDownloadListener((url, agent, disposition, type, size) -> openOutside(Uri.parse(url)));
        if (saved == null || web.restoreState(saved) == null) web.loadUrl(SITE);
    }

    /** What the website can ask the phone for. */
    private class Phone {
        @JavascriptInterface
        public void print() {
            runOnUiThread(() -> {
                PrintManager printer = getSystemService(PrintManager.class);
                if (printer != null) printer.print("BIG DREAM", web.createPrintDocumentAdapter("BIG DREAM"), new PrintAttributes.Builder().build());
            });
        }
    }

    private class Pages extends WebViewClient {
        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            if (request.getUrl().toString().startsWith(SITE)) return false;
            openOutside(request.getUrl()); // chat files and other links open in the phone's browser
            return true;
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame()) noInternet.setVisibility(View.VISIBLE);
        }
    }

    private class Files extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (picked != null) picked.onReceiveValue(null);
            picked = callback;
            boolean photo = params.getAcceptTypes().length > 0;
            for (String type : params.getAcceptTypes()) if (!type.startsWith("image/")) photo = false;
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType(photo ? "image/*" : "*/*");
            try {
                startActivityForResult(pick, PICK_FILE);
            } catch (ActivityNotFoundException e) {
                picked = null;
                return false;
            }
            return true;
        }
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        super.onActivityResult(request, result, data);
        if (request != PICK_FILE || picked == null) return;
        picked.onReceiveValue(result == RESULT_OK && data != null && data.getData() != null ? new Uri[]{data.getData()} : null);
        picked = null;
    }

    private void openOutside(Uri link) {
        if (!"https".equals(link.getScheme())) return;
        try {
            startActivity(new Intent(Intent.ACTION_VIEW, link));
        } catch (ActivityNotFoundException e) {
            Toast.makeText(this, "No app can open this file.", Toast.LENGTH_LONG).show();
        }
    }

    @Override
    public void onBackPressed() {
        if (noInternet.getVisibility() != View.VISIBLE && web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        web.saveState(out);
    }

    /** Only for the very first start without internet. Later the app opens from its own copy. */
    private View makeNoInternet() {
        LinearLayout box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setGravity(Gravity.CENTER);
        box.setBackgroundColor(getColor(R.color.page));
        box.setClickable(true);
        TextView text = new TextView(this);
        text.setText("No internet connection.\nConnect once to start the app.");
        text.setTextColor(Color.WHITE);
        text.setTextSize(17);
        text.setGravity(Gravity.CENTER);
        text.setPadding(40, 0, 40, 40);
        Button again = new Button(this);
        again.setText("Try again");
        again.setOnClickListener(v -> {
            noInternet.setVisibility(View.GONE);
            web.loadUrl(SITE);
        });
        box.addView(text);
        box.addView(again, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        box.setVisibility(View.GONE);
        return box;
    }

    private static FrameLayout.LayoutParams match() {
        return new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
    }
}
