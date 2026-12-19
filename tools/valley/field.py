from kit import *
from random import choice, uniform as U

rand.seed(106)
hd = "hd" in params
N = 2800 if hd else 1120
H = N * 3 // 7
cam = camera((0, -40, 11), (0, 0, 4), 24, N, H)
env("DBECFF", 0.96)
sun((-5, -4, 9), 3.2, "FFE6B5", 0.135)
sun((3, 5, 4), 2, "FFFACD", 0.38)


def pine(p, x, y, z, h, tint=None, snow=False):
    a = tint or choice(["467C46", "529152", "388356", "4E963C", "69A045"])
    tube(p, (x, y, z + h * 0.16), h * 0.052, h * 0.34, "825A35", b=0, n=8)
    for i in range(3):
        c = h * (0.32 - i * 0.056)
        z1 = z + h * (0.155 + i * 0.215)
        t = lathe(
            p,
            (x, y, z1),
            [
                (0, 0),
                (c * 0.81, 0),
                (c, 0.048 * h),
                (c * 0.975, 0.093 * h),
                (c * 0.72, 0.19 * h),
                (c * 0.25, 0.375 * h),
                (0, 0.41 * h),
            ],
            a,
            n=16,
        )
        if snow:
            lathe(
                p,
                (x, y, z1 + 0.082 * h),
                [
                    (0, 0),
                    (c * 0.89, 0),
                    (c * 1.032, 0.028 * h),
                    (c, 0.059 * h),
                    (c * 0.51, 0.25 * h),
                    (c * 0.27, 0.33 * h),
                    (0, 0.365 * h),
                ],
                "F5FCFF",
                n=16,
            )


def topiary(p, x, y, z, h, col=None):
    tree = group("tree", (x, y, z), (0, U(-0.16, 0.16), U(-0.24, 0.24)), p)
    tree.scale = (h,) * 3
    tube(tree, (0, 0, 0.29), 0.044, 0.62, "835433", (0, 0, 0), 0, 9)
    a = col or choice(["A3CA33", "7DBA2C", "52A542", "ADC932", "4E943D", "8EBE17"])
    for i in range(5):
        dx = cos(i * 2.4) * (0.185 if i else 0)
        dy = sin(i * 2.4) * (0.175 if i else 0)
        sphere(tree, (dx, dy, 0.6 + (0.21 if not i else U(-0.09, 0.14))), (0.225, 0.216, 0.285), a, n=18)


def cloud(p, x, y, z, h, s=1):
    c = group("billow", (x, y, z), (0, 0, 0), p)
    c.scale = (h * s, h, h)
    col = mat("FFFEFF", 0.87, glow=0.43)
    for i in range(9):
        f = (i - 4) / 4
        w = 1 - 0.658 * abs(f)
        r = U(0.66, 1.22) * w
        sphere(c, (f * 1.71, U(-0.4, 0.4), r * 0.73), (r * 1.13, r, r), col, n=28)
    for i in range(6):
        f = (i - 2.5) / 2.5
        w = 0.618 - 0.41 * abs(f)
        r = U(0.4, 0.91) * w
        sphere(c, (f * 2.23, -0.43, r * 0.6), (r * 1.4, r, r), col, n=20)
    sphere(c, (0, 0, 0.066), (2, 0.69, 0.18), col)


def terrain(p, fn, h, x0=-15, x1=15, y0=-9, y1=15, nu=150, nv=65):
    def geom(u, v):
        x = x0 + u * (x1 - x0)
        y = y0 + (y1 - y0) * v
        return (x, y, fn(x, y))

    return grid(p, (0, 0, 0), h, geom, nu, nv, loop=False)


def ridge(x, y):
    return (
        0.82
        + 0.613 * sin(x * 0.56 + 1.12)
        + 0.442 * cos(y * 0.49 - 2.4)
        + 0.12 * sin(x * 0.94 + y * 0.45)
        - 0.19 * (y - 5.5) ** 2
    )


