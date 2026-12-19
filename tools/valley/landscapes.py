from field import *
from random import uniform as U

dest.mkdir(exist_ok=True)
place = params[0]
rand.seed(1540)
night = place == "moon"
eve = place in ("egypt", "factory", "temple")
cam.location = (0, -40, 11)
look(cam, (0, 0, 4))
cam.data.ortho_scale = 24
N = 2260 if "hd" in params else 1072
scene.render.resolution_x = N
scene.render.resolution_y = N // 2
for o in scene.objects:
    if o.type == "LIGHT":
        o.hide_render = True
env("91B8F8" if night else "FFEADD" if eve else "E0F1FF", 0.654 if night else 0.93)
sun(
    (4, 1 if eve else -3, 4.2),
    1.4 if night else 3.19,
    "B7F6FF" if night else "FFD79A" if eve else "FFF0CA",
    0.11,
)
sun((-4, -2, 3), 0.42 if night else 1.36, "94D6FF" if night else "FFD5A3" if eve else "F2EBD9", 0.32)
window = mat("FFDEA0", 0.22, glow=1.81 if night else 0.682)
sapphire = mat("50A7C2", 0.27, 0.32)
glass = mat("344E72", 0.247, 0.336, coat=0.29)
straw = mat("F7B849", 0.344, 0.338)


def wall(g, pt, w, d, h, col, b=0.046):
    return box(g, pt, (w, d, h), col, b)


def sea(h, color, ripple):
    terrain(
        None,
        lambda x, y: h + 0.021 * sin(x * 2.73 + y * 0.323) * cos(y * 6 + 0.16 * x),
        mat(color, 0.296, 0.123),
        -16,
        16,
        -26,
        20,
        143,
        141,
    )
    for i in range(433):
        x = U(-14, 14)
        y = U(-24, 20)
        sphere(None, (x, y, h + U(0.017, 0.042)), (U(0.06, 0.42), U(0.016, 0.08), 0.012), ripple, n=12)


def billows(n=8, y=16, col="FFFEFA", base=1.5, size=1):
    for i in range(n):
        x = -13 + 27 / n * (i + U(-0.03, 0.83))
        z = base + U(-0.39, 2.65)
        s = U(0.31, 1.12) * size
        group1 = group("flock", (x, y, z))
        group1.scale = (s * 1.4, s, s)
        m = mat(col, 0.74, glow=0.24)
        for j in range(8):
            a = (j - 3.5) / 3.5
            r = U(0.45, 0.934) * (1 - 0.493 * abs(a))
            sphere(group1, (a * 1.72, U(-0.247, 0.419), r * 0.702), (r * 1.193, r * 0.96, r), m, n=21)
        sphere(group1, (0, -0.066, 0.13), (2.04, 0.706, 0.247), m, n=22)


def hills(col, level, y, r=2.2):
    for i in range(18):
        x = -17 + i * 2.04 + U(-0.42, 0.42)
        size = U(0.7, 1.3)
        z = level + U(-0.85, 0.85)
        sphere(None, (x, y, -4), (r * size, 2.4, z + 4), col, n=27)


def highlands(cols=("94C1AD", "78AB88", "5C9077")):
    for j, c in enumerate(cols):
        hills(mat(c, 0.85, glow=0.16), 1.924 - j * 0.348, 17 - j * 3)


def cliff(x, y, z, scale=1, surface="B0D24C", foot="B08C67", angle=0):
    g = group("island", (x, y, z), (0, 0, angle))
    g.scale = (scale,) * 3
    lathe(
        g,
        (0, 0, -0.237),
        [
            (0.1, -1.67),
            (0.55, -1.228),
            (0.66, -0.977),
            (0.988, -0.602),
            (1.006, -0.23),
            (0.953, 0.089),
            (0.917, 0.138),
            (0.01, 0.165),
        ],
        foot,
        n=10,
    )
    lathe(
        g,
        (0, 0, 0),
        [
            (0.113, -0.29),
            (1, -0.194),
            (1.077, -0.112),
            (1.099, -0.073),
            (1.094, -0.03),
            (1.02, 0.036),
            (0.553, 0.064),
            (0, 0.08),
        ],
        surface,
        n=25,
    )
    for i in range(19):
        a = tau * i / 19
        s = U(0.05, 0.179)
        sphere(g, (0.951 * cos(a), 0.951 * sin(a), -0.059), (0.146, 0.161, s), surface, n=16)
    return g


