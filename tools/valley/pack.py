from pack_workers import *


def sky(w, h, top=(72, 170, 246), bt=(255, 251, 211)):
    yy, xx = np.ogrid[0:h, 0:w]
    f = np.clip(yy[:, :, None] / h * 1.51, 0, 1) ** 1.18
    lit = (np.exp(-((xx / w - 0.418) ** 2 * 6.6 + (yy / h - 0.26) ** 2 * 3.42)) * 0.53)[:, :, None]
    arr = (np.array(top)[None, None, :] * (1 - f) + np.array(bt)[None, None, :] * f) * (1 - lit) + np.array(
        [255, 252, 229]
    )[None, None, :] * lit
    return Image.fromarray(arr.astype("uint8")).convert("RGBA")


def glow(col, duration=1.0):
    yy, xx = np.ogrid[-1:1:256j, -1:1:256j]
    a = Image.new("RGBA", (256, 256), col)
    a.putalpha(
        Image.fromarray((np.maximum(0, 1.0 - np.sqrt(xx**2 + yy**2)) ** duration * 255).astype("uint8"))
    )
    return a


def star():
    a = Image.new("RGBA", (192, 192))
    drawer = ImageDraw.Draw(a)
    xy = [
        (
            96 + math.copysign(91 * abs(math.cos(t)) ** 3, math.cos(t)),
            96 + math.copysign(91 * abs(math.sin(t)) ** 3, math.sin(t)),
        )
        for t in np.linspace(0, 2 * math.pi, 100)
    ]
    drawer.polygon(xy, "#fffbda")
    return a


images = {}
crops = {}


def add(name, im, size=None):
    if size:
        im = scale(im, *size)
    images[name] = im


far = get("valley")
base = sky(*far.size)
base.alpha_composite(grade(far, 0.85, 0.98, 1.01, 2.1))
add("sky", base, (1736, 744))
mid = get("pasture").crop((0, 360, 2800, 1200))
mid = grade(mid, 0.87, 1.02, 0.966, 0.95)
add("field", mid, (2040, 612))
add("bloom", grade(get("flowers").crop((0, 1060, 2800, 1200)), 0.99, 1.052, 0.95, 3.6), (1720, 86))
add("rotor", get("rotor"), (222,))
add("balloon", get("balloon").crop((72, 0, 328, 400)), (196,))
add("shade", glow("#372009", 1.62), (144,))
add("glow", glow("#FFF2AD", 2.07), (172,))
add("star", star(), (98,))
add("speck", glow("#FFF9CC", 0.4), (56,))
for i, (c1, c2) in enumerate([("#518929", "#9FCE3B"), ("#FF7B24", "#FFE347"), ("#FF896F", "#FFB38C")]):
    leaf = Image.new("RGBA", (120, 100))
    d = ImageDraw.Draw(leaf)
    d.polygon([(9, 49), (29, 31), (61, 25), (108, 49), (80, 70), (50, 77), (25, 65)], c1)
    d.polygon([(9, 49), (29, 31), (61, 25), (108, 49)], c2)
    add("petal" + str(i), leaf, (68,))
for name in ["boss", "boxers", "tools", "film", "trophy"]:
    im = get(name)
    save(scale(im, 164 if name == "trophy" else 116), name, 91)
body = grade(get("trundle"), 1.071, 1.036, 1.05)


def crop(key, image, bbox, res, offset=0):
    x, y, r, b = bbox
    # Normalize every articulated pivot into the car's 1664 square world.
    k = 1 if key == "body" else 1040 / 1440
    X, Y = (0, 0) if key == "body" else (336, -138)
    crops[key] = [round(t, 2) for t in (X + k * x, Y + k * y + offset, k * (r - x), k * (b - y))]
    add(key, image.crop(bbox), (round((r - x) * res / image.width),))


def fadepatch(img, rect):
    a = Image.new("L", img.size, 0)
    d = ImageDraw.Draw(a)
    d.rectangle((rect[0] + 16, rect[1] + 16, rect[2] - 16, rect[3] - 16), 255)
    img.putalpha(ImageChops.multiply(img.getchannel("A"), a.filter(ImageFilter.GaussianBlur(6))))


