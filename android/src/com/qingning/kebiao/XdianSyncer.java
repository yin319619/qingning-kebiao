package com.qingning.kebiao;

import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.math.BigInteger;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.interfaces.RSAPrivateCrtKey;
import java.security.interfaces.RSAPublicKey;
import java.security.spec.PKCS8EncodedKeySpec;
import java.security.spec.X509EncodedKeySpec;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Collections;
import java.util.Comparator;
import java.util.Date;
import java.util.HashMap;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Random;
import java.util.Set;
import java.util.TreeSet;

import javax.crypto.Cipher;
import javax.crypto.spec.IvParameterSpec;
import javax.crypto.spec.SecretKeySpec;

/** 喜鹊儿（青果云）课表接口客户端：登录 + 拉整学期课表。 */
public class XdianSyncer {
    private static final String API_URL = SchoolConfig.API_URL;
    private static final String APP_VER = "2.6.455";
    private static final String APP_INFO = "android2.6.455";
    private static final String DM_KEY = "yt6n78";
    private static final String RESP_KEY = "loginkeyapp93214";
    private static final String RESP_IV = "12fg45gpsdfz34ab";
    private static final String B36 = "0123456789abcdefghijklmnopqrstuvwxyz";
    private static final String ECHO_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890";
    private static final String PUB_OBF = "39zvph3iaq6x2sq9m93709hb3dkhcw2nxfep3589gn35ssnt32u88t3402f0341ea735sky23phblt3fcdh83nof66310xyi2ww7ss3h4b6w3qo8dk3fxwzi3dkgkh3sf2pi3bse9m2ynoho39elho31mdjd37lniv32ubd13hq68v35tfuc40smfj2ynx023es5v72nc92u3zm53f36e3oa3h53q43qncqq3tmtl930gilf3z0ep437kbpm3r9nye2oj8x13fcb693r7s3p2wvza93pfbv63phzj43ko1713dl6s32xgelw3ra4y22qbgnu3x8hsh3lvucv3cehqy3fwdeg36ffgr2oiv0j3ph1lx3ov8uf3cypew2m642537m3022yod7e2qxy1z3pg24f3vg7ph3hp1db37m1fb35sd8a";
    private static final String PRIV_OBF = "39zvpj2xh1sn37lzvr2y1qdi33gr893ov2pn3qnz3b3seh3m32uumb2z8lkp3dkcpb3mgi7j3phsl43gi65b3588ov3nni0a32uogg2p4kmn2xit2f3h4iw12v48if34mm4l358gfs3q0qpb3x7yhx2oid8o32utvx327tx03o9shg31lyv83b6u0g37076h3es5vm31mi5n3w1vsj2qx9cy2vp0z23larw73qotzq2ppu3f3fz1u43tmxf83noia735skxn3sh5k03h4m0r3u84k53r8f8u3w0x4c3869us3hqceg2ojpux35tpvj2nx4lq32umxc2ncamy3q26f43nnoxx3wlxai3877sv3bsw053b5z5e3xtdc63noklm3hqkvy3tlemz3hqhtx311s273wm83o3rua902ww70x31n9xr3wn59630fgtb39zqav2w9imz3phhs03575dc3q3izq3gj3af33gy5d3q1t9r407m9x3tmndw3czsqq3q29i7341f1h2kdj8e38twxz2z9kb5407pc82xgg6v406l7f3la2eg2wab6d33evb23e5xpp3sfbz53ruiqo2mri533lx8i4340gcg3dkmq22ztr5i39eync3sfs7d32vij12kd31h32vlm63fc5sb3q25lh2qxht93q2ssn2wv4ep3sgejk2qavsk3420m32w9jfz3e5z9g3n2n9n3vgjbj3r7prd3fz8ts3sfwt33o9vl73lamgr3e6jaw39dvav2tch0t3knvtk3qokpd3pgm5p3t2b4g3b5m15387fhj32u7ih3u8xvr2riy7u3np66m3k3qgl3gkjsw3b6aps3b6wcd36ekni3cdlcf2nx5ei3es19f2wui1i3yekge328mha2ujn0x3fxnod3ambm0340jf02tblec30glou3fyvpn3luuve3phx8i2p5a543vfm4x2oiy2v3tn55v3r8vez3cdsap2mq8m43r8xqe3luvmq2xha9p39zgb0370r7m3gje363e6r1h2w97uv3fya2u30g9d83dkl8g3n1xrh3czdbp3otx1n3dklzx3koydl3fyorq3h4b6a2sr60z3fxt4i3hpwzv2z9qgk3r9zkb2w9pm72ui8wa2qbi6g3hrbwf3rten73588qa30gd8i3709i93ix1gt3e60u03o8hex3qo7m43nohhn3x7ogl357g5m3t1bmr3r968q406v9x3fcdhp3t1qai3584ue3eqvkz3gj7y73n41di3mgpvx3uuadh2nbqje2xiog231n28l32vdxm2xgj963fy7qt2mr522341fu735sk693n4fad37kh493qotzs2mrms63gj7xt3fwsu73o9qx43e4s143u8if93sfz5f3t2dfj3866r32qyae33pgcwz407qwl37kyu83hrb5b2p49uf2vqcts37lf1f3fcqmc2oiflu3rvm3a3r8xqr3b7bsg327upt3cz4133ouzky3h62go2w9fld2vpl2q3e45oa2txfnu32tvvp3r9n6k3o99zr3lxg8k2m5j9237n1p63fwzt63yeix13qniwn2twt9d3gik0i3fxogf387awh358iqa2qw3oh2wx79t32u1c62sr61g2mqhv43sgapu3pgbbt3eqxvd2m4vbp3cyih936eq0h";