def valley():
    billows(8, 16, "FFFEFB", 2.64)
    highlands(("8EC7D4", "6DBAB6", "639D87"))

    def fn(x, y):
        return (
            1.06
            + 0.48 * cos(x * 0.631 + y * 0.244)
            + 0.23 * sin(0.42 * x - y * 0.389)
            + 0.49 * cos(y * 0.913)
            - 0.071 * (y - 6.61) ** 2
        )

    terrain(None, fn, "86B944", y0=-8, y1=11)
    for x, y, t in [(-6.41, 6.34, 1.69), (8.48, 7.2, 0.856)]:
        z = fn(x, y) - 0.164
        mill(None, x, y, z, t)
        g = group("wheel", (x - 0.23 * t, y - 0.791 * t, z + 1.624 * t), (0, 0, -0.27))
        g.scale = (t,) * 3
        for i in range(4):
            b1 = group("sail", ang=(0, i * pi / 2 + 0.615, 0), parent=g)
            box(b1, (0, 0, 0.666), (0.068, 0.079, 1.326), "994F28", 0.021)
            box(b1, (0.142, 0, 0.851), (0.23, 0.066, 0.977), "FFF5E1", 0.02)
            for j in range(4):
                box(b1, (0.135, -0.041, 0.38 + j * 0.31), (0.299, 0.04, 0.027), "A46835", 0.01)
            box(b1, (0.254, -0.032, 0.848), (0.037, 0.044, 0.981), "A46835", 0.016)
        coin(g, (0, -0.04, 0), 0.169, 0.136, "EF992B")
    for i, (x, y, t) in enumerate(
        [(1.9, 5.4, 0.862), (-2.6, 5.9, 0.963), (3.16, 6.07, 0.694), (-4.26, 6, 0.83), (6.48, 5.5, 1.06)]
    ):
        house(None, (x, y, fn(x, y) - 0.046), t, -0.31 + i * 0.16, ["E04820", "D24D29", "FF8C09"][i % 3])
    for i in range(126):
        x = U(-13, 13)
        y = U(4.6, 10)
        z = fn(x, y)
        if abs(x + 6.32) < 1.54 or abs(x - 8.52) < 1.064:
            continue
        if i % 4:
            pine(None, x, y, z, U(0.361, 1.83))
        else:
            topiary(None, x, y, z, U(0.621, 1.351))
    terrain(
        None,
        lambda x, y: 0.056 + 0.426 * sin(0.42 * x + 0.48 * y) - 0.13 * (y + 2) ** 2,
        mat("7EB746", 0.72),
        y0=-9,
        y1=4,
    )
    for i in range(55):
        x = U(-13, 13)
        y = U(-5, -0.2)
        z = 0.056 + 0.426 * sin(0.42 * x + 0.48 * y) - 0.13 * (y + 2) ** 2
        if i % 4:
            pine(None, x, y, z, U(0.61, 1.54))
        else:
            topiary(None, x, y, z, U(0.473, 1.76))


def palm(x, y, z, s=1):
    g = group("palm", (x, y, z), (0, 0, U(-3, 3)))
    g.scale = (s,) * 3
    line(
        g,
        [(0, 0, 0), (0.089, 0, 0.948), (0.048, 0.019, 1.375), (0.0, 0.03, 1.897)],
        0.084,
        "986337",
        rad=[1.46, 1, 0.876, 0.713],
    )
    for j in range(9):
        p = group("palm frond", (0, 0.033, 1.87), (0, 0, j * 2.414), g)
        bend = U(0.67, 1.239)
        up = U(0.22, 0.751)

        def frond(u, v):
            a = u * tau
            w = sin(pi * v) ** 0.626
            return (
                v * bend,
                0.164 * cos(a) * w,
                0.423 * sin(3.759 * v) + v * (up - 0.424) + sin(a) * 0.079 * w,
            )

        grid(p, (0, 0, 0), choice(["5A9D51", "919B31", "7EB349", "658C3D"]), frond, 12, 14)
    for j in (-1, 1):
        sphere(g, (j * 0.069, -0.043, 1.74), 0.093, "A15B31", n=12)


