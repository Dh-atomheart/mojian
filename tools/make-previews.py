#!/usr/bin/env python3
"""
生成 README 用的网页预览图与 Logo。

README 直接用 1080×1920 / 2480×3508 原图会让页面下载几十 MB；
这里按显示宽度的 2 倍生成 JPEG，正文用 HTML 控制在 260 / 420 px 显示。
原图仍保留在 samples/，点开预览图可跳转原图。

用法：python tools/make-previews.py
"""

from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "preview"

# (原图, 预览名, 预览宽度)
JOBS = [
    ("江雪-9x16.png", "jiangxue-9x16.jpg", 540),
    ("又判爭貓兒狀-9x16.png", "maoer-9x16.jpg", 540),
    ("还原作用-直排.png", "huanyuanzuoyong-16x9.jpg", 900),
    ("口供-繁体.png", "kougong-16x9.jpg", 900),
]

LOGO = ROOT / "src-tauri" / "icons" / "icon.png"
QUALITY = 88


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)

    for name, out_name, width in JOBS:
        src = ROOT / "samples" / name
        if not src.exists():
            print(f"skip (missing): {name}")
            continue
        img = Image.open(src).convert("RGB")
        height = round(img.height * width / img.width)
        img = img.resize((width, height), Image.LANCZOS)
        dst = OUT / out_name
        # subsampling=0 保留文字边缘，避免 JPEG 色度下采样把笔画糊掉
        img.save(dst, "JPEG", quality=QUALITY, optimize=True, subsampling=0)
        print(f"{dst.relative_to(ROOT)}  {width}x{height}  {dst.stat().st_size // 1024} KB")

    if LOGO.exists():
        logo = Image.open(LOGO).convert("RGBA").resize((256, 256), Image.LANCZOS)
        logo.save(OUT / "logo.png", "PNG", optimize=True)
        print(f"docs/preview/logo.png  256x256  {(OUT / 'logo.png').stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