def ground(x, y):
    return (
        -0.058
        + 0.15 * cos(x * 0.69 + 2.31)
        + 0.038 * sin(y * 2.15 + x)
        + 0.1 * cos(y * 0.64)
        - 0.062 * max(y - 1, 0) ** 2
        + 0.076 * max(abs(x) - 8, 0)
    )


def country(p, start=-14, end=14):
    terrain(p, ridge, mat("8BB941", 0.83), y0=1.7, y1=10)
    for i in range(80):
        x = U(start, end)
        y = U(5.3, 8.23)
        z = ridge(x, y)
        if abs(x) < 1.6 or x > 8:
            continue
        if i % 5:
            pine(p, x, y, z - 0.22, U(0.4, 1.47))
        else:
            topiary(p, x, y, z - 0.05, U(0.6, 1.05))
    for i in range(176):
        x = U(start, end)
        y = U(3.4, 6.6)
        z = ridge(x, y)
        if z < 0:
            continue
        sphere(
            p,
            (x, y, z),
            (0.217, 0.153, U(0.082, 0.193)),
            choice(["6EAB27", "88C133", "50942E", "D1DD34"]),
            n=10,
        )
    for x, y, h in [
        (12.13, 4.2, 3.44),
        (11.21, 4.96, 1.9),
        (-11.51, 4.64, 2.51),
        (-10.55, 5.65, 1.85),
        (-1.18, 5.2, 1.39),
        (-0.63, 5.55, 1.06),
    ]:
        topiary(p, x, y, ridge(x, y) - 0.06, h)


def mountains(p):
    for level, (y, col, detail) in enumerate(
        [(19, "95CEDF", "AFE3E1"), (15, "7FC6C3", "6CAAAF"), (11, "66A88D", "5F9B81")]
    ):
        for i in range(18):
            x = -16 + i * 1.93 + U(-0.5, 0.5)
            h = U(1, 3.12) - level * 0.55
            rad = U(1.2, 2.86)
            lathe(
                p,
                (x, y + U(-0.9, 0.94), h - 4),
                [
                    (rad * 1.53, -2),
                    (1.25 * rad, 0),
                    (rad, 1.61),
                    (rad * 0.76, 2.86),
                    (rad * 0.684, 3.12),
                    (rad * 0.565, 3.51),
                    (rad * 0.395, 3.81),
                    (rad * 0.19, 3.97),
                    (0, 4),
                ],
                mat(col, 0.95, glow=0.22),
                n=24,
                rr=0.56,
            )
            if level == 2:
                for j in range(8):
                    x0 = x + U(-rad * 0.52, rad * 0.52)
                    pine(p, x0, y - 1, h - 1.58, U(0.5, 0.96), mat(detail, 0.86, glow=0.16))


def house(p, pt, h=1, ang=-0.25, roof="DB5725"):
    g = group("hut", pt, (0, 0, ang), p)
    g.scale = (h,) * 3
    box(g, (0, 0, 0.38), (1.18, 0.88, 0.78), "FFE9B3", 0.053)
    for s in (-1, 1):
        box(g, (s * 0.34, 0, 0.917), (0.91, 1.13, 0.166), roof, 0.048, (0, 0.545 * s, 0))
    box(g, (0, 0, 0.757), (0.62, 0.87, 0.62), "F4D799", 0.031, (0, pi / 4, 0))
    box(g, (0.41, 0.22, 1.058), (0.146, 0.236, 0.647), "B8522C", 0.025)
    box(g, (0.41, 0.22, 1.35), (0.18, 0.25, 0.144), "8B3A29", 0.023)
    for s in (-1, 1):
        box(g, (s * 0.348, -0.442, 0.451), (0.23, 0.035, 0.269), "BD743A", 0.016)
        box(g, (s * 0.348, -0.469, 0.451), (0.18, 0.026, 0.202), "55656E", 0.012)
    box(g, (0, -0.442, 0.266), (0.243, 0.055, 0.536), "713C23", 0.021)
    coin(g, (0, -0.451, 0.815), 0.081, 0.03, "FFFADD", b=0.011)
    return g


