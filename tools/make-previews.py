#!/usr/bin/env python3
"""
把 samples/ 里的样张压成 README 用的网页预览图。

README 直接用原图会让页面下载 20 MB 以上；这里按宽度 900 生成 JPEG，
正文用 <img width="450"> 显示，2 倍像素保证高分屏清晰。
原图仍保留在 samples/，点开预览图可跳转原图。

用法：python tools/make-previews.py
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "preview"

# (原图, 预览名)
JOBS = [
    ("静夜思-竖排.png", "jingyesi-vertical.jpg"),
    ("还原作用.png", "huanyuanzuoyong-portrait.jpg"),
    ("还原作用-直排.png", "huanyuanzuoyong-vertical.jpg"),
    ("口供-繁体.png", "kougong-traditional.jpg"),
    ("口供_闻一多.png", "kougong-portrait.jpg"),
]

WIDTH = 900
QUALITY = 88


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    for name, out_name in JOBS:
        src = ROOT / "samples" / name
        if not src.exists():
            print(f"skip (missing): {name}")
            continue
        img = Image.open(src).convert("RGB")
        height = round(img.height * WIDTH / img.width)
        img = img.resize((WIDTH, height), Image.LANCZOS)
        dst = OUT / out_name
        # subsampling=0 保留文字边缘，避免 JPEG 色度下采样把笔画糊掉
        img.save(dst, "JPEG", quality=QUALITY, optimize=True, subsampling=0)
        print(f"{dst.relative_to(ROOT)}  {WIDTH}x{height}  {dst.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
