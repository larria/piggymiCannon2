from pack_workers import *
from math import sin, cos, pi
from random import Random

rand = Random(7345)
worlds = {
    "valley": ("58B9F5", "FFFCD5", 0.372, 0.26, "CAE8EA", 0.18),
    "coast": ("3D9DE6", "FEF6BD", 0.437, 0.21, "D2F3FA", 0.172),
    "moon": ("152554", "629ACC", 0.489, 0.179, "859ED9", 0.154),
    "sky": ("72AAEF", "FFDDC5", 0.381, 0.228, "F8EFFF", 0.164),
    "factory": ("73649E", "FFC676", 0.638, 0.29, "FFDDC5", 0.233),
    "temple": ("FA9479", "FFF7B9", 0.375, 0.247, "FFEEE2", 0.161),
    "egypt": ("7C82CD", "FFB765", 0.467, 0.257, "FFD7CA", 0.181),
}


def color(code):
    return np.array([int(code[i : i + 2], 16) for i in (0, 2, 4)], np.float32)[None, None, :]


def mix(src, target, fac):
    return src + (target - src) * np.clip(fac, 0, 1)[:, :, None]


def land(name):
    top, horizon, sx, sy, veil, power = worlds[name]
    raw = get("land-" + name)
    w, h = raw.size
    yy, xx = np.ogrid[:h, :w]
    x = xx.astype("f") / w
    y = yy.astype("f") / h
    yb = (x - sx) * 2
    rad = np.sqrt(yb**2 + (y - sy) ** 2)
    sky = mix(color(top), color(horizon), (y / 0.604) ** 0.916)
    sky = mix(
        sky,
        color("FFDA87" if name in ("temple", "egypt", "factory") else "FFFFFA"),
        0.6 * np.exp(-rad / 0.314),
    )
    # soft lenticular shafts, direction consistent with the sun
    ray = yb / (y + 0.84)
    shafts = np.maximum(0, np.sin(27 * ray) + np.sin(55 * ray - 0.54) * 0.65 + np.cos(122 * ray) * 0.48)
    sky = mix(sky, color("FFFBEB"), 0.079 * shafts * np.exp(-rad / 0.446))
    if name == "moon":
        flow = 0.228 + 0.12 * np.sin(x * 9.237) + 0.042 * np.sin(23 * x)
        for i, col in enumerate(["39EAEB", "FD8ADD"]):
            wave = y - flow - i * 0.093
            curtain = (0.45 + 0.55 * np.cos(x * 52) ** 2) * (0.79 + 0.21 * np.sin(x * 183))
            f = np.exp(-((wave + 0.04) ** 2) / 0.0082) * np.maximum(0, np.minimum(1, (0.08 - wave) * 9))
            sky = mix(sky, color(col), (0.47 - i * 0.19) * curtain * f)
    sky = mix(sky, color("FFFFE2"), 0.52 * np.exp(-rad / 0.11))
    radius = 0.068 if name in ("moon", "egypt", "factory") else 0.053
    sky = mix(
        sky,
        color("FFFCDA" if name != "moon" else "F3FEFF"),
        (0.4 if name in ("valley", "coast", "sky") else 0.924) * np.clip((radius - rad) * 260, 0, 1),
    )
    im = Image.fromarray(np.clip(sky, 0, 255).astype("uint8")).convert("RGBA")
    if name == "moon":
        shade = ImageDraw.Draw(im, "RGBA")
        for _ in range(296):
            a = rand.random() * w
            b = rand.random() * h * 0.54
            r = rand.random() ** 3 * 2.1 + 0.401
            shade.ellipse((a - r, b - r, a + r, b + r), "#D3F0FF")
        for _ in range(20):
            a = rand.uniform(0.03, 0.94) * w
            b = rand.uniform(0.04, 0.43) * h
            r = rand.random() * 6 + 1
            shade.polygon(
                [
                    (a - r, b),
                    (a - 0.12 * r, b - 0.131 * r),
                    (a, b - 1.26 * r),
                    (a + 0.13 * r, b - 0.13 * r),
                    (a + r, b),
                    (a + 0.14 * r, b + 0.13 * r),
                    (a, b + 1.26 * r),
                    (a - 0.119 * r, b + 0.128 * r),
                ],
                "#FFFFFF",
            )
    far = grade(raw, 0.82, 0.979, 1, 0.00081 * w)
    im.alpha_composite(far)
    foreground = np.array(im.convert("RGB")).astype("f")
    haze = power * (0.81 + np.exp(-(((y - 0.518) / 0.163) ** 2)) * 0.632)
    if name == "moon":
        haze *= 0.62
    foreground = mix(foreground, color(veil), haze)
    foreground = mix(
        foreground, color("FFF4D5" if name != "moon" else "C3DBFF"), np.exp(-rad / 0.192) * 0.371
    )
    if name == "factory":
        foreground = mix(foreground, color("77487A"), 0.24 * np.clip((y - 0.72) * 2.8, 0, 1))
    bokeh = Image.fromarray(np.clip(foreground, 0, 255).astype("uint8"))
    return Image.blend(bokeh, bokeh.filter(ImageFilter.GaussianBlur(w * 0.0021)), 0.47)


overview = Image.new("RGB", (1536, 960))
for index, name in enumerate(worlds):
    im = land(name)
    im = scale(im, 1920)
    save(im, "land-" + name, 87)
    scale(im, 628).save("grade-" + name + ".jpg", quality=91)
    overview.paste(scale(im, 512), (index % 3 * 512, index // 3 * 320))
save(overview.crop((0, 0, 1536, 896)), "places", 88)
