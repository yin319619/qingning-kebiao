#!/usr/bin/env python3
"""Render a beautified GitHub Release body from docs/release/template.md."""
from __future__ import annotations
import argparse
import hashlib
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / "docs" / "release" / "template.md"


def human_size(n: int) -> str:
    if n >= 1024 * 1024:
        return f"{n / (1024 * 1024):.2f} MB"
    if n >= 1024:
        return f"{n / 1024:.1f} KB"
    return f"{n} B"


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--tag", required=True, help="release tag, e.g. v3.0.1")
    ap.add_argument("--apk", required=True)
    ap.add_argument("--web", required=True)
    ap.add_argument("--notes", default="", help="markdown file with version notes")
    ap.add_argument("--repo", default="yin319619/qingning-kebiao")
    ap.add_argument("--out", required=True)
    args = ap.parse_args()

    tag = args.tag
    apk = Path(args.apk)
    web = Path(args.web)
    notes_path = Path(args.notes) if args.notes else ROOT / "docs" / "release" / f"notes-{tag}.md"
    changelog = (
        notes_path.read_text(encoding="utf-8").strip()
        if notes_path.is_file()
        else "## 更新内容\n\n- 稳定性与体验优化"
    )
    apk_name = apk.name
    web_name = web.name
    values = {
        "{{TAG}}": tag,
        "{{APK_NAME}}": apk_name,
        "{{APK_SIZE}}": human_size(apk.stat().st_size),
        "{{APK_SHA256}}": sha256_file(apk),
        "{{APK_URL}}": f"https://github.com/{args.repo}/releases/download/{tag}/{apk_name}",
        "{{WEB_NAME}}": web_name,
        "{{WEB_SIZE}}": human_size(web.stat().st_size),
        "{{WEB_URL}}": f"https://github.com/{args.repo}/releases/download/{tag}/{web_name}",
        "{{BANNER_URL}}": f"https://raw.githubusercontent.com/{args.repo}/main/docs/release/banner-{tag}.png",
        "{{CHANGELOG}}": changelog,
    }
    body = TEMPLATE.read_text(encoding="utf-8")
    for key, val in values.items():
        body = body.replace(key, val)
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(body, encoding="utf-8")
    print(f"release body -> {out} ({len(body)} chars, apk {values['{{APK_SIZE}}']}, sha256 {values['{{APK_SHA256}}'][:12]}...)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