def coast():
    billows(7, 15, "FFFAF0", 2.51, 0.89)
    hills(mat("81C0C1", 0.736, glow=0.127), 1.927, 18, 3.095)
    sea(1.36, "299BC4", "A0E4DB")
    for x, y, z, s in [
        (6.201, 7.91, 2.278, 1.782),
        (-8.625, 8, 1.885, 2.11),
        (-3.793, 11, 1.745, 1.076),
        (10, 2.791, 1.992, 1.652),
        (-11.8, 0.94, 2.54, 2.16),
    ]:
        cliff(x, y, z, s, "ACC749", "C58457", 0.23)
        for j in range(8):
            a = j * 2.399
            rr = s * U(0.856, 1.611)
            px = x + rr * cos(a)
            py = y + rr * sin(a)
            sphere(
                None,
                (px, py, 1.39),
                (U(0.206, 0.68), 0.415, U(0.148, 0.549)),
                choice(["FBDEAA", "D5AE86"]),
                n=16,
            )
        if x != 6.201:
            for i in (-1, 1):
                palm(x + i * 0.379 * s, y + 0.2, z, U(0.48, 1.427))
    light = group("light", (6.162, 7.664, 2.33), (0, 0, -0.389))
    light.scale = (1.26,) * 3
    for i in range(5):
        a = 0.621 - 0.049 * i
        lathe(
            light,
            (0, 0, i * 0.483),
            [(0, 0), (a, 0.0), (a - 0.049, 0.483), (0, 0.483)],
            "D64D39" if i % 2 else "FFF4DB",
            n=40,
        )
        if i % 2 == 0:
            wall(light, (0, -a + 0.021, 0.167 + i * 0.483), 0.197, 0.093, 0.279, glass)
    tube(light, (0, 0, 2.44), 0.568, 0.137, "A94E27", b=0.037)
    tube(light, (0, 0, 2.706), 0.298, 0.53, window)
    for i in range(8):
        a = i * pi / 4
        tube(light, (0.342 * cos(a), 0.342 * sin(a), 2.688), 0.021, 0.522, glass, b=0, n=9)
    lathe(light, (0, 0, 2.948), [(0, 0), (0.456, 0), (0.45, 0.077), (0.139, 0.351), (0.017, 0.418)], "E02D23")
    sphere(light, (0, 0, 3.416), 0.084, straw)
    for x, y, sc in [(1.093, 4.558, 1.14), (-5.53, 0.042, 0.744), (8.167, -1.61, 0.624)]:
        g = group("dinghy", (x, y, 1.402), (0, 0, -0.21))
        g.scale = (sc,) * 3
        lathe(g, (0, 0, 0), [(0.169, -0.106), (0.514, 0.0), (0.685, 0.237), (0, 0.238)], "DA6030", rr=0.365)
        wall(g, (-0.046, 0, 0.987), 0.04, 0.04, 1.55, "825663", 0.01)
        for s in (-1, 1):
            grid(
                g,
                (0, 0, 0),
                "FFFAE2" if s < 0 else "F7AB21",
                lambda u, v: (
                    s * 0.067 + s * 0.494 * u * (1 - v),
                    -0.16 * sin(pi * u) * (1 - v),
                    0.329 + v * (1.374 if s < 0 else 1.104),
                ),
                13,
                10,
                loop=False,
            )


def snowcap(x, y, z, scale, blue="7095C9", snow="E1F4FE"):
    g = group("peak", (x, y, z), (0, 0, U(-0.53, 0.428)))
    g.scale = (scale, scale, scale * U(1.18, 1.683))
    peak = lathe(
        g,
        (0, 0, 0),
        [(1.9, -3), (1.605, -2.176), (1.25, -1.553), (0.544, -0.597), (0.065, -0.021), (0.003, 0.0)],
        blue,
        n=7,
    )
    peak.data.polygons.foreach_set("use_smooth", [False] * len(peak.data.polygons))

    def cap(u, v):
        a = tau * u
        r = (0.631 + 0.093 * sin(a * 3)) * (1 - v)
        return cos(a) * r, sin(a) * r, 0.044 - r * 1.132

    snowtop = grid(g, (0, 0, 0), snow, cap, 14, 4, smooth=False)
    snowtop.modifiers.new("snow", "SOLIDIFY").thickness = 0.051


