from PIL import Image, ImageFont, ImageDraw, ImageChops, ImageOps, ImageFilter
from pathlib import Path
import numpy as np


def stamp(words, colors, other):
    size = 316 if other else 277
    font = ImageFont.truetype("public/fonts/noto-display-900.ttf", size)
    offsets = [0, 1, -1, 8] if not other else [3, 0, 1, 9]
    angles = [5.6, 1, -0.7, -4.1] if not other else [3.0, -1.0, -3.8, -12]
    parts = []
    for idx, char in enumerate(words):
        span = font.getbbox(char)
        box = (span[2] - span[0], span[3] - span[1])
        parts.append((char, box, span, angles[idx]))

    def mask(stroke=0):
        z = Image.new("L", (1560, 540))
        x = 144
        for idx, (char, (w, h), span, angle) in enumerate(parts):
            m = Image.new("L", (542, 542))
            ImageDraw.Draw(m).text(
                (271 - w // 2 - span[0], 271 - h // 2 - span[1]),
                char,
                fill=255,
                stroke_width=stroke,
                stroke_fill=255,
                font=font,
            )
            m = m.rotate(angle, resample=Image.Resampling.BICUBIC)
            tmp = Image.new("L", z.size)
            tmp.paste(m, (round(x + w / 2) - 271, -14 + offsets[idx]))
            z = ImageChops.lighter(tmp, z)
            x += w + 17 if idx != 2 or not other else w + 18
        return z

    def offset(m, y):
        return ImageChops.offset(m, 0, y)

    def diff(m, y):
        return ImageChops.subtract(m, offset(m, y))

    face = mask(0)
    rim = mask(19)
    shell = mask(35)
    art = Image.new("RGBA", face.size)

    def layer(m, col):
        art.paste(col, (0, 0, *m.size), m)

    def gradient(m, colors):
        lines = np.zeros((540, 1, 3), "uint8")
        for k in range(3):
            lines[:, 0, k] = np.interp(
                np.arange(540), [c[0] for c in colors], [int(c[1][2 * k : 2 * k + 2], 16) for c in colors]
            )
        return Image.fromarray(lines).resize(m.size)

    for i in range(28, -1, -2):
        layer(offset(shell, i), "#FFFDF1")
    layer(offset(rim, 27), colors[4])
    for i in range(25, -1, -2):
        layer(offset(rim, i), colors[3])
    layer(rim, colors[2])
    layer(diff(rim, 4), colors[5])
    layer(offset(face, 8), colors[1])
    layer(face, gradient(face, colors[0]))
    layer(diff(face, 6), colors[6])
    layer(diff(face, -5), colors[7])
    # letterpress and perspective
    art = art.transform(art.size, Image.Transform.AFFINE, (1, 0.135, -45, 0, 1, 0), Image.Resampling.BICUBIC)
    art = art.rotate(3.1, resample=Image.Resampling.BICUBIC, expand=True)
    return art.crop(art.getbbox())


up = stamp(
    "集结炮手",
    [
        [(101, "FFFFFF"), (240, "FFFDF0"), (241, "DFF6FF"), (418, "FCFFF8")],
        "#79CBE4",
        "#146292",
        "#073C62",
        "#063054",
        "#37A4CD",
        "#FFFFFF",
        "#ABD7E4",
    ],
    False,
)
down = stamp(
    "上战场！",
    [
        [
            (112, "FFF69E"),
            (172, "FFE773"),
            (242, "FFCF32"),
            (244, "FFB81C"),
            (372, "FF931D"),
            (430, "FFBD35"),
        ],
        "#E45913",
        "#A93915",
        "#6E2514",
        "#57201A",
        "#E77627",
        "#FFFAD4",
        "#FA8112",
    ],
    True,
)
print(up.size, down.size)
art = Image.new("RGBA", (up.width + 62, up.height + down.height - 42))
art.alpha_composite(up, (0, 0))
art.alpha_composite(down, (art.width - down.width, up.height - 42))
dest = Path("public/valley")
art.resize((1110, round(1110 * art.height / art.width)), Image.Resampling.LANCZOS).save(
    dest / "rally.webp", quality=96, method=6
)
art.resize((474, round(474 * art.height / art.width)), Image.Resampling.LANCZOS).save(
    Path(__file__).resolve().parent / "film" / "rally.png"
)