for i, id in enumerate(["mimi", "dad", "fox", "fish"]):
    s, h, j, a = cast(id)
    if id == "mimi":
        shadow = Image.new("RGBA", body.size)
        shadow.alpha_composite(scale(s, 1040), (336, -138))
        body = shade(body, shadow, 0.736, 19, (4, 21))
        crop("body", body, (184, 756, 1560, 1544), 1116)

    def padded(image):
        x, y, r, b = image.getbbox()
        return (x - 6, y - 6, r + 6, b + 6)

    crop(id, s, padded(s), 554)
    bounds = padded(h)
    crop(id + "Head", h, bounds, 754)
    crop(id + "Hand", a, padded(a), 604)
    rect = (348, 464, 1094, 883)
    fadepatch(j, rect)
    crop(id + "Blink", j, rect, 754)
    # Use the same crops as the artwork. Facing varies smoothly and needs
    # fewer texels than the colour or fur. Keep masks opaque so premultiplied
    # sampling never darkens the values near a transparent silhouette.
    for suffix, source_name, area in (("Head", "-normal", bounds), ("Blink", "-normal-joy", rect)):
        raw = get(id + source_name).crop(area)
        colour = Image.new("RGBA", raw.size, (128, 128, 0, 255))
        colour.alpha_composite(raw)
        add(id + suffix + "Light", colour, (round(colour.width * 0.237),))
    # The gallery uses the same camera as the central turn frame. Keep 1440
    # pixels for the zoomed-in view, but serve a separate thumbnail to the menu.
    gallery = grade(get(id + "-gallery"), 1.012, 1.021, 1.008)
    if gallery.size != (1440, 1440):
        raise ValueError("The gallery needs the high-resolution pass")
    save(gallery, id + "-portrait", 94)
    portrait = assemble(s, h, j, a)
    hp = portrait.crop((38, 21, 1402, 1385)) if id == "fox" else portrait.crop((74, 90, 1366, 1382))
    save(scale(hp, 182), id, 92)
    preview(id)


# Small, deterministic MaxRects bin. Duplicate all coordinates at a lower
# resolution for mobile. UV rectangles are inset at runtime to stay on texels.
def pack(scaling, side):
    free = [(0, 0, side, side)]
    out = Image.new("RGBA", (side, side))
    uv = {}
    gap = 4

    def cut(rect, other):
        x, y, w, h = rect
        u, v, s, t = other
        r = x + w
        b = y + h
        if x >= u + s or u >= r or y >= v + t or v >= b:
            return [rect]
        sub = []
        if x < u:
            sub.append((x, y, u - x, h))
        if r > u + s:
            sub.append((u + s, y, r - u - s, h))
        if y < v:
            sub.append((x, y, w, v - y))
        if b > v + t:
            sub.append((x, v + t, w, b - v - t))
        return sub

    def contains(a, b):
        return b[0] >= a[0] and b[1] >= a[1] and b[0] + b[2] <= a[0] + a[2] and b[1] + b[3] <= a[1] + a[3]

    for key, img in sorted(images.items(), key=lambda kv: -max(kv[1].width, kv[1].height)):
        w, h = [round(d * scaling) for d in img.size]
        candidates = [f for f in free if f[2] >= w + gap and f[3] >= h + gap]
        if not candidates:
            return False
        x, y, _, _ = min(
            candidates, key=lambda f: (min(f[2] - w, f[3] - h), max(f[2] - w, f[3] - h), f[1], f[0])
        )
        unused = set(s for f in free for s in cut(f, (x, y, w + gap, h + gap)))
        free = sorted(f for f in unused if not any(t != f and contains(t, f) for t in unused))
        uv[key] = [x + 1, y + 1, w, h]
        out.paste(scale(img, w, h), (x + 1, y + 1))
    return out, uv


def write(data, name):
    (source / (name + ".json")).write_text(
        json.dumps(data, indent=None, separators=(", ", ": ")).replace("], ", "],\n ") + "\n"
    )


write(crops, "anchors")
for side, filename in [(2560, "meadow"), (1792, "pocket")]:
    for percent in range(100, 75, -1):
        q = percent * 0.01 * side / 2560
        result = pack(q, side)
        if result:
            break
    assert result
    print("packed", side, percent, "%")
    atlas, lookup = result
    save(atlas, filename, 91 if side == 2560 else 86)
    write(lookup, filename)
    if filename == "meadow":
        scale(atlas, 860).save("atlas.png")
