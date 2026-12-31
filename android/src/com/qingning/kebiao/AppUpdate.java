package com.qingning.kebiao;

import android.app.DownloadManager;
import android.content.Context;
import android.content.pm.PackageInfo;
import android.net.Uri;
import android.os.Environment;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.BufferedReader;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/** App 版本检查与 APK 下载（从 GitHub Releases 读取最新版本）。 */
public final class AppUpdate {
    private AppUpdate() { }

    public static String currentVersionName(Context ctx) {
        try {
            PackageInfo pi = ctx.getPackageManager().getPackageInfo(ctx.getPackageName(), 0);
            return pi.versionName == null ? "" : pi.versionName;
        } catch (Exception e) {
            return "";
        }
    }

    private static String stripV(String s) {
        s = s == null ? "" : s.trim();
        if (s.startsWith("v") || s.startsWith("V")) s = s.substring(1);
        int dash = s.indexOf('-');
        if (dash > 0) s = s.substring(0, dash);
        return s;
    }

    /** 语义化版本比较：a > b 返回 1，相等 0，小于 -1。 */
    public static int compareVersion(String a, String b) {
        String[] pa = stripV(a).split("\\.");
        String[] pb = stripV(b).split("\\.");
        int n = Math.max(pa.length, pb.length);
        for (int i = 0; i < n; i++) {
            int va = 0, vb = 0;
            try { if (i < pa.length) va = Integer.parseInt(pa[i].replaceAll("[^0-9].*$", "")); } catch (Exception ignore) { }
            try { if (i < pb.length) vb = Integer.parseInt(pb[i].replaceAll("[^0-9].*$", "")); } catch (Exception ignore) { }
            if (va != vb) return va > vb ? 1 : -1;
        }
        return 0;
    }

    public static JSONObject checkUpdate(Context ctx) {
        JSONObject out = new JSONObject();
        String cur = currentVersionName(ctx);
        try {
            out.put("ok", false);
            out.put("current", cur);
            HttpURLConnection conn = (HttpURLConnection) new URL(SchoolConfig.RELEASES_LATEST_API).openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(9000);
            conn.setReadTimeout(12000);
            conn.setRequestProperty("Accept", "application/vnd.github+json");
            conn.setRequestProperty("User-Agent", "QingNingKebiao/" + cur + " (Android)");
            conn.setRequestProperty("X-GitHub-Api-Version", "2022-11-28");
            int code = conn.getResponseCode();
            InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
            StringBuilder sb = new StringBuilder();
            if (is != null) {
                try (BufferedReader br = new BufferedReader(new InputStreamReader(is, StandardCharsets.UTF_8))) {
                    String line;
                    while ((line = br.readLine()) != null) sb.append(line).append('\n');
                }
            }
            if (code == 404) {
                out.put("ok", true);
                out.put("hasUpdate", false);
                out.put("msg", "还没有发布正式版本");
                return out;
            }
            if (code >= 400) {
                out.put("msg", code == 403 ? "GitHub 接口暂时限流，请稍后再试" : "检查更新失败（HTTP " + code + "）");
                return out;
            }
            JSONObject j = new JSONObject(sb.toString());
            String tag = j.optString("tag_name", "");
            String latest = stripV(tag);
            String notes = j.optString("body", "");
            String htmlUrl = j.optString("html_url", SchoolConfig.RELEASES_PAGE);
            String apkUrl = "", assetName = "", publishedAt = j.optString("published_at", "");
            long assetSize = 0;
            JSONArray assets = j.optJSONArray("assets");
            if (assets != null) {
                for (int i = 0; i < assets.length(); i++) {
                    JSONObject a = assets.optJSONObject(i);
                    if (a == null) continue;
                    String name = a.optString("name", "");
                    if (name.toLowerCase().endsWith(".apk")) {
                        apkUrl = a.optString("browser_download_url", "");
                        assetName = name;
                        assetSize = a.optLong("size", 0);
                        break;
                    }
                }
            }
            out.put("ok", true);
            out.put("current", cur);
            out.put("latest", latest);
            out.put("tag", tag);
            out.put("hasUpdate", compareVersion(latest, cur) > 0);
            out.put("url", htmlUrl);
            out.put("apkUrl", apkUrl);
            out.put("assetName", assetName);
            out.put("assetSize", assetSize);
            out.put("notes", notes);
            out.put("publishedAt", publishedAt);
            return out;
        } catch (Exception e) {
            try {
                out.put("ok", false);
                String m = e.getMessage();
                out.put("msg", m == null || m.isEmpty() ? "网络连接失败，请稍后再试" : "网络连接失败：" + m);
            } catch (Exception ignore) { }
            return out;
        }
    }

    /** 用系统 DownloadManager 下载 APK 到「下载」目录，下载完成后点系统通知安装。 */
    public static String downloadApk(Context ctx, String apkUrl, String filename) {
        try {
            if (apkUrl == null || !(apkUrl.startsWith("https://github.com/") || apkUrl.startsWith("https://objects.githubusercontent.com/"))) {
                return "下载地址不安全，已取消";
            }
            String name = filename == null ? "" : filename.trim();
            if (name.isEmpty() || !name.toLowerCase().endsWith(".apk")) name = "QingNing-Kebiao-update.apk";
            name = name.replaceAll("[\\\\/:*?\"<>|]", "_");
            DownloadManager dm = (DownloadManager) ctx.getSystemService(Context.DOWNLOAD_SERVICE);
            if (dm == null) return "系统下载服务不可用";
            DownloadManager.Request req = new DownloadManager.Request(Uri.parse(apkUrl));
            req.setMimeType("application/vnd.android.package-archive");
            req.addRequestHeader("User-Agent", "QingNingKebiao/" + currentVersionName(ctx));
            req.setTitle("正在下载 " + SchoolConfig.APP_NAME + " 更新");
            req.setDescription(name);
            req.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            req.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, name);
            dm.enqueue(req);
            return "ok";
        } catch (Throwable t) {
            String m = t.getMessage();
            return m == null || m.isEmpty() ? "下载启动失败" : m;
        }
    }
}
