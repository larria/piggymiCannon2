"""Build the optional tap-to-view cards. Never overwrite the original avatars."""

from pathlib import Path
import argparse
from random import Random
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance, ImageOps
from render import ROOT, FILM, ROLES

RESAMPLE = Image.Resampling.LANCZOS
SIZE = 1120
# Left, top and side in normalised gallery coordinates. Keep the curl, raised
# hand and brass details within the card before the UI applies its circle mask.
CROP = {
    "mimi": (0.074, 0.101, 0.829),
    "dad": (0.065, 0.133, 0.833),
    "fox": (0.049, 0.074, 0.893),
    "fish": (0.088, 0.144, 0.798),
}


def backdrop(actor, art):
    rng = Random(926)
    summer = actor in ("mimi", "dad")
    land = "sky" if actor == "fox" else "coast" if actor == "dad" else "valley"
    with Image.open(art / f"land-{land}.webp") as source:
        span = round(source.height * (0.43 if summer else 0.732))
        x = round(source.width * {"mimi": 0.566, "dad": 0.741, "fox": 0.413, "fish": 0.227}[actor])
        x = max(0, min(x, source.width - span))
        src = source.crop((x, 0, x + span, span)).convert("RGB").resize((SIZE, SIZE), RESAMPLE)
    background = ImageEnhance.Color(src).enhance(1.42)
    sky = ImageOps.colorize(Image.linear_gradient("L").resize(src.size), "#458ff2", "#fffee3")
    sky = Image.blend(sky, background, 0.43 if summer else 0.6)
    layer = Image.new("RGBA", sky.size)
    d = ImageDraw.Draw(layer)
    # Distant cloud banks with small lit wisps above them.
    for x, y, r in [(88, 330 if summer else 270, 162), (1019, 216, 129), (809, 570, 132), (-30, 760, 229)]:
        for j in range(24):
            a = rng.gauss(x, r * 0.81)
            b = rng.gauss(y, r * 0.17)
            length = rng.uniform(0.13, 1) * r
            d.ellipse(
                (a - length, b - length * 0.72, a + length, b + length * 0.73),
                fill=(255, 254, 248, rng.randint(161, 253)),
            )
    if actor == "fox":
        # Soft plum blossom clusters framing the original pink and ivory ears.
        for x, y in ((0, 730), (122, 834), (1052, 714), (1077, 672), (956, 1057), (0, 959)):
            for _ in range(135):
                a, b = rng.gauss(x, 112), rng.gauss(y, 79)
                r = rng.uniform(12, 46)
                d.ellipse(
                    (a - r, b - r, a + r, b + r),
                    rng.choice(["#ffecec", "#ffdee5", "#ffb8ca", "#ff96ad", "#ffbbbe"]),
                )
    sky.paste(layer, (0, 0), layer)
    if actor == "fish":
        with Image.open(FILM / "dad-face-joy.png") as guest:
            cameo = guest.resize((789, 789), RESAMPLE).rotate(-7, resample=Image.Resampling.BICUBIC)
        sky.paste(cameo, (-358, -162), cameo.getchannel("A").point(lambda a: int(a * 0.975)))
    return sky.filter(ImageFilter.GaussianBlur(10.5 if summer else 12.3)).convert("RGBA")


def make(art):
    for actor in ROLES:
        sheet = backdrop(actor, art)
        x, y, size = CROP[actor]
        with Image.open(art / f"{actor}-portrait.webp") as full:
            area = tuple(round(n * full.width) for n in (x, y, x + size, y + size))
            model = full.crop(area).resize(sheet.size, RESAMPLE)
        sheet.alpha_composite(model)
        rgb = sheet.convert("RGB")
        rgb.resize((960, 960), RESAMPLE).save(art / f"{actor}-card.webp", quality=94, method=6)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--art", type=Path, default=ROOT / "public" / "valley")
    args = parser.parse_args()
    args.art.mkdir(exist_ok=True, parents=True)
    make(args.art)
