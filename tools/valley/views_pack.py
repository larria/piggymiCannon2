"""Pack the orbit as seven independently decodable 2016px sheets per character."""

import argparse
from pathlib import Path

from PIL import Image
from render import FILM, ROOT, ROLES

TILE = 672
OUTPUT = ROOT / "public" / "valley" / "turn"


def export(actor, sheet):
    target = Image.new("RGBA", (TILE * 3, TILE * 3))
    for k in range(9):
        frame = FILM / f"view-{actor}-{9 * sheet + k:02}.png"
        with Image.open(frame) as im:
            if im.size != (768, 768) or im.mode != "RGBA":
                raise ValueError(f"Unexpected size or alpha channel in {frame}")
            # The lower hem intentionally leaves the frame. Allow single
            # translucent hairs, but reject clipped ears, fingers and tails.
            silhouette = im.getchannel("A").point(lambda x: 255 if x > 12 else 0).getbbox()
            if not silhouette or min(silhouette[0], silhouette[1], im.width - silhouette[2]) < 2:
                raise ValueError(f"Silhouette outside camera in {frame}: {silhouette}")
            tile = im.resize((TILE, TILE), Image.Resampling.LANCZOS)
            target.paste(tile, (k % 3 * TILE, k // 3 * TILE))
    file = OUTPUT / f"{actor}-{sheet}.webp"
    temp = FILM / file.name
    target.save(temp, quality=83, method=6)
    temp.replace(file)
    return file.stat().st_size


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--actor", choices=ROLES)
    parser.add_argument("--sheet", type=int, choices=range(7))
    args = parser.parse_args()
    OUTPUT.mkdir(exist_ok=True, parents=True)
    for who in [args.actor] if args.actor else ROLES:
        size = sum(export(who, i) for i in ([args.sheet] if args.sheet is not None else range(7)))
        print(f"{who}  {size:,} bytes", flush=True)


if __name__ == "__main__":
    main()