def mill(p, x, y, z, H=1):
    g = group("mill", (x, y, z), (0, 0, -0.27), p)
    g.scale = (H,) * 3
    lathe(
        g,
        (0, 0, 0),
        [(0.63, -0.2), (0.59, 0.3), (0.412, 1.58), (0.435, 1.644), (0.442, 1.679)],
        "FFEDD1",
        n=28,
    )
    tube(g, (0, 0, 0.132), 0.62, 0.29, "C87638", b=0.036, n=20)
    lathe(
        g,
        (0, 0, 1.62),
        [(0.554, -0.039), (0.58, 0.017), (0.54, 0.11), (0.344, 0.317), (0.18, 0.421), (0, 0.51)],
        "DC421C",
        n=32,
    )
    tor(g, (0, 0, 1.619), 0.54, 0.056, "A53424")
    tor(g, (0, 0, 0.812), 0.542, 0.043, "D68942")
    for th in range(6):
        w = group("door", (0, 0, 0), (0, 0, th * 1.047), g)
        box(w, (0, -0.535, 0.3), (0.25, 0.113, 0.598), "A15830", 0.064)
        box(w, (0, -0.456, 1.141), (0.14, 0.1, 0.26), "503B30", 0.052)
    coin(g, (0, -0.537, 1.625), 0.18, 0.252, "E9A049")
    sphere(g, (0, 0, 2.13), 0.069, "FFB833")


def rotor():
    g = group("rotor")
    for i in range(4):
        blade = group("blade", (0, 0, 0), (0, i * pi / 2, 0), g)
        wood = "A35B30"
        box(blade, (0.0, 0, 0.619), (0.084, 0.1, 1.395), wood, 0.024)
        box(blade, (0.143, 0.016, 0.816), (0.266, 0.048, 0.923), "FFF3C2", 0.011)
        for j in range(5):
            box(blade, (0.128, -0.01, 0.361 + 0.232 * j), (0.315, 0.052, 0.041), wood, 0.015)
        box(blade, (0.267, -0.02, 0.816), (0.037, 0.059, 0.95), wood, 0.014)
    coin(g, (0, -0.05, 0), 0.163, 0.182, "AB522F", b=0.055)
    sphere(g, (0, -0.14, 0), 0.111, "FCC140")
    cam.location = (0, -15, 0)
    look(cam, (0, 0, 0))
    cam.data.ortho_scale = 2.866
    scene.render.resolution_x = 512
    scene.render.resolution_y = 512
    render("rotor", 16)


def fence(p, start, end, y=2):
    old = None
    wood = mat("CC843A", 0.58, bump=0.12)
    cap = "F3B050"
    for i in range(int((end - start) / 0.731) + 1):
        x = start + i * 0.731
        cy = y + sin(x * 0.857) * 0.517
        z = ground(x, cy)
        r = U(-0.12, 0.12)
        h = U(0.76, 0.921)
        box(p, (x, cy, z + 0.281), (0.153, 0.155, h), wood, 0.037, (0.06, r, 0))
        box(
            p,
            (x + r * 0.37, cy - 0.017, z + 0.275 + h * 0.5),
            (0.171, 0.185, 0.071),
            cap,
            0.029,
            (0.06, r, 0),
        )
        if old:
            a = Vector((x, cy + 0.081, z)) - old
            for dz in (0.462, 0.16):
                bar = box(p, old + a * 0.5 + Vector((0, 0, dz)), (a.length + 0.06, 0.1, 0.124), wood, 0.031)
                bar.rotation_euler = a.to_track_quat("X", "Z").to_euler()
        coin(p, (x + 0.17 * r, cy - 0.093, z + 0.456), 0.029, 0.02, "765439", front, 0.006, 10)
        old = Vector((x, cy + 0.081, z))


def daisy(p, x, y, z, h, tint="FFF4CC", small=False):
    g = group("flower", (x, y, z), (U(-0.34, 0.19), U(-0.575, 0.58), U(-0.82, 0.71)), p)
    g.scale = (h,) * 3
    if not small:
        line(g, [(0, 0, -0.43), (0.077, 0.04, 0.366), (0, 0, 1)], 0.039, "599525")
        for s in (-1, 1):
            sphere(
                g, (0.27 * s, -0.04, 0.35 + s * 0.192), (0.13, 0.066, 0.31), "6EAE14", (0, s * 0.964, 0), n=12
            )
    f = group("bloom", (0, 0, 1), (-0.361, 0, 0), g)
    for i in range(7):
        a = i * tau / 7
        sphere(f, (0.229 * sin(a), 0, 0.229 * cos(a)), (0.113, 0.086, 0.197), tint, (0.21, a, 0), n=12)
    sphere(f, (0, -0.066, 0), (0.187, 0.145, 0.187), "FFB204", n=16)


