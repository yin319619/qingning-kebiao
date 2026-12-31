#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
青柠课表 · 烟台南山学院 课表自动抓取（喜鹊儿 / 青果云 接口版）

原理：直接调用「喜鹊儿」App 背后的青果云接口（https://api.xiqueer.com/manager/），
用学号 + 密码登录后拉取整学期每周课表，不需要浏览器、不需要抓包、不需要验证码。

用法：
  python crawl_timetable.py                       # 读环境变量 XQE_USER / XQE_PASS
  python crawl_timetable.py --user 学号 --pass 密码
  python crawl_timetable.py --user 学号 --pass 密码 --inject ../青柠课表.html
  python crawl_timetable.py --user 学号 --pass 密码 --term 20260 --out timetable.json

参数：
  --xxdm    学校代码（烟台南山学院 = 12332，默认）
  --term    学年学期代码，如 20260 = 2026-2027 学年第 1 学期（默认 20260）
  --weeks   只抓指定周次，如 1-18
  --inject  把抓到的课表写进指定的 web/index.html 本地副本（仅本机使用，勿提交真实课表）
  --out     输出 JSON 路径（默认 timetable.json）
"""
import argparse
import base64
import hashlib
import json
import os
import random
import re
import sys
import time
import urllib.parse

import requests

API_HOST = "https://api.xiqueer.com/manager/"
WAP_PATH = "wap/wapController.jsp"
APP_VER = "2.6.455"
APP_INFO = "android2.6.455"

# ---- 喜鹊儿协议常量（提取自公开 APK，用于请求信封加密/签名与响应解密）----
DM_KEY = "yt6n78"
_RESP_KEY = b"loginkeyapp93214"
_RESP_IV = b"12fg45gpsdfz34ab"
# 两个混淆串：经 _unparam1(·, DM_KEY) 解码后分别是 X.509 公钥 / PKCS#8 私钥（base64url）
_PUB_OBF = "39zvph3iaq6x2sq9m93709hb3dkhcw2nxfep3589gn35ssnt32u88t3402f0341ea735sky23phblt3fcdh83nof66310xyi2ww7ss3h4b6w3qo8dk3fxwzi3dkgkh3sf2pi3bse9m2ynoho39elho31mdjd37lniv32ubd13hq68v35tfuc40smfj2ynx023es5v72nc92u3zm53f36e3oa3h53q43qncqq3tmtl930gilf3z0ep437kbpm3r9nye2oj8x13fcb693r7s3p2wvza93pfbv63phzj43ko1713dl6s32xgelw3ra4y22qbgnu3x8hsh3lvucv3cehqy3fwdeg36ffgr2oiv0j3ph1lx3ov8uf3cypew2m642537m3022yod7e2qxy1z3pg24f3vg7ph3hp1db37m1fb35sd8a"
_PRIV_OBF = "39zvpj2xh1sn37lzvr2y1qdi33gr893ov2pn3qnz3b3seh3m32uumb2z8lkp3dkcpb3mgi7j3phsl43gi65b3588ov3nni0a32uogg2p4kmn2xit2f3h4iw12v48if34mm4l358gfs3q0qpb3x7yhx2oid8o32utvx327tx03o9shg31lyv83b6u0g37076h3es5vm31mi5n3w1vsj2qx9cy2vp0z23larw73qotzq2ppu3f3fz1u43tmxf83noia735skxn3sh5k03h4m0r3u84k53r8f8u3w0x4c3869us3hqceg2ojpux35tpvj2nx4lq32umxc2ncamy3q26f43nnoxx3wlxai3877sv3bsw053b5z5e3xtdc63noklm3hqkvy3tlemz3hqhtx311s273wm83o3rua902ww70x31n9xr3wn59630fgtb39zqav2w9imz3phhs03575dc3q3izq3gj3af33gy5d3q1t9r407m9x3tmndw3czsqq3q29i7341f1h2kdj8e38twxz2z9kb5407pc82xgg6v406l7f3la2eg2wab6d33evb23e5xpp3sfbz53ruiqo2mri533lx8i4340gcg3dkmq22ztr5i39eync3sfs7d32vij12kd31h32vlm63fc5sb3q25lh2qxht93q2ssn2wv4ep3sgejk2qavsk3420m32w9jfz3e5z9g3n2n9n3vgjbj3r7prd3fz8ts3sfwt33o9vl73lamgr3e6jaw39dvav2tch0t3knvtk3qokpd3pgm5p3t2b4g3b5m15387fhj32u7ih3u8xvr2riy7u3np66m3k3qgl3gkjsw3b6aps3b6wcd36ekni3cdlcf2nx5ei3es19f2wui1i3yekge328mha2ujn0x3fxnod3ambm0340jf02tblec30glou3fyvpn3luuve3phx8i2p5a543vfm4x2oiy2v3tn55v3r8vez3cdsap2mq8m43r8xqe3luvmq2xha9p39zgb0370r7m3gje363e6r1h2w97uv3fya2u30g9d83dkl8g3n1xrh3czdbp3otx1n3dklzx3koydl3fyorq3h4b6a2sr60z3fxt4i3hpwzv2z9qgk3r9zkb2w9pm72ui8wa2qbi6g3hrbwf3rten73588qa30gd8i3709i93ix1gt3e60u03o8hex3qo7m43nohhn3x7ogl357g5m3t1bmr3r968q406v9x3fcdhp3t1qai3584ue3eqvkz3gj7y73n41di3mgpvx3uuadh2nbqje2xiog231n28l32vdxm2xgj963fy7qt2mr522341fu735sk693n4fad37kh493qotzs2mrms63gj7xt3fwsu73o9qx43e4s143u8if93sfz5f3t2dfj3866r32qyae33pgcwz407qwl37kyu83hrb5b2p49uf2vqcts37lf1f3fcqmc2oiflu3rvm3a3r8xqr3b7bsg327upt3cz4133ouzky3h62go2w9fld2vpl2q3e45oa2txfnu32tvvp3r9n6k3o99zr3lxg8k2m5j9237n1p63fwzt63yeix13qniwn2twt9d3gik0i3fxogf387awh358iqa2qw3oh2wx79t32u1c62sr61g2mqhv43sgapu3pgbbt3eqxvd2m4vbp3cyih936eq0h"

B36 = "0123456789abcdefghijklmnopqrstuvwxyz"
_ECHO_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ1234567890"


def _md5hex(s: str) -> str:
    return hashlib.md5(s.encode("utf-8")).hexdigest()


def _base36(n: int) -> str:
    if n == 0:
        return "0"
    out = ""
    while n:
        out = B36[n % 36] + out
        n //= 36
    return out


def _param1(plain: str, key: str) -> str:
    l, l2 = len(key), len(plain)
    if not l or not l2:
        return plain
    ceil2 = ((l2 + 2) // 3) * 6 % l
    digits = []
    for i in range(1, l2 + 1):
        v = ord(plain[i - 1]) + ord(key[(i - 1) % l]) + ceil2
        digits.append(str(v)[-3:].rjust(3, "0"))
    digits = "".join(digits)
    out = []
    for i in range(0, len(digits), 9):
        t = _base36(int(digits[i:i + 9]))
        out.append(t[-6:].rjust(6, "0"))
    return "".join(out)


def _unparam1(cipher: str, key: str) -> str:
    l = len(key)
    g = (len(cipher) + 5) // 6
    groups = []
    for k in range(g):
        n = 0
        for ch in cipher[k * 6:k * 6 + 6].lower():
            n = n * 36 + B36.index(ch)
        groups.append(n)
    for l2 in range(3 * (g - 1) + 1, 3 * g + 1):
        w = 3 * l2 - 9 * (g - 1)
        if groups[-1] >= 10 ** w:
            continue
        digits = "".join(f"{x:09d}" for x in groups[:-1]) + str(groups[-1]).rjust(w, "0")
        ceil2 = ((len(digits) + 2) // 3) * 6 % l
        out = []
        ok = True
        for i in range(len(digits) // 3):
            v = int(digits[i * 3:i * 3 + 3])
            code = (v - ord(key[i % l]) - ceil2) % 1000
            if not 32 <= code < 127:
                ok = False
                break
            out.append(chr(code))
        if ok and len(out) == l2:
            return "".join(out)
    raise ValueError("unparam1 failed")


def _param2(plain: str) -> str:
    h = _md5hex(plain)
    h2 = "".join(c for i, c in enumerate(h) if i not in (2, 9, 16, 24))
    return _md5hex(h2)


def _escape(s: str) -> str:
    out = []
    safe = set("-_.!~*'()")
    for ch in s:
        c = ord(ch)
        if c < 128 and (ch.isalnum() or ch in safe):
            out.append(ch)
        elif c <= 127:
            out.append("%%%02X" % c)
        else:
            out.append("%%u%04X" % c)
    return "".join(out)


def _pkcs1_pad(msg: bytes, size: int) -> bytes:
    return b"\x00\x01" + b"\xff" * (size - len(msg) - 3) + b"\x00" + msg


class XqeClient:
    def __init__(self, xxdm="12332", timeout=25):
        self.xxdm = str(xxdm)
        self.timeout = timeout
        self.s = requests.Session()
        self.s.headers.update({"User-Agent": "okhttp/3.10.0",
                               "Content-Type": "application/x-www-form-urlencoded"})
        self.n = None
        self.d = None
        self.userid = self.usertype = self.token = self.xm = self.uuid = self.md5 = self.xxmc = ""

    def _load_keys(self):
        from cryptography.hazmat.primitives.serialization import load_der_private_key, load_der_public_key

        def b64d(x):
            return base64.urlsafe_b64decode(x + "=" * (-len(x) % 4))

        self.pub = load_der_public_key(b64d(_unparam1(_PUB_OBF, DM_KEY)))
        self.priv = load_der_private_key(b64d(_unparam1(_PRIV_OBF, DM_KEY)), None)
        self.n = self.pub.public_numbers().n
        self.d = self.priv.private_numbers().d

    def _rsa_pub(self, msg: bytes) -> bytes:
        k = (self.pub.key_size + 7) // 8
        m = int.from_bytes(_pkcs1_pad(msg, k), "big")
        return pow(m, self.pub.public_numbers().e, self.n).to_bytes(k, "big")

    def _rsa_priv(self, msg: bytes) -> bytes:
        k = (self.n.bit_length() + 7) // 8
        m = int.from_bytes(_pkcs1_pad(msg, k), "big")
        return pow(m, self.d, self.n).to_bytes(k, "big")

    @staticmethod
    def _b64u(b: bytes) -> str:
        return base64.urlsafe_b64encode(b).decode().rstrip("=")

    def _envelope(self, plain: str, token: str = "00000") -> dict:
        ts = str(int(time.time()))
        echo = "".join(random.choice(_ECHO_CHARS) for _ in range(16))
        p = _param1(plain, DM_KEY)
        p2 = _param2(plain)
        secret = self._b64u(self._rsa_pub(DM_KEY.encode()))
        sig_md5 = _md5hex("param=%s&param2=&timestamp=%s&echo=%s%s" % (p, ts, echo, secret))
        sig = self._b64u(self._rsa_priv(sig_md5.encode()))
        return {"param": p, "param2": p2, "timestamp": ts, "echo": echo,
                "encrptSecretKey": secret, "xqerSign": sig, "token": token,
                "appinfo": APP_INFO, "appsjxh": "Android"}

    @staticmethod
    def _decode_resp(text: str) -> str:
        t = text.strip().lstrip("\ufeff")
        if t.startswith("{") or t.startswith("["):
            return t
        from cryptography.hazmat.primitives.ciphers import Cipher, algorithms, modes
        txt = urllib.parse.unquote(t).replace(" ", "+")
        b = txt.replace("-", "+").replace("_", "/")
        b += "=" * (-len(b) % 4)
        ct = base64.b64decode(b)
        if len(ct) % 16:
            return t
        dec = Cipher(algorithms.AES(_RESP_KEY), modes.CBC(_RESP_IV)).decryptor()
        pt = dec.update(ct) + dec.finalize()
        return pt[:-pt[-1]].decode("utf-8")

    def _post(self, plain: str, token: str = "00000") -> dict:
        last = None
        for attempt in range(4):
            try:
                f = self._envelope(plain, token)
                body = "&".join("%s=%s" % (k, urllib.parse.quote_plus(v)) for k, v in f.items())
                r = self.s.post(API_HOST + WAP_PATH, data=body.encode(), timeout=self.timeout)
                return json.loads(self._decode_resp(r.text))
            except Exception as e:  # 偶发空响应/截断，重试
                last = e
                time.sleep(0.8 + attempt)
        raise RuntimeError("接口请求失败: %s" % last)

    def login(self, user: str, password: str) -> dict:
        self._load_keys()
        params = [("loginId", user), ("xxdm", self.xxdm), ("pwd", _escape(password)),
                  ("pwdsfzm", "1"), ("action", "getLoginInfoNew"), ("zddl", "1"), ("isky", "1"),
                  ("sjbz", ""), ("sswl", ""), ("sjxh", "Android"), ("os", "android"),
                  ("xtbb", "11"), ("loginmode", "0"), ("appver", APP_VER)]
        plain = "&".join("%s=%s" % (k, v) for k, v in params)
        j = self._post(plain, "00000")
        if str(j.get("flag")) != "0":
            raise RuntimeError("登录失败：%s（flag=%s）" % (j.get("msg", ""), j.get("flag")))
        self.token = j["token"]
        self.userid = j["userid"]
        self.usertype = j.get("usertype") or "STU"
        self.xm = j.get("xm", "")
        self.uuid = j.get("uuid", "")
        self.md5 = (j.get("cache") or {}).get("md5", "")
        self.xxmc = j.get("xxmc", "")
        return j

    def _auth_plain(self, action: str, params: dict) -> str:
        m = [("userId", self.userid), ("usertype", self.usertype), ("action", action)] + list(params.items())
        s = "&".join("%s=%s" % (k, v) for k, v in m)
        return s + "&xqerxm=%s&uuid=%s&md5=%s" % (_escape(self.xm), self.uuid, self.md5)

    def get_kb_week(self, xnxq: str, week: int) -> dict:
        return self._post(self._auth_plain("getKb", {"step": "kbdetail_bz", "xnxq": xnxq, "week": str(week)}), self.token)


def _parse_weeks(s: str):
    out = set()
    s = (s or "").replace("周", ",").replace("，", ",")
    for part in s.split(","):
        part = part.strip()
        m = re.match(r"^(\d+)-(\d+)$", part)
        if m:
            out.update(range(int(m.group(1)), int(m.group(2)) + 1))
        elif part.isdigit():
            out.add(int(part))
    return out


def fetch_term(client: XqeClient, xnxq: str, weeks=None) -> list:
    """抓取一个学期的所有周，合并成课程列表。"""
    merged = {}
    wks = list(weeks) if weeks else list(range(1, 21))
    maxzc = 20
    for wk in wks:
        try:
            d = client.get_kb_week(xnxq, wk)
        except Exception as e:
            print("  week %s 失败：%s，跳过" % (wk, e), file=sys.stderr)
            continue
        if not isinstance(d, dict):
            continue
        try:
            maxzc = int(d.get("maxzc") or maxzc)
        except Exception:
            pass
        for day in range(1, 8):
            for it in d.get("week%d" % day, []) or []:
                jc = [int(x) for x in str(it.get("jcdm", "")).split(",") if str(x).strip().isdigit()]
                if not jc:
                    continue
                start, end = min(jc), max(jc)
                wset = _parse_weeks(it.get("skzs", "")) or {wk}
                room = it.get("skdd", "") or ""
                m = re.search(r"\[(.*?)\]", room)
                if m:
                    room = m.group(1)
                key = (it.get("kcmc", "").strip(), day, start, end, it.get("rkjs", "").strip(), room)
                if not key[0]:
                    continue
                merged.setdefault(key, set()).update(w for w in wset if 1 <= w <= maxzc)
        print("  week %d/%d ok" % (wk, maxzc), file=sys.stderr)
        if weeks is None and wk >= maxzc:
            break
        time.sleep(0.25)
    out = [{"name": k[0], "teacher": k[4], "room": k[5], "day": k[1],
            "start": k[2], "end": k[3], "weeks": sorted(v)} for k, v in merged.items()]
    out.sort(key=lambda c: (c["day"], c["start"], c["name"]))
    return out


def inject_html(html_path: str, courses: list):
    """把课表写进新版网页的 qn-prefill 槽位（仅作用于本地文件，请勿提交含真实课表的 HTML）。"""
    html = open(html_path, encoding="utf-8").read()
    data = json.dumps(courses, ensure_ascii=False, separators=(",", ":"))
    slot = '<script id="qn-prefill">/*__QN_PREFILL__*/</script>'
    inject = '<script id="qn-prefill">window.__QN_PREFILL__=%s;</script>' % data
    if slot in html:
        new_html = html.replace(slot, inject, 1)
    else:
        # 兼容此前已注入过的文件，或旧版模板
        new_html, n = re.subn(r'<script id="qn-prefill">.*?</script>', lambda m: inject, html, count=1, flags=re.S)
        if not n:
            raise SystemExit("在 %s 里没找到 qn-prefill 槽位；请确认使用的是 v3.0 及以后的 web/index.html" % html_path)
    open(html_path, "w", encoding="utf-8").write(new_html)
    print("已更新 %s（%d 条排课）；如要分享网页，请勿上传含个人课表的版本" % (html_path, len(courses)))


def main():
    ap = argparse.ArgumentParser(description="青柠课表 · 喜鹊儿接口抓取（烟台南山学院）")
    ap.add_argument("--user", default=os.environ.get("XQE_USER", ""), help="学号")
    ap.add_argument("--pass", dest="pwd", default=os.environ.get("XQE_PASS", ""), help="密码")
    ap.add_argument("--xxdm", default="12332", help="学校代码（烟台南山学院=12332）")
    ap.add_argument("--term", default="20260", help="学年学期代码，如 20260")
    ap.add_argument("--weeks", default="", help="只抓指定周次，如 1-18")
    ap.add_argument("--out", default="timetable.json", help="输出 JSON 路径")
    ap.add_argument("--inject", default="", help="把课表写入指定 web/index.html 的本地副本（勿提交真实课表）")
    args = ap.parse_args()

    if not args.user or not args.pwd:
        print("请提供学号和密码：--user 学号 --pass 密码（或设置环境变量 XQE_USER / XQE_PASS）", file=sys.stderr)
        sys.exit(2)

    c = XqeClient(xxdm=args.xxdm)
    info = c.login(args.user, args.pwd)
    print("登录成功：%s %s（%s）" % (info.get("xxmc", ""), c.xm, c.userid))

    weeks = None
    if args.weeks:
        weeks = []
        for part in args.weeks.split(","):
            if "-" in part:
                a, b = part.split("-")
                weeks.extend(range(int(a), int(b) + 1))
            elif part.strip():
                weeks.append(int(part))
    courses = fetch_term(c, args.term, weeks)
    data = {"courses": courses, "xxdm": args.xxdm, "term": args.term,
            "student": args.user, "source": "xiqueer", "fetched_at": time.strftime("%Y-%m-%d %H:%M:%S")}
    with open(args.out, "w", encoding="utf-8") as f:
        json.dump(data, f, ensure_ascii=False, indent=1)
    print("已写入 %s：%d 条排课，%d 门课" % (args.out, len(courses), len({x["name"] for x in courses})))
    if args.inject:
        inject_html(args.inject, courses)


if __name__ == "__main__":
    main()
