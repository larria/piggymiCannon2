from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageChops
import os, math, json
import numpy as np
from pathlib import Path

dest = Path("public/valley").resolve()
source = Path("src/scene").resolve()
dest.mkdir(exist_ok=True)
source.mkdir(exist_ok=True)
os.chdir(Path(__file__).resolve().parent / "film")


def get(name):
    return Image.open(name + ".png").convert("RGBA")


def scale(im, w, h=None):
    return im.resize((w, h or round(w * im.height / im.width)), Image.Resampling.LANCZOS)


def save(im, name, q=89):
    im.save(dest / (name + ".webp"), quality=q, method=6)


def grade(im, saturation=1, contrast=1, exposure=1, blur=0):
    col = ImageEnhance.Brightness(
        ImageEnhance.Contrast(ImageEnhance.Color(im.convert("RGB")).enhance(saturation)).enhance(contrast)
    ).enhance(exposure)
    col.putalpha(im.getchannel("A"))
    if blur:
        col = col.convert("RGBa").filter(ImageFilter.GaussianBlur(blur)).convert("RGBA")
    return col


def shade(im, mask, strength, sigma, offset=(0, 0), shadow=(65, 28, 18)):
    a = im.getchannel("A")
    sh = Image.new("RGBA", im.size, shadow)
    sh.putalpha(
        ImageChops.offset(
            mask.getchannel("A").filter(ImageFilter.GaussianBlur(sigma)).point(lambda x: x * strength),
            *offset,
        )
    )
    under = im.copy()
    under.putalpha(255)
    under.alpha_composite(sh)
    under.putalpha(a)
    return under


def cast(id):
    h = grade(get(id + "-face"), 1.025, 1.019, 1.017)
    j = grade(get(id + "-face-joy"), 1.025, 1.019, 1.017)
    s = grade(get(id + "-suit"), 0.963, 1.082, 1.041)
    a = grade(get(id + "-hello"), 0.989, 1.016, 1.02)
    s = shade(s, h, 0.54, 35, (0, 39))
    s = shade(s, a, 0.37, 33, (23, 21))
    # portions of the mitten hidden by the face in a full render belong in front
    # fade the far end where it enters the sleeve
    face = shade(h, a, 0.235, 48, (14, 8))
    joy = shade(j, a, 0.235, 48, (14, 8))
    # Fit the jacket into the oval seat without clipping the resting paw
    yy, xx = np.ogrid[:1440, :1440]
    hem = 1326 - 67 * ((xx - 703) / 445) ** 2 + np.clip((xx - 828) / 69, 0, 1) * 131
    if id in ("fish", "fox"):
        hem = hem + np.clip((xx - 619) / 63, 0, 1) * 93
    s.putalpha(
        ImageChops.multiply(
            s.getchannel("A"), Image.fromarray((np.clip((hem - yy + 4) / 5, 0, 1) * 255).astype("uint8"))
        )
    )
    return s, face, joy, a


def assemble(s, h, j, a):
    w = s.copy()
    w.alpha_composite(h)
    w.alpha_composite(a)
    return w


def preview(id):
    w = assemble(*cast(id))
    vehicle = grade(get("trundle"), 1.071, 1.036, 1.05)
    bg = Image.new("RGBA", (1664, 1800))
    ghost = Image.new("RGBA", bg.size)
    bg.alpha_composite(vehicle, (0, 120))
    vehicle = bg
    ghost.alpha_composite(scale(w, 1040), (336, -18))
    vehicle = shade(vehicle, ghost, 0.77, 17, (4, 21))
    vehicle.alpha_composite(ghost)
    scale(vehicle, 552).save("set-" + id + ".png")


if __name__ == "__main__":
    import sys

    for name in sys.argv[1:]:
        preview(name)
