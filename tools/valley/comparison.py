"""Make an art-review sheet using the shipped portraits and in-game models."""

from pathlib import Path
import os
from PIL import Image, ImageDraw, ImageFont

names = ("mimi", "dad", "fox", "fish")
labels = ("咪猪头", "大猪头", "咪外婆", "小黄鱼")
fonts = [
    os.getenv("CJK_FONT"),
    "/System/Library/Fonts/PingFang.ttc",
    "/System/Library/Fonts/STHeiti Medium.ttc",
    "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
    "C:/Windows/Fonts/msyhbd.ttc",
]
path = next((p for p in fonts if p and Path(p).exists()), None)
if not path:
    print("No CJK system font found. To regenerate docs/crew-comparison.jpg, set CJK_FONT.")
    raise SystemExit(0)

label = ImageFont.truetype(path, 34)
legend = ImageFont.truetype(path, 29)
sheet = Image.new("RGB", (2056, 1200), "#fff9eb")
draw = ImageDraw.Draw(sheet)
dim = 470
mask = Image.new("L", (dim, dim))
ImageDraw.Draw(mask).rounded_rectangle((0, 0, dim - 1, dim - 1), radius=42, fill=255)
resample = Image.Resampling.LANCZOS
for n, (caption, y) in enumerate([("原头像", 49), ("立体形象", 612)]):
    text_width = draw.textlength(caption, font=legend) / 2
    for sign in (-1, 1):
        draw.line((1028 + sign * (text_width + 24), y, 1028 + sign * 184, y), "#d8b489", 2)
    draw.text((1028, y), caption, fill="#6c462b", font=legend, anchor="mm")
for i, name in enumerate(names):
    x = 46 + i * 498
    original = Image.open("public/portraits/" + name + ".png").convert("RGBA")
    panel = Image.new("RGBA", mask.size, "#fff9eb")
    panel.alpha_composite(original.resize(mask.size, resample))
    sheet.paste(panel.convert("RGB"), (x, 97), mask)

    with Image.open("public/valley/" + name + "-card.webp") as pilot:
        panel = pilot.resize(mask.size, resample)
    sheet.paste(panel.convert("RGB"), (x, 660), mask)
    draw.text((x + dim // 2, 1161), labels[i], fill="#183f52", font=label, anchor="mm")

out = Path("docs/crew-comparison.jpg")
out.parent.mkdir(exist_ok=True)
sheet.save(out, quality=95, subsampling=0)
sheet.resize((1028, 600), resample).save(Path(__file__).parent / "film" / "dossier.jpg", quality=93)
