"""Review the atlas pixels in the exact order used by the scrubber."""

import os
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFont

from views_pack import OUTPUT, ROOT, TILE, ROLES


def render():
    candidates = [
        os.getenv("CJK_FONT"),
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "C:/Windows/Fonts/msyhbd.ttc",
    ]
    path = next((c for c in candidates if c and Path(c).exists()), None)
    if path is None:
        print("Set CJK_FONT to regenerate the angle sheet.")
        return
    labels = ("咪猪头", "大猪头", "咪外婆", "小黄鱼")
    body = ImageFont.truetype(path, 37)
    small = ImageFont.truetype(path, 31)
    number = ImageFont.truetype(path, 25)
    l = 200
    w = 433
    h = 426
    head = 127
    width = l + w * 5 + 48
    board = Image.new("RGB", (width, head + 4 * h + 42), "#fff9ec")
    draw = ImageDraw.Draw(board)
    blue = "#194362"
    amber = "#985227"
    draw.text((l // 2, head * 0.54), "视角", fill=amber, font=small, anchor="mm")
    for col, i in enumerate((0, 15, 31, 47, 62)):
        x = l + (col + 0.5) * w
        title = ("左 38.75°", "左 20°", "正面", "右 20°", "右 38.75°")[col]
        draw.text((x, head * 0.54), title, font=small, anchor="mm", fill=amber)
    y, x = np.ogrid[0 : h - 16, 0 : 5 * w]
    glow = (np.sin(np.pi * x / w) ** 2)[:, :, None]
    gradient = np.clip(y / (h - 16) * 1.05, 0, 1)[:, :, None]
    sky = np.array([169, 223, 254]) * (1 - gradient) + np.array([255, 246, 209]) * gradient
    sky = sky * (1 - glow * 0.21) + glow * 0.21 * np.array([255, 255, 248])
    mask = Image.new("L", (5 * w, h - 16))
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, mask.width - 1, mask.height - 1), radius=33, fill=255)
    for idx, actor in enumerate(ROLES):
        top = head + idx * h
        draw.text((l // 2, top + h * 0.4), f"0{idx + 1}", font=number, fill=amber, anchor="mm")
        draw.text((l // 2, top + h * 0.52), labels[idx], font=body, fill=blue, anchor="mm")
        run = Image.fromarray(sky.astype("uint8")).convert("RGBA")
        for col, i in enumerate((0, 15, 31, 47, 62)):
            with Image.open(OUTPUT / f"{actor}-{i // 9}.webp") as atlas:
                u, v = i % 3 * TILE, i % 9 // 3 * TILE
                tile = atlas.crop((u, v, u + TILE, v + TILE)).resize(
                    (h - 20, h - 20), Image.Resampling.LANCZOS
                )
                run.alpha_composite(tile, (int(w * (col + 0.5) - tile.width / 2), 4))
        board.paste(run.convert("RGB"), (l, top), mask)
    docs = ROOT / "docs"
    docs.mkdir(exist_ok=True)
    board.save(docs / "crew-angles.jpg", quality=93, subsampling=0)


if __name__ == "__main__":
    render()