    private String userid = "", usertype = "STU", token = "00000", xm = "", uuid = "", md5 = "", xxmc = "";
    private BigInteger n, e, d;
    private int keyBytes;
    int httpAttempts = 0;
    int retryCount = 0;

    public String getXm() { return xm; }
    public String getXxmc() { return xxmc; }

    private static String md5hex(String s) {
        try {
            MessageDigest md = MessageDigest.getInstance("MD5");
            byte[] b = md.digest(s.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (byte x : b) sb.append(String.format("%02x", x & 0xff));
            return sb.toString();
        } catch (Exception ex) { throw new RuntimeException(ex); }
    }

    private static String unparam1(String cipher, String key) {
        int l = key.length();
        int g = (cipher.length() + 5) / 6;
        long[] groups = new long[g];
        String low = cipher.toLowerCase();
        for (int k = 0; k < g; k++) {
            long v = 0;
            String part = low.substring(k * 6, Math.min(k * 6 + 6, low.length()));
            for (int i = 0; i < part.length(); i++) v = v * 36 + B36.indexOf(part.charAt(i));
            groups[k] = v;
        }
        for (int l2 = 3 * (g - 1) + 1; l2 <= 3 * g; l2++) {
            int w = 3 * l2 - 9 * (g - 1);
            if (w <= 0) continue;
            long limit = 1;
            for (int i = 0; i < w; i++) limit *= 10;
            if (groups[g - 1] >= limit) continue;
            StringBuilder digits = new StringBuilder();
            for (int i = 0; i < g - 1; i++) digits.append(String.format("%09d", groups[i]));
            String last = String.valueOf(groups[g - 1]);
            while (last.length() < w) last = "0" + last;
            digits.append(last);
            int ceil2 = ((digits.length() + 2) / 3) * 6 % l;
            StringBuilder out = new StringBuilder();
            boolean ok = true;
            for (int i = 0; i < digits.length() / 3; i++) {
                int v = Integer.parseInt(digits.substring(i * 3, i * 3 + 3));
                int code = ((v - key.charAt(i % l) - ceil2) % 1000 + 1000) % 1000;
                if (code < 32 || code >= 127) { ok = false; break; }
                out.append((char) code);
            }
            if (ok && out.length() == l2) return out.toString();
        }
        throw new RuntimeException("unparam1 failed");
    }

    private static String base36(long v) {
        if (v == 0) return "0";
        StringBuilder sb = new StringBuilder();
        while (v > 0) { sb.append(B36.charAt((int) (v % 36))); v /= 36; }
        return sb.reverse().toString();
    }

    private static String param1(String plain, String key) {
        int l = key.length(), l2 = plain.length();
        if (l == 0 || l2 == 0) return plain;
        int ceil2 = ((l2 + 2) / 3) * 6 % l;
        StringBuilder digits = new StringBuilder();
        for (int i = 0; i < l2; i++) {
            int v = plain.charAt(i) + key.charAt(i % l) + ceil2;
            String s = String.valueOf(v);
            if (s.length() > 3) s = s.substring(s.length() - 3);
            while (s.length() < 3) s = "0" + s;
            digits.append(s);
        }
        StringBuilder out = new StringBuilder();
        String ds = digits.toString();
        for (int i = 0; i < ds.length(); i += 9) {
            String chunk = ds.substring(i, Math.min(i + 9, ds.length()));
            String t = base36(Long.parseLong(chunk));
            if (t.length() > 6) t = t.substring(t.length() - 6);
            while (t.length() < 6) t = "0" + t;
            out.append(t);
        }
        return out.toString();
    }

    private static String param2(String plain) {
        String h = md5hex(plain);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < h.length(); i++) {
            if (i == 2 || i == 9 || i == 16 || i == 24) continue;
            sb.append(h.charAt(i));
        }
        return md5hex(sb.toString());
    }

