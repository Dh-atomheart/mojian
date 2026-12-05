from PIL import Image, ImageDraw, ImageFont
import os

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
FONT = os.path.join(ROOT, "font", "匯文明朝體.otf")
OUT = os.path.join(ROOT, "src-tauri", "icons")
os.makedirs(OUT, exist_ok=True)

S = 1024
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)

# 纸底圆角
paper = (244, 239, 228, 255)
d.rounded_rectangle([0, 0, S, S], radius=210, fill=paper)
d.rounded_rectangle([10, 10, S - 10, S - 10], radius=202, outline=(202, 188, 164, 255), width=3)

# 朱印
seal = (156, 52, 40, 255)
d.rounded_rectangle([232, 232, S - 232, S - 232], radius=26, fill=seal)
d.rounded_rectangle([252, 252, S - 252, S - 252], radius=16, outline=(244, 235, 220, 210), width=10)

f = ImageFont.truetype(FONT, 380)
ch = "墨"
bbox = d.textbbox((0, 0), ch, font=f)
w = bbox[2] - bbox[0]
h = bbox[3] - bbox[1]
d.text(((S - w) / 2 - bbox[0], (S - h) / 2 - bbox[1]), ch, font=f, fill=(246, 238, 222, 255))

img.save(os.path.join(OUT, "icon.png"))
for size in (32, 64, 128, 256, 512):
    img.resize((size, size), Image.LANCZOS).save(os.path.join(OUT, f"{size}x{size}.png"))
img.resize((256, 256), Image.LANCZOS).save(
    os.path.join(OUT, "icon.ico"),
    sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)],
)
print("icons ->", OUT)