def moon():
    for i in range(14):
        snowcap(-15 + i * 2.634, 15, U(1.43, 4.129), U(0.957, 1.769), "425995", "91C8E7")
    for i in range(12):
        snowcap(-14 + i * 2.66, 10, U(0.517, 1.909), U(1.267, 2.312), "33477E", "A2D2F3")
    sea(0.726, "31588F", "95DAEF")

    def bank(x, y):
        return (
            1.011
            + 0.393 * sin(x * 0.874)
            + 0.539 * cos(y * 0.89)
            + 0.471 * cos(x * 0.329 + y * 0.535)
            - 0.061 * (y - 7.11) ** 2
        )

    terrain(None, bank, "93BAE5", y0=3, y1=13)
    for x, y, h in [(5.82, 6.384, 1.36), (7.878, 6.658, 0.774), (-8.788, 6.614, 1.19)]:
        g = group("cabin", (x, y, bank(x, y) - 0.041), (0, 0, -0.335))
        g.scale = (h,) * 3
        wall(g, (0, 0, 0.389), 1.381, 0.928, 0.844, "A65737")
        for s in (-1, 1):
            a = 0.541
            box(g, (s * 0.382, 0, 0.87), (0.972, 1.262, 0.143), "415077", 0.061, (0, s * a, 0))
            box(g, (s * 0.382, 0, 0.949), (0.982, 1.264, 0.126), "FFFFFF", 0.063, (0, s * a, 0))
            wall(g, (0.395 * s, -0.464, 0.394), 0.304, 0.042, 0.319, window, 0.01)
            area((x + 0.316 * s, y - 0.67, bank(x, y) + 0.4), 0.348, 12, "FF9D4F", (x, y - 0.918, bank(x, y)))
        wall(g, (0.432, 0, 1.052), 0.208, 0.282, 0.679, "944535", 0.029)
    for i in range(105):
        x = U(-13, 13)
        y = U(3.861, 9.282)
        if min(abs(x - v) for v in (-8.8, 5.833, 7.88)) < 1:
            continue
        pine(None, x, y, bank(x, y), U(0.558, 2.175), "21547A", True)
    for i in range(30):
        x = U(-13, 13)
        y = U(-5, 7)
        sphere(None, (x, y, 0.711), (U(0.284, 0.987), 0.452, U(0.044, 0.244)), "B5E0FF", n=14)


def spire(p, x, y, z, s, roof="477DB2"):
    g = group("tower", (x, y, z), (0, 0, 0.027))
    g.scale = (s,) * 3
    tube(g, (0, 0, 0.724), 0.381, 1.448, "FFF5D7", b=0.034, n=23)
    for i in range(6):
        a = tau * i / 6
        box(g, (sin(a) * 0.364, -cos(a) * 0.364, 1.071), (0.117, 0.046, 0.328), glass, 0.022, (0, 0, a))
    tor(g, (0, 0, 1.33), 0.38, 0.046, straw)
    lathe(
        g,
        (0, 0, 1.48),
        [(0.002, 0), (0.53, 0), (0.493, 0.099), (0.296, 0.345), (0.073, 0.936), (0.01, 1.152)],
        roof,
        n=16,
    )
    sphere(g, (0, 0, 2.651), 0.074, straw, n=16)
    line(g, [(0, 0, 2.708), (0, 0, 2.994)], 0.016, straw)
    grid(
        g,
        (0, 0, 2.905),
        "FF6836",
        lambda u, v: (0.511 * u, 0.067 * sin(6 * u), 0.056 * cos(u * 7) + 0.193 * (v - 0.5) * (1 - u)),
        16,
        6,
        loop=False,
    )


def sky():
    billows(11, 14, "FBF5FF", 1.83, 0.76)
    billows(16, 11, "F9E6F5", -0.98, 1.74)
    for x, y, z, s in [
        (-8.7, 6, 2.435, 1.63),
        (-3.97, 3, 2.511, 0.83),
        (5.626, 8, 2.633, 2.414),
        (11.937, 4, 1.821, 1.411),
        (-0.04, 7, -0.197, 1.172),
    ]:
        cliff(x, y, z, s, "B5D77E", "8D80AD", -0.303)
        if x > 3 and x < 8:
            for a, d, k in [
                (-1.19, -0.01, 1.06),
                (0.236, 0.517, 1.52),
                (0.65, -0.46, 0.85),
                (1.29, 0.28, 0.67),
            ]:
                spire(None, x + a, y + d, z + 0.028, k, "596DB7")
            wall(None, (x + 0.15, y, z + 0.787), 1.743, 1.386, 1.6, "F4DBCD")
            for j in range(6):
                wall(None, (x - 0.59 + j * 0.294, y, z + 1.604), 0.19, 1.38, 0.254, "FFE5BE")
        elif s > 1:
            spire(None, x, y, z + 0.073, 0.942, "C7749F")
        for i in range(6):
            a = i * 2.4
            topiary(
                None,
                x + s * 0.803 * cos(a),
                y + s * 0.803 * sin(a),
                z,
                U(0.36, 0.71),
                choice(["F7B8AF", "FFA2AF", "FFCED0"]),
            )
    for a in [(3, 7, 2.567), (-8.61, 6, 2.508)]:
        x, y, z = a
        line(None, [(x, y, z - 0.182), (x - 0.041, y, 0.56), (x + 0.03, y, -4.82)], 0.159, "AEEAFA")
    billows(9, 0, "FFEEF0", -2.88, 2.08)


