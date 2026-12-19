"""Distant, defocused hills at the foot of the portrait and a spare star field."""

from math import sin
from random import Random

from PIL import Image, ImageDraw, ImageFilter
from render import ROOT

SIZE = 896
rng = Random(32)
art = ROOT / "public" / "valley"
art.mkdir(exist_ok=True, parents=True)
hills = Image.new("RGBA", (SIZE, SIZE))


def merge_blur(layer, radius):
    soft = layer.convert("RGBa").filter(ImageFilter.GaussianBlur(radius)).convert("RGBA")
    hills.alpha_composite(soft)


# Keep the centre quiet. Pools of light, rooftops and trees stay below
# shoulder height. The sky behind the subject follows the movable key light.
for z, tint in enumerate([(255, 251, 237, 66), (69, 65, 118, 63), (20, 37, 78, 102)]):
    layer = Image.new("RGBA", hills.size)
    d = ImageDraw.Draw(layer)
    path = []
    for x in range(-4, SIZE + 10, 4):
        t = x / SIZE
        y = 596 + 114 * z + 43 * sin(16 * t + 1.5 * z) + 14 * sin(29 * t + z) - 25 * sin(6 * t)
        path.append((x, y))
        if z == 1 and rng.random() > 0.12:
            r = rng.uniform(2, 14)
            d.polygon([(x - r, y + 4), (x, y - 3 * r), (x + r, y + 4)], tint)
        if z == 2 and rng.random() > 0.72:
            r = rng.uniform(3, 8)
            d.rectangle((x - r, y - r * 1.65, x + r, y + 4), tint)
            d.polygon([(x - r, y - r), (x, y - r * 2.5), (x + r, y - r)], tint)
    d.polygon(path + [(SIZE, SIZE), (0, SIZE)], tint)
    merge_blur(layer, 6 + z * 1.2)

for level in (0, 1):
    layer = Image.new("RGBA", hills.size)
    d = ImageDraw.Draw(layer)
    for _ in range(86):
        x = rng.randrange(SIZE)
        y = 709 + 38 * sin(x / 67) + rng.gauss(0, 29)
        r = rng.uniform(3, 11) if level else rng.uniform(10, 23)
        d.ellipse(
            (x - r, y - r, x + r, y + r),
            (255, 238, 174, rng.randint(60, 188) if level else rng.randint(20, 56)),
        )
    merge_blur(layer, 3 if level else 5)
hills.crop((0, 448, SIZE, SIZE)).resize((576, 288), Image.Resampling.LANCZOS).save(
    art / "horizon.webp", quality=86, method=6
)

stars = Image.new("RGBA", hills.size)
d = ImageDraw.Draw(stars)
for i in range(193):
    x = rng.randrange(SIZE)
    y = rng.randrange(716)
    r = rng.choice([0.75, 0.95, 1.25, 1.75])
    a = rng.randint(75, 238)
    if i % 17 == 0:
        for R in (10, 7, 4):
            d.ellipse((x - R, y - R, x + R, y + R), (255, 241, 183, 490 // (R * R)))
        d.polygon(
            [
                (x - 7, y),
                (x - 1, y - 1),
                (x, y - 9),
                (x + 1, y - 1),
                (x + 7, y),
                (x + 1, y + 1),
                (x, y + 9),
                (x - 1, y + 1),
            ],
            (255, 244, 209, 182),
        )
    d.ellipse((x - r, y - r, x + r, y + r), (255, 255, 248, a))
stars.resize((672, 672), Image.Resampling.LANCZOS).save(art / "stars.webp", quality=88, method=6)