    private static String escape(String s) {
        String safe = "-_.!~*'()";
        StringBuilder out = new StringBuilder();
        for (int i = 0; i < s.length(); i++) {
            char ch = s.charAt(i);
            int c = ch;
            boolean asciiAlnum = (c >= '0' && c <= '9') || (c >= 'a' && c <= 'z') || (c >= 'A' && c <= 'Z');
            if (c < 128 && (asciiAlnum || safe.indexOf(ch) >= 0)) out.append(ch);
            else if (c <= 127) out.append(String.format("%%%02X", c));
            else out.append(String.format("%%u%04X", c));
        }
        return out.toString();
    }

    private static byte[] pkcs1Pad(byte[] msg, int size) {
        byte[] out = new byte[size];
        out[0] = 0x00; out[1] = 0x01;
        for (int i = 2; i < size - msg.length - 1; i++) out[i] = (byte) 0xff;
        out[size - msg.length - 1] = 0x00;
        System.arraycopy(msg, 0, out, size - msg.length, msg.length);
        return out;
    }

    private static byte[] modPowBytes(BigInteger base, BigInteger exp, BigInteger mod, int k) {
        byte[] raw = base.modPow(exp, mod).toByteArray();
        byte[] out = new byte[k];
        if (raw.length >= k) {
            System.arraycopy(raw, raw.length - k, out, 0, k);
        } else {
            System.arraycopy(raw, 0, out, k - raw.length, raw.length);
        }
        return out;
    }

    private String rsaPub(byte[] msg) {
        return b64u(modPowBytes(new BigInteger(1, pkcs1Pad(msg, keyBytes)), e, n, keyBytes));
    }

    private String rsaPriv(byte[] msg) {
        return b64u(modPowBytes(new BigInteger(1, pkcs1Pad(msg, keyBytes)), d, n, keyBytes));
    }

    private static String b64u(byte[] b) {
        return Base64.encodeToString(b, Base64.URL_SAFE | Base64.NO_WRAP | Base64.NO_PADDING);
    }

    private void loadKeys() throws Exception {
        String pubB64 = unparam1(PUB_OBF, DM_KEY);
        String privB64 = unparam1(PRIV_OBF, DM_KEY);
        byte[] pubDer = Base64.decode(pubB64, Base64.URL_SAFE);
        byte[] privDer = Base64.decode(privB64, Base64.URL_SAFE);
        KeyFactory kf = KeyFactory.getInstance("RSA");
        PublicKey pub = kf.generatePublic(new X509EncodedKeySpec(pubDer));
        PrivateKey priv = kf.generatePrivate(new PKCS8EncodedKeySpec(privDer));
        RSAPublicKey rp = (RSAPublicKey) pub;
        this.n = rp.getModulus();
        this.e = rp.getPublicExponent();
        this.d = ((RSAPrivateCrtKey) priv).getPrivateExponent();
        this.keyBytes = (this.n.bitLength() + 7) / 8;
    }

    private String envelopeJsonStr(String plain, String token) throws Exception {
        String ts = String.valueOf(System.currentTimeMillis() / 1000L);
        Random r = new Random();
        StringBuilder eb = new StringBuilder();
        for (int i = 0; i < 16; i++) eb.append(ECHO_CHARS.charAt(r.nextInt(ECHO_CHARS.length())));
        String echo = eb.toString();
        String p = param1(plain, DM_KEY);
        String p2 = param2(plain);
        String secret = rsaPub(DM_KEY.getBytes(StandardCharsets.UTF_8));
        String sigMd5 = md5hex("param=" + p + "&param2=&timestamp=" + ts + "&echo=" + echo + secret);
        String sig = rsaPriv(sigMd5.getBytes(StandardCharsets.UTF_8));
        LinkedHashMap<String, String> f = new LinkedHashMap<>();
        f.put("param", p); f.put("param2", p2); f.put("timestamp", ts); f.put("echo", echo);
        f.put("encrptSecretKey", secret); f.put("xqerSign", sig); f.put("token", token);
        f.put("appinfo", APP_INFO); f.put("appsjxh", "Android");
        StringBuilder body = new StringBuilder();
        for (Map.Entry<String, String> en : f.entrySet()) {
            if (body.length() > 0) body.append('&');
            body.append(en.getKey()).append('=').append(URLEncoder.encode(en.getValue(), "UTF-8"));
        }
        return body.toString();
    }