def grassTufts(p, y0, y1, density, exclude):
    # one batched mesh with bands of light and dark grass
    for tint in ["6CAB1E", "84C532", "BCD936", "CCE436", "65A42F"]:
        verts = []
        faces = []
        for i in range(density):
            x = U(-13, 13)
            y = U(y0, y1)
            if exclude(x, y):
                continue
            z = ground(x, y)
            for j in range(4):
                k = len(verts)
                h = U(0.07, 0.268)
                xx = x + U(-0.155, 0.155)
                yy = y + U(-0.113, 0.113)
                tilt = U(-0.118, 0.188)
                r = U(0.02, 0.066)
                verts.extend(
                    [
                        (xx - r, yy, z - 0.049),
                        (xx + r, yy, z - 0.049),
                        (xx + r * 0.72 + tilt * 0.36, yy - 0.031, z + h * 0.67),
                        (xx + tilt, yy - 0.05, z + h),
                        (xx - r * 0.72 + tilt * 0.36, yy - 0.031, z + h * 0.67),
                    ]
                )
                faces.extend([(k, k + 1, k + 2, k + 4), (k + 4, k + 2, k + 3)])
        mesh(verts, faces, mat(tint, 0.82), parent=p)


def near(p):
    terrain(p, ground, mat("A4C943", 0.83, bump=0.21), y0=-9, y1=4.5)

    def exclude(x, y):
        return -1.87 < y < 1.87 and abs(x - 4.3) < 4.31

    grassTufts(p, -5, 3.2, 430, exclude)
    for i in range(175):
        x = U(-12.8, 12.8)
        y = U(-3.36, 2.8)
        z = ground(x, y)
        if exclude(x, y):
            continue
        h = U(0.101, 0.376)
        if i % 3 == 0:
            sphere(p, (x, y, z), (h * 0.73, h * 0.6, h * 0.39), choice(["E8B357", "B49E68", "D5BA73"]), n=12)
        else:
            daisy(p, x, y, z, h, choice(["FFF8D7", "FFE01C", "FF7743", "F9FBE4", "FFFFFF"]), small=h < 0.15)
    fence(p, -12.9, 0.21, 2.3)
    fence(p, 8.12, 13.4, 2.5)
    for x, y in [(-11.4, 0.5), (-10.3, 0.46), (9.78, 1.38), (11.34, 0.39), (-1.43, 0.462)]:
        for j in range(12):
            x0 = x + U(-1, 0.94)
            y0 = y + U(-0.5, 0.74)
            z = ground(x0, y0)
            size = U(0.19, 0.46)
            sphere(
                p,
                (x0, y0, z),
                (size, size * 0.96, U(0.24, 0.63)),
                choice(["7EBB1D", "559D36", "8FC82D", "A6C619"]),
                n=18,
            )


def foreground(p):
    for xx in [-12.15, -10.78, -0.851, 10.44, 11.3, 12.1]:
        for j in range(19):
            x = xx + U(-0.79, 0.79)
            y = U(-7.32, -5.91)
            z = -0.729
            r = U(0.25, 0.49)
            h = U(0.45, 1.1) + 0.156 * max(0, abs(x) - 9.94)
            sphere(p, (x, y, z), (r, r * 0.46, h), "5D9F25", (U(-0.37, 0.22), U(-1.18, 1.18), 0), n=18)
        for j in range(5):
            x = xx + U(-0.93, 0.84)
            y = U(-8.42, -6.73)
            daisy(p, x, y, -0.58, U(0.47, 1.24), choice(["FFF6E4", "FFF9DD", "FFC91A", "FF7B42"]))
