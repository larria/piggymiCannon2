"""Small head-to-waist material maps for the interactive portrait light."""

from PIL import Image, ImageFilter
from render import ROOT, FILM, ROLES


def prepare(png_path, size):
    # Fur is translucent. Continue the orientation of the underlying shell a
    # few texels beyond the contour to light the hairs without a dark halo.
    with Image.open(png_path) as png:
        shell = png.convert("RGBA").resize((size, size), Image.Resampling.LANCZOS)
    bleed = shell.convert("RGBa").filter(ImageFilter.GaussianBlur(size / 128)).convert("RGBA")
    red, green, _, mask = bleed.split()
    # Only extend the diffuse layer. Metal and glass must stay on their mesh.
    diffuse = Image.merge(
        "RGBA", (red, green, Image.new("L", red.size), mask.point(lambda x: min(255, x * 15)))
    )
    flat = Image.new("RGBA", shell.size, (128, 128, 0, 255))
    flat.alpha_composite(diffuse)
    flat.alpha_composite(shell)
    return flat.convert("RGB")


if __name__ == "__main__":
    target = ROOT / "public" / "valley"
    target.mkdir(exist_ok=True, parents=True)
    for actor in ROLES:
        path = target / f"{actor}-surface.webp"
        prepare(FILM / f"{actor}-surface.png", 768).save(path, quality=92, method=6)
        print(f"{actor}  {path.stat().st_size:,} bytes")