    private static String percentDecode(String s) {
        ByteArrayOutputStream bos = new ByteArrayOutputStream();
        int i = 0, len = s.length();
        while (i < len) {
            char c = s.charAt(i);
            if (c == '%' && i + 2 < len) {
                try {
                    bos.write(Integer.parseInt(s.substring(i + 1, i + 3), 16));
                    i += 3; continue;
                } catch (Exception ignore) { }
            }
            try { bos.write(String.valueOf(c).getBytes(StandardCharsets.UTF_8)); } catch (Exception ignore) { }
            i++;
        }
        return new String(bos.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String decodeResp(String text) throws Exception {
        String t = text.trim();
        if (t.startsWith("\ufeff")) t = t.substring(1);
        if (t.startsWith("{") || t.startsWith("[")) return t;
        String txt = percentDecode(t).replace(' ', '+');
        String b = txt.replace('-', '+').replace('_', '/');
        while (b.length() % 4 != 0) b = b + "=";
        byte[] ct = Base64.decode(b, Base64.DEFAULT);
        if (ct.length == 0 || ct.length % 16 != 0) return t;
        Cipher cipher = Cipher.getInstance("AES/CBC/PKCS5Padding");
        SecretKeySpec keySpec = new SecretKeySpec(RESP_KEY.getBytes(StandardCharsets.UTF_8), "AES");
        cipher.init(Cipher.DECRYPT_MODE, keySpec, new IvParameterSpec(RESP_IV.getBytes(StandardCharsets.UTF_8)));
        byte[] pt = cipher.doFinal(ct);
        return new String(pt, StandardCharsets.UTF_8);
    }

    private JSONObject post(String plain, String token) throws Exception {
        Exception last = null;
        final int maxTry = 4;
        for (int attempt = 0; attempt < maxTry; attempt++) {
            if (attempt > 0) retryCount++;
            httpAttempts++;
            try {
                String body = envelopeJsonStr(plain, token);
                HttpURLConnection conn = (HttpURLConnection) new URL(API_URL).openConnection();
                conn.setRequestMethod("POST");
                conn.setConnectTimeout(15000);
                conn.setReadTimeout(25000);
                conn.setDoOutput(true);
                conn.setRequestProperty("User-Agent", "okhttp/3.10.0");
                conn.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                OutputStream os = conn.getOutputStream();
                os.write(body.getBytes(StandardCharsets.UTF_8));
                os.flush(); os.close();
                int code = conn.getResponseCode();
                InputStream is = code >= 400 ? conn.getErrorStream() : conn.getInputStream();
                if (is == null) throw new RuntimeException("服务器返回空响应（HTTP " + code + "）");
                ByteArrayOutputStream bos = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int r;
                while ((r = is.read(buf)) > 0) bos.write(buf, 0, r);
                is.close();
                String text = new String(bos.toByteArray(), StandardCharsets.UTF_8);
                if (code >= 500 || code == 429) throw new RuntimeException("服务器繁忙（HTTP " + code + "）");
                if (code >= 400) throw new RuntimeException("请求被拒绝（HTTP " + code + "）");
                if (text.trim().isEmpty()) throw new RuntimeException("服务器返回空响应");
                return new JSONObject(decodeResp(text));
            } catch (Exception ex) {
                last = ex;
                if (attempt < maxTry - 1) {
                    try { Thread.sleep(700L + attempt * 900L); } catch (InterruptedException ignore) { }
                }
            }
        }
        String msg = last == null ? "未知错误" : last.getMessage();
        if (msg == null || msg.isEmpty()) msg = "网络异常";
        throw new RuntimeException("接口请求失败：" + msg + "（已重试 " + (maxTry - 1) + " 次）");
    }

    public JSONObject login(String user, String password, String xxdm) throws Exception {
        loadKeys();
        String plain = "loginId=" + user + "&xxdm=" + xxdm + "&pwd=" + escape(password) +
                "&pwdsfzm=1&action=getLoginInfoNew&zddl=1&isky=1&sjbz=&sswl=&sjxh=Android&os=android&xtbb=11&loginmode=0&appver=" + APP_VER;
        JSONObject j = post(plain, "00000");
        String flag = String.valueOf(j.opt("flag"));
        if (!"0".equals(flag)) {
            String m = j.optString("msg", "");
            if (m == null || m.trim().isEmpty()) m = "学号或密码不正确";
            throw new RuntimeException("登录失败：" + m + "（请检查学号、喜鹊儿密码是否正确）");
        }
        token = j.optString("token", "00000");
        userid = j.optString("userid", "");
        usertype = j.optString("usertype", "");
        if (usertype.isEmpty()) usertype = "STU";
        xm = j.optString("xm", "");
        uuid = j.optString("uuid", "");
        JSONObject cache = j.optJSONObject("cache");
        md5 = cache == null ? "" : cache.optString("md5", "");
        xxmc = j.optString("xxmc", "");
        return j;
    }

    private JSONObject getKbWeek(String xnxq, int week) throws Exception {
        return getKb(xnxq, String.valueOf(week));
    }

    /** week 传 null 时由服务端按当前周返回（响应里的 zc 才是真实本周）。 */
    private JSONObject getKb(String xnxq, String week) throws Exception {
        String plain = "userId=" + userid + "&usertype=" + usertype + "&action=getKb&step=kbdetail_bz&xnxq=" + xnxq +
                (week == null ? "" : "&week=" + week) +
                "&xqerxm=" + escape(xm) + "&uuid=" + uuid + "&md5=" + md5;
        return post(plain, token);
    }

    private static Set<Integer> parseWeeks(String s) {
        Set<Integer> out = new TreeSet<>();
        if (s == null) return out;
        s = s.replace("周", ",").replace("，", ",");
        for (String part : s.split(",")) {
            part = part.trim();
            if (part.isEmpty()) continue;
            java.util.regex.Matcher m = java.util.regex.Pattern.compile("^(\\d+)-(\\d+)$").matcher(part);
            if (m.matches()) {
                int a = Integer.parseInt(m.group(1)), b = Integer.parseInt(m.group(2));
                for (int i = a; i <= b && i <= 60; i++) out.add(i);
            } else if (part.matches("\\d+")) {
                out.add(Integer.parseInt(part));
            }
        }
        return out;
    }

    static class Course {
        String name, teacher, room;
        int day, start, end;
        TreeSet<Integer> weeks = new TreeSet<>();
    }

    public static JSONObject sync(String user, String password, String term) throws Exception {
        long t0 = System.currentTimeMillis();
        XdianSyncer c = new XdianSyncer();
        c.login(user, password, SchoolConfig.XXDM);
        HashMap<String, Course> merged = new HashMap<>();
        int maxzc = 20;
        int okWeeks = 0;
        String startDate = "", curWeek = "", xn = "", xq = "";
        for (int wk = 1; wk <= 20; wk++) {
            JSONObject d = null;
            try {
                d = c.getKbWeek(term, wk);
            } catch (Exception e) {
                continue;
            }
            if (d != null) {
                okWeeks++;
                if (startDate.isEmpty()) startDate = d.optString("qssj", "");
                if (curWeek.isEmpty()) curWeek = d.optString("zc", "");
                if (xn.isEmpty()) xn = d.optString("xn", "");
                if (xq.isEmpty()) xq = d.optString("xq", "");
                int mz = d.optInt("maxzc", maxzc);
                if (mz > 0) maxzc = mz;
                for (int day = 1; day <= 7; day++) {
                    JSONArray arr = d.optJSONArray("week" + day);
                    if (arr == null) continue;
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject it = arr.optJSONObject(i);
                        if (it == null) continue;
                        String jcdm = it.optString("jcdm", "");
                        int start = Integer.MAX_VALUE, end = -1;
                        for (String x : jcdm.split(",")) {
                            x = x.trim();
                            if (x.matches("\\d+")) {
                                int v = Integer.parseInt(x);
                                if (v < start) start = v;
                                if (v > end) end = v;
                            }
                        }
                        if (end < 0) continue;
                        String name = it.optString("kcmc", "").trim();
                        if (name.isEmpty()) continue;
                        String room = it.optString("skdd", "");
                        java.util.regex.Matcher m = java.util.regex.Pattern.compile("\\[(.*?)\\]").matcher(room);
                        if (m.find()) room = m.group(1);
                        String teacher = it.optString("rkjs", "").trim();
                        Set<Integer> wset = parseWeeks(it.optString("skzs", ""));
                        if (wset.isEmpty()) wset.add(wk);
                        String key = name + "|" + day + "|" + start + "|" + end + "|" + teacher + "|" + room;
                        Course co = merged.get(key);
                        if (co == null) {
                            co = new Course();
                            co.name = name; co.teacher = teacher; co.room = room;
                            co.day = day; co.start = start; co.end = end;
                            merged.put(key, co);
                        }
                        for (int w : wset) if (w >= 1) co.weeks.add(w);
                    }
                }
            }
            if (wk >= maxzc) break;
            try { Thread.sleep(250); } catch (InterruptedException ignore) { }
        }
        if (okWeeks == 0) throw new RuntimeException("连续重试后仍无法获取课表，请检查网络或稍后再试");
        List<Course> list = new ArrayList<>(merged.values());
        Collections.sort(list, new Comparator<Course>() {
            public int compare(Course a, Course b) {
                if (a.day != b.day) return a.day - b.day;
                if (a.start != b.start) return a.start - b.start;
                return a.name.compareTo(b.name);
            }
        });
        JSONArray courses = new JSONArray();
        for (Course co : list) {
            JSONArray ws = new JSONArray();
            for (int w : co.weeks) if (w >= 1 && w <= maxzc) ws.put(w);
            if (ws.length() == 0) continue;
            JSONObject o = new JSONObject();
            o.put("name", co.name); o.put("teacher", co.teacher); o.put("room", co.room);
            o.put("day", co.day); o.put("start", co.start); o.put("end", co.end);
            o.put("weeks", ws);
            courses.put(o);
        }
        JSONObject res = new JSONObject();
        res.put("ok", true);
        res.put("courses", courses);
        res.put("count", courses.length());
        res.put("maxzc", maxzc);
        res.put("xxmc", c.getXxmc());
        res.put("xm", c.getXm());
        res.put("term", term);
        res.put("startDate", startDate);
        res.put("currentWeek", curWeek);
        JSONObject diag = new JSONObject();
        diag.put("elapsedMs", System.currentTimeMillis() - t0);
        diag.put("httpRequests", c.httpAttempts);
        diag.put("retries", c.retryCount);
        diag.put("okWeeks", okWeeks);
        diag.put("maxWeek", maxzc);
        diag.put("courseCount", courses.length());
        res.put("diagnostics", diag);
        if (!xn.isEmpty()) res.put("schoolTerm", xn + xq);
        return res;
    }

    private JSONObject callAuthParams(String action, String extraParams) throws Exception {
        String plain = "userId=" + userid + "&usertype=" + usertype + "&action=" + action +
                (extraParams.isEmpty() ? "" : "&" + extraParams) +
                "&xqerxm=" + escape(xm) + "&uuid=" + uuid + "&md5=" + md5;
        return post(plain, token);
    }

    private static String stripCourseCode(String raw) {
        String t = raw == null ? "" : raw.trim();
        if (t.startsWith("[")) {
            int i = t.indexOf(']');
            if (i > 0 && i < t.length()) return t.substring(i + 1).trim();
        }
        return t;
    }

    /** 考试安排：oriKsap/list + detail，取最近两个学期的所有轮次。 */
    public static JSONObject fetchExams(String user, String password) throws Exception {
        XdianSyncer c = new XdianSyncer();
        c.login(user, password, SchoolConfig.XXDM);
        JSONObject list = c.callAuthParams("oriKsap", "step=list");
        JSONArray terms = list.optJSONArray("xnxq");
        JSONArray out = new JSONArray();
        java.util.HashSet<String> seen = new java.util.HashSet<>();
        if (terms != null) {
            for (int ti = 0; ti < terms.length() && ti < 2; ti++) {
                JSONObject t = terms.optJSONObject(ti);
                if (t == null) continue;
                String dm = t.optString("dm", ""), mc = t.optString("mc", "");
                JSONArray lcs = t.optJSONArray("kslc");
                if (lcs == null) continue;
                for (int li = 0; li < lcs.length(); li++) {
                    JSONObject lc = lcs.optJSONObject(li);
                    if (lc == null) continue;
                    String lcdm = lc.optString("lcdm", ""), lcmc = lc.optString("lcmc", "");
                    JSONObject det;
                    try {
                        det = c.callAuthParams("oriKsap", "step=detail&xnxq=" + dm + "&kslc=" + lcdm);
                    } catch (Exception e) { continue; }
                    JSONArray arr = det.optJSONArray("ksap");
                    if (arr == null) continue;
                    for (int i = 0; i < arr.length(); i++) {
                        JSONObject it = arr.optJSONObject(i);
                        if (it == null) continue;
                        String name = stripCourseCode(it.optString("kcmc", ""));
                        String time = it.optString("kssj", "");
                        String place = it.optString("ksdd", "");
                        String seat = it.optString("zwh", "");
                        String key = name + "|" + time + "|" + place + "|" + seat + "|" + dm + "|" + lcdm;
                        if (seen.contains(key)) continue;
                        seen.add(key);
                        JSONObject o = new JSONObject();
                        o.put("name", name);
                        o.put("time", time);
                        o.put("place", place);
                        o.put("seat", seat);
                        o.put("type", it.optString("khfs", ""));
                        o.put("credit", it.optString("xf", ""));
                        o.put("round", lcmc);
                        o.put("term", dm);
                        o.put("termName", mc);
                        out.put(o);
                    }
                }
            }
        }
        JSONObject res = new JSONObject();
        res.put("ok", true);
        res.put("exams", out);
        res.put("count", out.length());
        res.put("xxmc", c.getXxmc());
        res.put("xm", c.getXm());
        return res;
    }

    private static JSONArray firstArrayList(JSONObject o) {
        if (o == null) return null;
        String[] keys = {"resultset", "resultSet", "list", "cjList", "data", "rows"};
        for (String k : keys) {
            JSONArray a = o.optJSONArray(k);
            if (a != null && a.length() > 0) return a;
        }
        return null;
    }

    /**
     * 成绩查询：getStucj/xnxq 取有成绩的学期 → oriXscjfb/getSkbj_xscjfb 取教学班 →
     * oriXscjfb/getYscjfb_xscjfb 取该教学班成绩明细。
     * 三步参数与开源协议 XqFeatures.kt 对齐（缺 xxdm/gh 时接口会返回空 resultset）。
     */
    public static JSONObject fetchGrades(String user, String password, String onlyTerm) throws Exception {
        XdianSyncer c = new XdianSyncer();
        c.login(user, password, SchoolConfig.XXDM);
        String gh = c.userid == null ? "" : c.userid;
        int cut = gh.indexOf('_');
        if (cut >= 0 && cut + 1 < gh.length()) gh = gh.substring(cut + 1);
        JSONObject termRes = c.callAuthParams("getStucj", "step=xnxq&xxdm=" + SchoolConfig.XXDM);
        JSONArray terms = termRes.optJSONArray("xnxq");
        JSONArray rows = new JSONArray();
        int termCount = 0;
        java.util.HashSet<String> seenRow = new java.util.HashSet<>();
        if (terms != null) {
            for (int ti = 0; ti < terms.length() && termCount < 8; ti++) {
                JSONObject t = terms.optJSONObject(ti);
                if (t == null) continue;
                String dm = t.optString("dm", ""), mc = t.optString("mc", "");
                if (onlyTerm != null && !onlyTerm.isEmpty() && !onlyTerm.equals(dm)) continue;
                termCount++;
                JSONArray cls;
                try {
                    JSONObject clsRes = c.callAuthParams("oriXscjfb",
                            "step=getSkbj_xscjfb&xxdm=" + SchoolConfig.XXDM + "&xnxq=" + dm + "&gh=" + gh);
                    cls = clsRes.optJSONArray("resultset");
                    if (cls == null) cls = clsRes.optJSONArray("resultSet");
                } catch (Exception e) {
                    continue;
                }
                if (cls == null) continue;
                for (int ci = 0; ci < cls.length() && rows.length() < 120; ci++) {
                    JSONObject cs = cls.optJSONObject(ci);
                    if (cs == null) continue;
                    String kcdm = cs.optString("kcdm", "");
                    String skbjdm = cs.optString("skbjdm", "");
                    String rowKey = dm + "|" + kcdm + "|" + skbjdm;
                    if (kcdm.isEmpty() || seenRow.contains(rowKey)) continue;
                    seenRow.add(rowKey);
                    JSONObject detail = null;
                    try {
                        detail = c.callAuthParams("oriXscjfb",
                                "step=getYscjfb_xscjfb&xnxq=" + dm + "&gh=" + gh + "&kcdm=" + kcdm + "&skbjdm=" + skbjdm);
                    } catch (Exception ignore) { }
                    JSONArray list = firstArrayList(detail);
                    JSONObject row = new JSONObject();
                    row.put("term", dm);
                    row.put("termName", mc);
                    row.put("kcdm", kcdm);
                    row.put("skbjdm", skbjdm);
                    JSONArray items = new JSONArray();
                    if (list != null) {
                        JSONObject first = list.optJSONObject(0);
                        if (first != null) {
                            Iterator<String> it = first.keys();
                            while (it.hasNext() && items.length() < 14) {
                                String k = it.next();
                                Object v = first.opt(k);
                                if (v == null || v == JSONObject.NULL) continue;
                                String sv = String.valueOf(v).trim();
                                if (sv.isEmpty() || "null".equals(sv)) continue;
                                JSONObject kv = new JSONObject();
                                kv.put("k", k);
                                kv.put("v", sv);
                                items.put(kv);
                            }
                        }
                    }
                    row.put("items", items);
                    rows.put(row);
                    try { Thread.sleep(120); } catch (InterruptedException ignore) { }
                }
                if (onlyTerm != null && !onlyTerm.isEmpty()) break;
            }
        }
        JSONObject res = new JSONObject();
        res.put("ok", true);
        res.put("grades", rows);
        res.put("count", rows.length());
        res.put("termCount", termCount);
        res.put("xxmc", c.getXxmc());
        res.put("xm", c.getXm());
        return res;
    }

    private static String fmtDate(Calendar cal) {
        return new SimpleDateFormat("yyyy-MM-dd", Locale.CHINA).format(cal.getTime());
    }

    /**
     * 校历：getXtgn/xnxq 取学期列表与当前学期；再不带 week 取一次 getKb 得到真实当前周与
     * 当前周周一 qssj，按「第1周周一 = qssj - (当前周-1)*7」反推学期开学日。
     */
    public static JSONObject fetchCalendar(String user, String password) throws Exception {
        XdianSyncer c = new XdianSyncer();
        c.login(user, password, SchoolConfig.XXDM);
        JSONObject tn = c.callAuthParams("getXtgn", "step=xnxq");
        JSONArray raw = tn.optJSONArray("xnxq");
        JSONArray terms = new JSONArray();
        String curTerm = "", curTermName = "";
        if (raw != null) {
            for (int i = 0; i < raw.length(); i++) {
                JSONObject t = raw.optJSONObject(i);
                if (t == null) continue;
                String dm = t.optString("dm", ""), mc = t.optString("mc", "");
                boolean cur = "1".equals(t.optString("dqxq", ""));
                JSONObject o = new JSONObject();
                o.put("dm", dm); o.put("mc", mc); o.put("current", cur);
                terms.put(o);
                if (cur) { curTerm = dm; curTermName = mc; }
            }
        }
        if (curTerm.isEmpty() && terms.length() > 0) {
            JSONObject t0 = terms.optJSONObject(0);
            curTerm = t0.optString("dm", ""); curTermName = t0.optString("mc", "");
        }
        JSONObject kb = null;
        try { kb = c.getKb(curTerm, null); } catch (Exception ignore) { }
        int curWeek = 1, maxWeek = 20;
        String startDate = "", qssj = "";
        if (kb != null) {
            qssj = kb.optString("qssj", "");
            curWeek = kb.optInt("zc", 1);
            if (curWeek < 1) curWeek = 1;
            maxWeek = kb.optInt("maxzc", 20);
            if (maxWeek < 1) maxWeek = 20;
            if (qssj.matches("\\d{4}-\\d{2}-\\d{2}")) {
                try {
                    Date d = new SimpleDateFormat("yyyy-MM-dd", Locale.CHINA).parse(qssj);
                    Calendar cal = Calendar.getInstance();
                    cal.setTime(d);
                    cal.add(Calendar.DAY_OF_MONTH, -7 * (curWeek - 1));
                    startDate = fmtDate(cal);
                } catch (Exception ignore) { }
            }
        }
        JSONObject res = new JSONObject();
        res.put("ok", true);
        res.put("terms", terms);
        res.put("currentTerm", curTerm);
        res.put("currentTermName", curTermName);
        res.put("currentWeek", curWeek);
        res.put("maxWeek", maxWeek);
        res.put("startDate", startDate);
        res.put("qssj", qssj);
        res.put("xxmc", c.getXxmc());
        res.put("xm", c.getXm());
        return res;
    }
}
