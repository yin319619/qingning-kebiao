package com.qingning.kebiao;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.provider.Settings;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.OutputStream;

public class MainActivity extends Activity {
    private WebView web;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());

    public class SyncBridge {
        private final SharedPreferences sp;

        SyncBridge(Context c) {
            sp = c.getSharedPreferences("qingning_sync", Context.MODE_PRIVATE);
        }

        @JavascriptInterface
        public String getAccount() {
            JSONObject o = new JSONObject();
            try {
                String storedPass = sp.getString("pass", "");
                o.put("user", sp.getString("user", ""));
                o.put("pass", SecretStore.decrypt(storedPass));
                o.put("term", sp.getString("term", ""));
                o.put("remember", sp.getBoolean("remember", true));
                o.put("lastSync", sp.getString("lastSync", ""));
                o.put("lastAuto", sp.getString("lastAuto", ""));
                o.put("cryptoBroken", sp.getBoolean("cryptoBroken", false));
            } catch (Exception ignore) { }
            return o.toString();
        }

        @JavascriptInterface
        public void saveAccount(String user, String pass, String term, boolean remember) {
            SharedPreferences.Editor ed = sp.edit();
            ed.putString("user", user == null ? "" : user);
            ed.putString("term", term == null ? "" : term);
            ed.putBoolean("remember", remember);
            if (remember) {
                ed.putString("pass", SecretStore.encrypt(MainActivity.this, pass == null ? "" : pass));
            } else {
                ed.remove("pass");
            }
            ed.apply();
        }

        @JavascriptInterface
        public void markAutoChecked() {
            sp.edit().putString("lastAuto", String.valueOf(System.currentTimeMillis())).apply();
        }

        @JavascriptInterface
        public String sync(String user, String pass, String term) {
            return doSync(user, pass, term).toString();
        }

        /** 自动检查更新用：后台线程跑，结束后回调 JS window.__qnSyncDone(id, json) */
        @JavascriptInterface
        public void syncAsync(final String reqId, final String user, final String pass, final String term) {
            new Thread(new Runnable() {
                public void run() {
                    final String res = doSync(user, pass, term).toString();
                    final String js = "window.__qnSyncDone && window.__qnSyncDone(" +
                            JSONObject.quote(reqId) + "," + JSONObject.quote(res) + ");";
                    mainHandler.post(new Runnable() {
                        public void run() {
                            if (web != null) web.evaluateJavascript(js, null);
                        }
                    });
                }
            }).start();
        }

        @JavascriptInterface
        public String exams(String user, String pass) {
            JSONObject out = new JSONObject();
            try {
                if (user == null || user.trim().isEmpty() || pass == null || pass.isEmpty()) {
                    out.put("ok", false);
                    out.put("msg", "请先在「导入」里填写学号密码并同步一次");
                    return out.toString();
                }
                return XdianSyncer.fetchExams(user.trim(), pass).toString();
            } catch (Throwable t) {
                try {
                    out.put("ok", false);
                    String m = t.getMessage();
                    out.put("msg", m == null || m.isEmpty() ? "查询考试安排失败，请检查网络" : m);
                } catch (Exception ignore) { }
                return out.toString();
            }
        }

        @JavascriptInterface
        public void saveSchedule(String json) {
            sp.edit().putString("lastScheduleJs", String.valueOf(System.currentTimeMillis())).apply();
            SharedPreferences sp2 = getSharedPreferences("qingning_schedule", Context.MODE_PRIVATE);
            sp2.edit().putString("data", json == null ? "" : json).apply();
            WidgetProvider.updateAll(MainActivity.this);
        }

        @JavascriptInterface
        public void updateWidgets() {
            WidgetProvider.updateAll(MainActivity.this);
        }

        @JavascriptInterface
        public String getReminderState() {
            JSONObject o = new JSONObject();
            try {
                boolean notif = Build.VERSION.SDK_INT < 33
                        || checkSelfPermission("android.permission.POST_NOTIFICATIONS") == PackageManager.PERMISSION_GRANTED;
                boolean exact = true;
                if (Build.VERSION.SDK_INT >= 31) {
                    AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                    exact = am != null && am.canScheduleExactAlarms();
                }
                o.put("notif", notif);
                o.put("exact", exact);
                o.put("sdk", Build.VERSION.SDK_INT);
            } catch (Exception ignore) { }
            return o.toString();
        }

        @JavascriptInterface
        public void requestNotificationPermission() {
            if (Build.VERSION.SDK_INT >= 33) {
                mainHandler.post(new Runnable() {
                    public void run() {
                        if (checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                            requestPermissions(new String[]{"android.permission.POST_NOTIFICATIONS"}, 1001);
                        }
                    }
                });
            }
        }

        @JavascriptInterface
        public void requestExactPermission() {
            if (Build.VERSION.SDK_INT >= 31) {
                mainHandler.post(new Runnable() {
                    public void run() {
                        AlarmManager am = (AlarmManager) getSystemService(Context.ALARM_SERVICE);
                        if (am != null && !am.canScheduleExactAlarms()) {
                            try {
                                Intent i = new Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                                        Uri.parse("package:" + getPackageName()));
                                startActivity(i);
                            } catch (Exception ignore) { }
                        }
                    }
                });
            }
        }

        @JavascriptInterface
        public void setReminders(String json) {
            ReminderScheduler.setReminders(MainActivity.this, json == null ? "[]" : json);
        }

        /** 保存课表长图到相册，并弹出系统分享。返回 "ok" 或错误信息。 */
        @JavascriptInterface
        public String shareImage(String dataUrl, String filename) {
            try {
                if (dataUrl == null) return "没有图片数据";
                int comma = dataUrl.indexOf(',');
                String b64 = comma >= 0 ? dataUrl.substring(comma + 1) : dataUrl;
                byte[] png = Base64.decode(b64, Base64.DEFAULT);
                Bitmap bmp = BitmapFactory.decodeByteArray(png, 0, png.length);
                if (bmp == null) return "图片生成失败";
                String name = (filename == null || filename.isEmpty() ? "青柠课表" : filename) + ".png";
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver cr = getContentResolver();
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Images.Media.DISPLAY_NAME, name);
                    cv.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                    cv.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/青柠课表");
                    cv.put(MediaStore.Images.Media.IS_PENDING, 1);
                    Uri uri = cr.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) return "相册写入失败";
                    try (OutputStream os = cr.openOutputStream(uri)) {
                        if (os == null) return "相册写入失败";
                        bmp.compress(Bitmap.CompressFormat.PNG, 100, os);
                    }
                    cv.clear();
                    cv.put(MediaStore.Images.Media.IS_PENDING, 0);
                    cr.update(uri, cv, null, null);
                    final Uri shareUri = uri;
                    final String shareName = filename == null ? "青柠课表" : filename;
                    mainHandler.post(new Runnable() {
                        public void run() {
                            try {
                                Intent it = new Intent(Intent.ACTION_SEND);
                                it.setType("image/png");
                                it.putExtra(Intent.EXTRA_STREAM, shareUri);
                                it.putExtra(Intent.EXTRA_SUBJECT, shareName);
                                it.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                                startActivity(Intent.createChooser(it, "分享课表图片"));
                            } catch (Exception ignore) { }
                        }
                    });
                    return "ok";
                } else {
                    java.io.File dir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
                    if (dir == null) dir = getFilesDir();
                    java.io.File f = new java.io.File(dir, name);
                    try (java.io.FileOutputStream fo = new java.io.FileOutputStream(f)) {
                        bmp.compress(Bitmap.CompressFormat.PNG, 100, fo);
                    }
                    return "已保存到 " + f.getAbsolutePath();
                }
            } catch (Throwable t) {
                String m = t.getMessage();
                return m == null || m.isEmpty() ? "保存图片失败" : m;
            }
        }
    }

    private JSONObject doSync(String user, String pass, String term) {
        JSONObject out = new JSONObject();
        try {
            if (user == null || user.trim().isEmpty() || pass == null || pass.isEmpty()) {
                out.put("ok", false);
                out.put("msg", "请先填写学号和密码");
                return out;
            }
            if (term == null || !term.trim().matches("\\d{5}")) {
                out.put("ok", false);
                out.put("msg", "学期代码应为 5 位数字，如 20260");
                return out;
            }
            JSONObject r = XdianSyncer.sync(user.trim(), pass, term.trim());
            getSharedPreferences("qingning_sync", Context.MODE_PRIVATE).edit()
                    .putString("lastSync", String.valueOf(System.currentTimeMillis())).apply();
            return r;
        } catch (Throwable t) {
            try {
                out.put("ok", false);
                String m = t.getMessage();
                out.put("msg", m == null || m.isEmpty() ? "同步失败，请检查网络后重试" : m);
            } catch (Exception ignore) { }
            return out;
        }
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        web = new WebView(this);
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowContentAccess(true);
        s.setLoadWithOverviewMode(true);
        s.setUseWideViewPort(true);
        if (Build.VERSION.SDK_INT >= 21) {
            s.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        }
        web.setWebViewClient(new WebViewClient());
        web.setBackgroundColor(0xFFF4F7F5);
        web.addJavascriptInterface(new SyncBridge(this), "QingNingSync");
        setContentView(web);
        web.loadUrl("file:///android_asset/index.html");
    }

    @Override
    protected void onResume() {
        super.onResume();
        if (web != null) web.evaluateJavascript("window.__qnOnResume && window.__qnOnResume();", null);
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (web != null) web.evaluateJavascript("window.__qnPermChanged && window.__qnPermChanged();", null);
    }

    @Override
    public void onBackPressed() {
        if (web != null && web.canGoBack()) { web.goBack(); return; }
        super.onBackPressed();
    }
}