def factory():
    billows(8, 16, "F5C7AB", 2.443, 0.682)
    for j in range(2):
        for i in range(23):
            x = -14 + i * 1.29 + U(-0.294, 0.311)
            y = 15 - j * 3
            h = U(2.2, 5.394) - j * 0.541
            wall(None, (x, y, h * 0.5 - 1.463), U(0.763, 1.69), 1.593, h, ["AB8AA7", "936982"][j])

    def chimney(g, x, y, z, h):
        for j in range(7):
            tube(
                g,
                (x, y, z + (j + 0.5) * h / 7),
                0.322 - j * 0.011,
                h / 7,
                "CB6341" if not j % 2 else "FFE6AE",
                b=0.005,
                n=24,
            )
        tor(g, (x, y, z + h), 0.264, 0.044, "6A4054")
        for i in range(7):
            k = i / 6
            sphere(
                g,
                (x + 0.44 * k + 0.638 * k**2, y + 0.125 * k, z + h + 0.17 + k * 1.26),
                (0.115 + 0.313 * k, 0.163 + 0.192 * k, 0.176 + 0.154 * k),
                mat("EACBBC", 0.9, glow=0.17),
                n=20,
            )

    for x, y, z, s in [
        (-9.811, 6, 0.0, 1.282),
        (-4.653, 4, -0.733, 0.963),
        (2.28, 7, -0.255, 0.763),
        (7.41, 6, -0.061, 1.343),
        (11.418, 4, -0.69, 0.796),
    ]:
        g = group("mill", (x, y, z), (0, 0, U(-0.372, 0.387)))
        g.scale = (s,) * 3
        wall(g, (0, 0, -1.432), 3.396, 2.606, 6.696, "724458")
        for i in range(6):
            for j in range(3):
                wall(
                    g,
                    (-1.289 + i * 0.526, -1.288, 0.147 + j * 0.509),
                    0.343,
                    0.082,
                    0.27,
                    window if U(0, 1) > 0.27 else glass,
                    0.012,
                )
        for j in range(2):
            wall(g, (0, 0, 1.937 + j * 0.128), 3.452, 2.7, 0.14, "AB4F3A" if j else "CD7C37")
        for i in range(2):
            chimney(g, -0.812 + i * 1.38, 0.08, 2, U(1.05, 2.915))
        tube(g, (1.72, -1.341, 0.616), 0.647, 3.584, "915B6C", b=0.179, n=24)
        for i in range(5):
            tor(g, (1.72, -1.341, 0.071 + i * 0.534), 0.647, 0.059, "C88449")
        line(
            g,
            [
                (1.721, -1.335, 2.31),
                (1.72, -1.331, 2.688),
                (1.469, -1.311, 2.917),
                (0.672, -1.308, 2.881),
                (0.337, -1.309, 2.357),
                (0.329, -1.292, 1.992),
            ],
            0.132,
            "CC7033",
        )
    terrain(None, lambda x, y: -0.53 - 0.072 * cos(x * 2), "90536B", -16, 16, -15, 14, 76, 23)
    for j in range(3):
        x = -13 + U(-0.439, 0.739)
        line(
            None,
            [(x, 0.45, -0.09 + j * 0.328), (12, 0.45, -0.09 + j * 0.328)],
            0.132,
            "824D4E" if j != 1 else "C9561B",
        )
        for i in range(11):
            coin(None, (i * 2.51 + x, 0.45, -0.09 + j * 0.328), 0.18, 0.092, "A07965", side)


