from PIL import Image, ImageDraw
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
OUT = os.path.join(ROOT, "src-tauri", "icons")
os.makedirs(OUT, exist_ok=True)

S = 1024
SS = 4
W = S * SS

PAPER = (246, 241, 230, 255)
EDGE = (198, 184, 160, 90)
SEAL = (156, 58, 46, 255)
PAPER_LIGHT = (247, 236, 223, 255)

img = Image.new("RGBA", (W, W), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 纸底圆角
radius = int(0.205 * W)
d.rounded_rectangle([0, 0, W - 1, W - 1], radius=radius, fill=PAPER)
d.rounded_rectangle(
    [2 * SS, 2 * SS, W - 1 - 2 * SS, W - 1 - 2 * SS],
    radius=radius - 2 * SS,
    outline=EDGE,
    width=3 * SS,
)

# 圆朱印：三列纸色负形，右长左短，整体轻转一点
seal = Image.new("RGBA", (W, W), (0, 0, 0, 0))
sd = ImageDraw.Draw(seal)
size = 700 * SS
x0 = (W - size) / 2
y0 = (W - size) / 2
sd.ellipse([x0, y0, x0 + size, y0 + size], fill=SEAL)

# (中心 x, 顶部 y, 底部 y, 宽度)
columns = [
    (700 * SS, 300 * SS, 760 * SS, 70 * SS),
    (512 * SS, 300 * SS, 690 * SS, 60 * SS),
    (324 * SS, 300 * SS, 620 * SS, 50 * SS),
]
for cx, top, bottom, width in columns:
    sd.rounded_rectangle(
        [cx - width / 2, top, cx + width / 2, bottom],
        radius=width / 2,
        fill=PAPER_LIGHT,
    )

seal = seal.rotate(-1.4, resample=Image.BICUBIC, center=(W / 2, W / 2))
img.alpha_composite(seal)

img.resize((S, S), Image.LANCZOS).save(os.path.join(OUT, "icon.png"))
for size in (32, 64, 128, 256, 512):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f"{size}x{size}.png"))
img.resize((256, 256), Image.LANCZOS).save(
    os.path.join(OUT, "icon.ico"),
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)
print("icons ->", OUT)
