"""Match each nine-view colour sheet with a smaller material sheet."""
from PIL import Image
from render import FILM, ROOT, ROLES
from surfaces import prepare

TILE = 384
OUTPUT = ROOT / "public" / "valley" / "lighting"


def export(actor, sheet, tile=TILE, quality=90):
    target = Image.new("RGB", (tile * 3, tile * 3))
    for k in range(9):
        source = FILM / f"sweep-{actor}-{sheet * 9 + k:02}.png"
        target.paste(prepare(source, tile), (tile * (k % 3), tile * (k // 3)))
    file = OUTPUT / f"{actor}-{sheet}.webp"
    temp = FILM / ("lighting-" + file.name)
    target.save(temp, quality=quality, method=6)
    temp.replace(file)
    return file.stat().st_size


if __name__ == "__main__":
    OUTPUT.mkdir(exist_ok=True, parents=True)
    for who in ROLES:
        size = sum(export(who, i) for i in range(7))
        print(f"{who}  {size:,} bytes", flush=True)