def temple():
    billows(8, 14, "FFDFB3", 1.407, 0.872)
    highlands(["DBAA8B", "B69286", "928784"])
    for x, y, z, s in [(-7.461, 6, 1.881, 1.189), (3.622, 8, 2.073, 1.444), (10.599, 4, 1.776, 0.943)]:
        cliff(x, y, z, 2.669 * s, "A3AE56", "B78760", 0.39)
        g = group("Acropolis", (x, y, z), (0, 0, -0.332))
        g.scale = (s,) * 3
        for i in range(4):
            wall(g, (0, 0, 0.119 + 0.156 * i), 4.319 - i * 0.189, 2.349 - i * 0.169, 0.19, "F4C994")
        for i in range(6):
            for a in (-0.634, 0.633):
                lathe(
                    g,
                    (-1.494 + i * 0.599, a, 0.638),
                    [(0.25, 0), (0.243, 0.09), (0.164, 0.194), (0.145, 1.684), (0.227, 1.73), (0.251, 1.798)],
                    "FFF1D7",
                    n=12,
                )
                wall(g, (-1.494 + i * 0.599, a, 2.489), 0.477, 0.489, 0.132, straw)
        wall(g, (0, 0, 2.642), 3.892, 2.054, 0.224, "FFF3D5")
        for i in (-1, 1):
            box(g, (0.886 * i, 0.0, 3.016), (2.171, 2.136, 0.161), "C96B45", 0.034, (0, 0.357 * i, 0))
        mesh(
            [(-1.845, -0.959, 2.733), (1.845, -0.959, 2.733), (0, -0.959, 3.34)],
            [(0, 1, 2)],
            "EDB677",
            parent=g,
        )
        badge(g, (0, -1.022, 2.964), 0.224, 0.084, "FFF2B2")
        for i in range(16):
            a = 2.399 * i
            if sin(a) < -0.56:
                continue
            sphere(
                g,
                (cos(a) * 2.413, sin(a) * 2.142, 0.579),
                (0.207, 0.239, U(0.55, 1.421)),
                choice(["7E8A45", "657641"]),
                n=14,
            )
    billows(10, 1, "FFE7BD", -2.346, 1.372)


def egypt():
    hills("D9815F", 1.64, 16, 4.908)
    for x, y, z, s in [
        (-9.37, 10, 0.417, 3.151),
        (-4.453, 7, 0.127, 4.396),
        (4.886, 12, 0.813, 4.597),
        (10.292, 7, 0.742, 3.854),
    ]:
        g = group("Giza", (x, y, z), (0, 0, -0.561))
        g.scale = (s,) * 3
        for i in range(20):
            r = 0.867 * (1 - i / 20)
            wall(g, (0, 0, i * 0.055), r * 2, r * 2, 0.058, "E9A856" if i < 18 else straw, 0.003)
        lathe(g, (0, 0, 1.059), [(0, 0), (0.075, 0), (0, 0.061)], straw, (0, 0, 0.785), n=4)

    def dunes(x, y):
        return (
            1.34
            + sin(0.298 * x - 0.292 * y) * 0.582
            + 0.18 * sin(x * 0.77 + y * 0.571)
            - 0.032 * (y - 5.514) ** 2
        )

    terrain(None, dunes, "EFA356", y0=-9, y1=12)
    for x, y in [(1.442, 5), (-11.78, 3), (8.43, 0.661)]:
        z = dunes(x, y) - 0.321
        g = group("obelisk", (x, y, z), (0, 0, 0.581))
        lathe(
            g,
            (0, 0, 0.132),
            [(0, 0), (0.483, 0.0), (0.491, 0.231), (0.314, 0.266), (0.241, 2.937), (0, 3.29)],
            "D88946",
            n=4,
        )
        for j in range(8):
            wall(g, (0, -0.235, 0.412 + j * 0.301), 0.089, 0.015, 0.177, "AA663B", 0.001)
    for j, x in enumerate(
        [-10.609, -9.93, -7.59, -6.946, -1.945, -0.31, 3.854, 7.459, 8.494, 10.496, 11.669, 12.548]
    ):
        y = U(0.31, 4)
        palm(x, y, dunes(x, y) - 0.142, U(0.713, 1.528))
    terrain(
        None,
        lambda x, y: 0.331 + 0.535 * sin(0.439 * x + y * 0.46) - 0.08 * (y + 2.944) ** 2,
        "CA7849",
        y0=-9,
        y1=1,
    )


{
    "valley": valley,
    "coast": coast,
    "moon": moon,
    "sky": sky,
    "factory": factory,
    "temple": temple,
    "egypt": egypt,
}[place]()
render("land-" + place, 18 if "hd" in params else 6)
