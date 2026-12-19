from fur import *
from numpy import abs as av

hd = "hd" in params
action = params[params.index("act") + 1] if "act" in params else None
N = 464 if action else 1440 if hd else 710
cam = camera((0, -14, 0.20), (0, 0, 0.12), 3.74, N, N)


def lighting():
    area((-3.52, -4.26, 6), 3.44, 446, "FFF6ED", (0, 0, 0))
    area((3.5, -4, 2), 4.17, 156, "FFEAE2", (0, 0, 0))
    area((3.34, 1.011, 2.65), 1.88, 1432, "FFF9DF", (0, 0, 0))
    area((-3.17, 1.64, 2.28), 2.44, 1506, "D8EBFF", (0, 0, 0))
    area((-0.56, -3.16, -2.81), 4.53, 96, "FFE5DD", (0, 0, 0))
    env("F3F4FF", 0.451)


lighting()
fox = "fox" in params
fish = "fish" in params
dad = "dad" in params
mimi = not fox and not fish and not dad
pigs = mimi or dad
who = "dad" if dad else "fox" if fox else "fish" if fish else "mimi"
happy = "joy" in params
rose = "FF8595" if fox else "FFCE36" if fish else "FFD5CA"
fluff = "FFF7E8" if fox else "FFF4D0" if fish else "FFE6E1"
tint = "FF929D" if fox else "FF9775" if fish else "FFA196" if mimi else "FFA99E"
eyeline = mat("38110C", 0.83)
gleam = mat("FFFFFB", 0.18, glow=0.97)
sclera = mat("F5F1EF", 0.4)


# Small corneal reflections stay legible when the camera faces the rim lights.
def chocolate(h, gloss, specular):
    material = mat(h, gloss)
    material.node_tree.nodes["Principled BSDF"].inputs["Specular IOR Level"].default_value = specular
    return material


pupil = chocolate("180C0C", 0.394, 0.233)
ring = chocolate("693B27", 0.39, 0.176)
gold = mat("C38B54", 0.357, 0.713, bump=0.37)
edge = mat("FFE7AF", 0.278, 0.723, bump=0.13)
hide = mat("603720", 0.529, 0.0, bump=0.46)
brim = mat("65532D", 0.671, bump=0.68, sheen=0.14)
cap = mat("625E38", 0.65, bump=0.63, sheen=0.148)
olive = mat("5F5D34", 0.665, bump=0.466, sheen=0.161)
burnt = mat("422318", 0.511, bump=0.375)
thread = mat("CFB16D", 0.746)
lens = mat("245B9B", 0.146, 0.507, coat=0.127)
head = group(
    "face",
    (0, 0, 0),
    (
        -0.069 if not dad else -0.187,
        0.278 if mimi else 0.319 if fish else 0.191 if fox else 0.116,
        -0.031 if not dad else 0.199,
    ),
)
if action:
    head.rotation_euler = (
        -0.034 if not dad else -0.101,
        0.034 if not fox else 0.062,
        0.445 if not dad else 0.381,
    )
    if action == "glee":
        head.rotation_euler.y = 0.129
    if action == "wink":
        head.rotation_euler.y = -0.066
    if action == "start":
        head.rotation_euler.x = -0.17
    if action == "look":
        head.rotation_euler.z = 0.112
    if action == "sob":
        head.rotation_euler.x = 0.066
    if action == "rage":
        head.rotation_euler.x = 0.051
    if action == "look" and fox:
        head.rotation_euler.y = -0.167
width = 1.058 if not dad else 1.142
height = 0.905 if not dad else 0.982


def breadth(z):
    k = root(np.maximum(0.00001, 1 - (z / height) ** 2))
    return (
        width
        * k ** (0.81 if not dad else 0.934)
        * (1 + (0.195 if mimi else 0.168 if not dad else 0.127) * exp(-(((z + 0.477) / 0.339) ** 2)))
    )


def expression(x):
    # Shape edges stay attached to the same cheek surface in every expression.
    h = -0.423 if pigs else -0.304 if fox else -0.207
    w = 0.314 if pigs else 0.217 if fox else 0.359
    if action in ["start", "pant", "tired", "dizzy"]:
        w = {"start": 0.149, "pant": 0.116, "tired": 0.119, "dizzy": 0.176}[action]
        h -= 0.042
        lip = (
            root(np.maximum(0, 1 - (x / w) ** 2))
            * ({"start": 0.179, "pant": 0.102, "tired": 0.048, "dizzy": 0.133}[action])
        )
        return x / w, h - lip, h + lip
    t = x / w
    if action == "sob":
        return t, h - 0.028 - 0.103 * t * t, h + 0.088 - 0.192 * t * t
    if action == "rage":
        return t, h - 0.049 + 0.024 * t * t, h + 0.023 + 0.026 * t * t
    if action in ["laugh", "glee", "wink"]:
        topline = h + 0.123 + 0.067 * t * t
        return t, topline - (0.383 if not fish else 0.441) * root(np.maximum(0, 1 - t * t)), topline
    curve = h - 0.05 + 0.144 * t * t
    return t, curve - 0.018, curve + 0.018


def mouthShape(x, z):
    size = 0.263 if mimi else 0.19 if fox else 0.352
    t = x / size
    z0 = -0.272 if mimi else -0.222 if fox else -0.178
    top = z0 + 0.034 * t * t + 0.006 * np.cos(t * 6)
    bottom = (
        z0
        - (0.351 if mimi else 0.313 if fox else 0.431) * root(np.maximum(0, 1 - t * t)) ** 0.847
        + 0.033 * t * t
    )
    return t, top, bottom


def geometry(x, z, front, k):
    ax = av(x)
    f = np.maximum(0, front)
    y = -0.91 * front * k
    cheek = gauss(ax, z, 0.61, -0.309, 0.391, 0.27) * f**0.41
    dimple = gauss(ax, z, 0.446, 0.143, 0.295, 0.257) * f
    snub = gauss(ax, z, 0, -0.445, 0.57, 0.485) * f
    y -= (0.354 if dad else 0.391 if fish else 0.411) * cheek - 0.109 * dimple + 0.091 * snub
    if action:
        t, bot, top = expression(x)
        y += (
            0.039
            * softzone((1 - av(t)) / 0.25)
            * softzone((top - z + 0.041) / 0.07)
            * softzone((z - bot + 0.041) / 0.07)
            * f
        )
    elif dad:
        y += 0.026 * exp(-(((z + 0.423 - 0.103 * (x / 0.457) ** 2) / 0.033) ** 2) - (x / 0.459) ** 10) * f
        y += 0.011 * gauss(ax, z, 0.449, -0.315, 0.064, 0.048) * f
    else:
        t, top, bottom = mouthShape(x, z)
        cavity = (
            softzone((1 - av(t)) / 0.175 + 0.244)
            * softzone((top - z + 0.031) / 0.084)
            * softzone((z - bottom + 0.036) / 0.082)
        )
        y += 0.058 * cavity * f
    if fox:
        y -= 0.06 * gauss(ax, z, 0, -0.143, 0.252, 0.093) * f
    if fish:
        y -= 0.049 * gauss(ax, z, 0, -0.153, 0.358, 0.091) * f
    return y


def face(u, v):
    a = (u - 0.75) * tau
    th = (v - 0.5) * pi
    z = height * sinv(th)
    k = cosv(th)
    front = cosv(a)
    x = breadth(z) * sinv(a)
    ax = av(x)
    y = geometry(x, z, front, k)
    if pigs:
        tone = mix(color(rose), color(fluff), gauss(ax, z, 0.583, -0.263, 0.571, 0.413))
    else:
        arc = 0.087 + 0.462 * (1 - exp(-ax * 4.6)) - 0.62 * ax**2
        if fish:
            arc = -0.018 + 0.037 * cosv(ax * 6) - 0.079 * ax
        tone = mix(
            color(rose),
            color(fluff),
            softzone(((arc - z) + 0.035) / (0.075 if fox else 0.14)) * softzone((front - 0.049) * 12),
        )
    tone = mix(
        tone, color(tint), gauss(ax, z, 0.771, -0.271, 0.272, 0.228) * np.maximum(0, front) ** 0.24 * 0.987
    )
    return vector(x, y, z), tone


def furmask(x, y, z):
    nose = ((x / 0.148) ** 2 + ((z + 0.119) / 0.091) ** 2 > 1.0) | (y > -0.32) if fox else True
    if action:
        t, bot, top = expression(x)
        return nose & ((av(t) > 1.094) | (z < bot - 0.021) | (z > top + 0.027) | (y > -0.3))
    if dad:
        return ((av(z + 0.423 - 0.103 * (x / 0.457) ** 2) > 0.011) | (av(x) > 0.47)) | (y > -0.3)
    # Clear the short nap around the light muzzles. Extend the opening
    # horizontally too so the side tufts stay out of the smile at oblique views.
    if fox or fish:
        t, top, bottom = mouthShape(x * (0.936 if fox else 0.958), z)
        return nose & ((av(t) > 1.146) | (z < bottom - 0.021) | (z > top + 0.031) | (y > -0.3))
    t, top, bottom = mouthShape(x * 0.949, z)
    return nose & ((av(t) > 1.106) | (z < bottom - 0.017) | (z > top + 0.024) | (y > -0.3))


coat(
    head,
    face,
    472000,
    0.027 if dad else 0.032,
    0.00111,
    303,
    214,
    mask=furmask,
    brush=lambda p: p * np.array([1, 0, 1]) + np.array([0.012, 0.17, -0.004]),
)


def faceY(x, z):
    k = root(np.maximum(0.0001, 1 - (z / height) ** 2))
    f = root(np.maximum(0.001, 1 - (x / breadth(z)) ** 2))
    return geometry(x, z, f, k)


def pigEar(s):
    e = group("ear", (s * 0.679, 0.147, 0.549 if mimi else 0.355), (0.102, 0, 0), head)

    def fn(u, v):
        a = tau * u
        r = sinv(pi * v) ** 0.542
        x = s * (0.927 * v + 0.06 * r * cosv(a))
        y = (
            -0.349 * v
            + 0.204 * cosv(a) * r**0.8
            + 0.152 * exp(-(((v - 0.59) / 0.344) ** 2) - ((u - 0.5) / 0.202) ** 2)
        )
        z = 0.115 + 0.19 * sinv(pi * v) - (0.435 if dad else 0.314) * v + 0.309 * sinv(a) * r
        tone = mix(
            color("FFDFCE"),
            color("FF9A96"),
            softzone((1 - ((u - 0.5) / 0.194) ** 2 - ((v - 0.51) / 0.507) ** 2) * 1.87),
        )
        return vector(x, y, z), tone

    coat(
        e,
        fn,
        35600,
        0.036,
        0.00133,
        72,
        58,
        flip=s < 0,
        brush=lambda pos: np.array([s, 0, -0.36]) + pos * 0.165,
    )


def eyes(s):
    x = 0.474 if not dad else 0.443
    z = 0.132 if pigs else 0.117 if fish else 0.079
    ey = group(
        "sight",
        (s * x, faceY(x, z) - (0.027 if fish else 0.038 if not dad else 0.004), z),
        (0.071, 0, s * 0.315),
        head,
    )
    if dad:
        ey.scale = (0.875, 0.889, 0.886)
    if fox:
        ey.scale = (0.905, 0.934, 0.873)
    if fish:
        ey.scale = (1.161, 1.111, 1.142)

    # Fit the eyelids, lashes and brows to the face, including at silhouette angles.
    def lash_points(points, offset=0.022):
        local = ey.rotation_euler.to_matrix()
        for a, _, c in points:
            xx, _, zz = ey.location + local @ Vector((a * ey.scale.x, 0, c * ey.scale.z))
            yield (xx, faceY(xx, zz) - offset, zz)

    if action:
        if action == "start":
            ey.scale *= 1.115
        if action == "dizzy":
            pts = []
            for a in np.linspace(0, 4.85 * pi, 35):
                radius = 0.031 + 0.0121 * a
                pts.append((radius * cos(a), -0.064, radius * sin(a)))
            line(ey, pts, 0.035, eyeline)
            return
        if action == "sob":
            line(
                ey,
                [
                    (-0.202 * s, -0.039, -0.058),
                    (-0.109 * s, -0.068, 0.033),
                    (0.065 * s, -0.079, 0.045),
                    (0.226 * s, -0.082, 0.129),
                ],
                0.041,
                eyeline,
                rad=[0.4, 1.08, 1.03, 0.34],
            )
            line(
                ey,
                [(-0.192 * s, -0.054, -0.062), (0.171 * s, -0.119, -0.034)],
                0.033,
                eyeline,
                rad=[0.45, 1.0],
            )
            return
        if action in ("focus", "rage", "tired", "pant") and not (mimi or fish):
            high = 0.388 if not fox else 0.327
            z1 = 0.231 if action == "rage" else 0.329 if action == "focus" else 0.411
            line(
                ey,
                [(-0.21 * s, -0.061, z1), (-0.04 * s, -0.061, high), (0.194 * s, 0.007, high + 0.019)],
                0.042 if action == "rage" else 0.026,
                eyeline,
                rad=[0.73, 1, 0.14],
            )
        shut = action in ("blink", "glee") or (action == "wink" and s < 0)
    else:
        shut = (fox and not happy) or (happy and not fox)
    if shut:
        lash = [
            (-0.265, 0.015, -0.061),
            (-0.196, -0.03, 0.062),
            (-0.03, -0.051, 0.136),
            (0.096, -0.064, 0.111),
            (0.208, -0.072, 0.016),
            (0.245, -0.068, -0.041),
        ]
        line(
            head,
            list(lash_points([(x * s, y, z) for x, y, z in lash])),
            0.047 if fox else 0.036,
            eyeline,
            rad=[0.45, 1, 1.14, 1.07, 0.754, 0.241],
        )
        if fox or fish:
            for i in range(3):
                line(
                    head,
                    list(
                        lash_points(
                            [
                                (s * (0.085 + 0.048 * i), -0.061, 0.111 - 0.041 * i),
                                (s * (0.215 + i * 0.048), -0.061, 0.138 - 0.048 * i),
                                (s * (0.271 + i * 0.036), -0.061, 0.209 - i * 0.057),
                            ],
                            0.024,
                        )
                    ),
                    0.015,
                    eyeline,
                    rad=[0.87, 0.8, 0.09],
                )
        return
    sphere(ey, (0, 0, 0), (0.263, 0.149, 0.259), sclera, n=58)
    # brown radial iris with a darker ring
    iris = group(
        "iris",
        (
            -s * 0.047 + (-0.047 if action == "look" else 0.052 if action else -0.017 if dad else 0.006),
            -0.11,
            0.008 if pigs else 0.017,
        ),
        (0.033, -0.054, -s * 0.041),
        ey,
    )
    iris.scale = (0.939, 1, 0.961) if pigs else (0.986, 1, 1)
    sphere(iris, (0, 0, 0), (0.169, 0.069, 0.18), ring, n=62)
    for i in range(104):
        a = i * pi / 52 + rand.uniform(-0.021, 0.021)
        col = (
            rand.choice(["4B2217", "673113", "452116", "401B12", "84471D"])
            if sin(a) < 0
            else rand.choice(["40201A", "38150F", "512215"])
        )
        line(
            iris,
            [
                (cos(a) * 0.109, -0.06, sin(a) * 0.113),
                (cos(a) * 0.14, -0.045, sin(a) * 0.145),
                (cos(a + 0.023) * 0.167, -0.02, sin(a + 0.023) * 0.171),
            ],
            0.00183,
            chocolate(col, 0.65, 0.23),
            rad=[0.21, 1, 0.231],
        )
    sphere(iris, (0, -0.026, 0), (0.134, 0.059, 0.141), pupil, n=50)
    sphere(iris, (0.087, -0.072, 0.085), (0.0171, 0.016, 0.0171), gleam)
    sphere(iris, (0.103, -0.070, 0.048), (0.006, 0.007, 0.006), gleam)
    arc = np.linspace(-0.02, pi + 0.035, 21)
    line(
        ey,
        [(0.262 * cos(t), -0.012 - 0.021 * sin(t), 0.257 * sin(t)) for t in arc],
        0.009 if not fish else 0.017,
        eyeline,
        rad=[0.24 + 0.76 * sin(t) for t in arc],
    )
    if fish or fox:
        for i in range(6):
            th = 0.293 + i * 0.188
            dx = s * 0.259 * cos(th)
            dz = 0.276 * sin(th)
            line(
                ey,
                [
                    (dx, -0.011, dz),
                    (dx + 0.044 * s, -0.029, dz + 0.008),
                    (dx + 0.074 * s, -0.031, dz + 0.057),
                ],
                0.01,
                eyeline,
                rad=[1.4, 1, 0.035],
            )
    if action == "rage":
        line(
            ey,
            [(-0.225 * s, -0.127, 0.138), (0.014 * s, -0.122, 0.213), (0.229 * s, -0.064, 0.271)],
            0.046,
            eyeline,
            rad=[0.83, 1, 0.28],
        )
    if dad and not action:
        line(
            head,
            list(lash_points([(-0.183 * s, 0, 0.341), (-0.021 * s, 0, 0.383), (0.192 * s, 0, 0.342)], 0.009)),
            0.0175,
            mat("D88973", 0.72),
            rad=[0.217, 1, 0.125],
        )


def snout():
    def fn(u, v):
        a = (u - 0.75) * tau
        t = (v - 0.5) * pi
        x = 0.397 * sinv(a) * cosv(t) * (1 - 0.104 * sinv(t))
        z = 0.257 * sinv(t)
        y = -0.22 * cosv(a) * cosv(t)
        hole = gauss(av(x), z, 0.139, 0.014, 0.044, 0.054) * np.maximum(0, cosv(a)) ** 0.24
        y += 0.086 * hole
        tone = mix(color("FFAC9F"), color("B14942"), softzone(hole * 1.74))
        return vector(x, y, z), tone

    bridge = group("snout", (0, -1.061, -0.068 if not dad else -0.027), (-0.075, 0, 0), head)
    if dad:
        bridge.scale = (1.078, 1.042, 1.082)
    coat(
        bridge,
        fn,
        18400,
        0.007,
        0.0007,
        194,
        112,
        brush=lambda pos: pos * np.array([1, 0, 1]) + np.array([0.035, 0, -0.052]),
    )


def mouth():
    if action:
        w = 0.314 if pigs else 0.217 if fox else 0.359
        if action in ["start", "pant", "tired", "dizzy"]:
            w = {"start": 0.149, "pant": 0.116, "tired": 0.119, "dizzy": 0.176}[action]

        def lips(u, v):
            x = (2 * u - 1) * w
            t, bot, top = expression(x)
            z = top + (bot - top) * v
            y = faceY(x, z) - 0.035
            tone = mix(color("5D090C"), color("8D2521"), v)
            if action in ["laugh", "glee", "wink", "sob", "dizzy", "pant"]:
                tone = mix(
                    tone, color("F76658"), softzone((1 - (t / 0.76) ** 2 - ((v - 1.15) / 0.64) ** 2) * 18)
                )
            if action == "rage":
                tone = mix(
                    tone, color("FFFDE9"), softzone((1 - (t / 0.856) ** 2 - ((v - 0.312) / 0.786) ** 2) * 12)
                )
            return vector(x, y, z), tone

        coat(head, lips, 0, nu=93, nv=43, loop=False, flip=True)
        if fox:
            sphere(head, (0, -1.052, -0.120), (0.139, 0.087, 0.082), mat("182B51", 0.221, 0.162, coat=0.514))
            sphere(head, (-0.047, -1.129, -0.081), (0.031, 0.01, 0.013), gleam)
        return
    if dad:
        path = []
        for x in np.linspace(-0.468, 0.468, 32):
            z = -0.423 + 0.103 * (x / 0.457) ** 2
            path.append((x, faceY(x, z) - 0.02, z))
        line(
            head,
            path,
            0.009,
            mat("793D2F", 0.793),
            rad=[0.14 + 0.86 * sin(pi * i / 31) ** 0.37 for i in range(32)],
        )
        return

    def faceMouth(u, v):
        xx = 2 * u - 1
        x = xx * (0.263 if mimi else 0.19 if fox else 0.352)
        t, top, bottom = mouthShape(x, 0)
        z = top + (bottom - top) * v
        y = faceY(x, z) - 0.024
        tongue = softzone(
            (1 - ((t + 0.056) / 0.715) ** 2 - ((z - top + (0.363 if fish else 0.298)) / 0.166) ** 2) * 15
        )
        edge = softzone((av(t) - 0.53) / 0.52)
        tone = mix(color("61110C"), color("BB342D"), softzone(v) * (1 - 0.45 * edge))
        blush = gauss(t, v, 0.079, 0.893, 0.66, 0.392)
        tip = mix(color("BF343A"), color("FE8983"), blush)
        tone = mix(tone, tip, tongue)
        y -= tongue * (0.014 + 0.048 * blush) * sinv(v * pi)
        return vector(x, y, z), tone

    coat(head, faceMouth, 0, nu=112, nv=91, loop=False, flip=True)
    if fox:
        sphere(head, (0, -1.052, -0.120), (0.139, 0.092, 0.083), mat("182B51", 0.221, 0.162, coat=0.514))
        sphere(head, (-0.042, -1.132, -0.081), (0.032, 0.009, 0.012), gleam)


def belt(p, pt, w, h, angle=0):
    buckle = group("brass", pt, (0, angle, 0), p)
    for s in (-1, 1):
        box(buckle, (0, -0.012, s * h * 0.5), (w + 0.027, 0.038, 0.041), gold, 0.013)
        box(buckle, (s * w * 0.5, -0.012, 0), (0.041, 0.038, h), gold, 0.013)
    box(buckle, (0, -0.037, 0.012), (0.024, 0.018, h * 0.47), edge, 0.008)


def capAndGoggles():
    def hat(u, v):
        a = tau * u
        phi = (0.025 - 0.477 * sinv(a) - 0.048 * cosv(2 * a)) * (1 - v) + v * 1.57077
        x = 1.233 * cosv(phi) * cosv(a)
        y = 1.094 * cosv(phi) * sinv(a)
        z = 0.044 + 1.109 * sinv(phi)
        return x, y, z

    cloth = grid(head, (0, 0, 0), cap, hat, 121, 39)
    cloth.modifiers.new("felt", "SOLIDIFY").thickness = 0.078
    line(head, [hat(i / 100, 0) for i in range(100)], 0.072, brim, loop=True)
    line(head, [hat(i / 100, 0.096) for i in range(100)], 0.019, brim, loop=True)
    for i in range(51, 100):
        pts = [hat((i + t) / 100, 0) for t in (0.058, 0.683)]
        pts = [(x * 1.058, y * 1.074, z + 0.028) for x, y, z in pts]
        line(head, pts, 0.0078, thread, False)
    for i in range(10):
        line(head, [hat(i / 10 + 0.04, j / 32) for j in range(1, 33)], 0.0123, brim)
        for j in range(1, 21):
            line(head, [hat(i / 10 + 0.044, (j + t) / 24) for t in (0.16, 0.83)], 0.0055, thread, False)

    def band(u, v):
        a = tau * u
        x, y, z = hat(u, 0.227 + 0.21 * v)
        return 1.023 * x, 1.024 * y, z + 0.006

    beltmesh = grid(head, (0, 0, 0), hide, band, 101, 7)
    beltmesh.modifiers.new("leather", "SOLIDIFY").thickness = 0.047
    for j in (0.02, 0.96):
        line(head, [band(i / 100, j) for i in range(100)], 0.0132, burnt, loop=True)
    for s in (-1, 1):
        g = group("goggle", (s * 0.454, -0.636, 0.889), (-0.695, 0, s * 0.431), head)
        g.scale = (1.165, 0.912, 0.859)
        coin(g, (0, 0, 0), 0.422, 0.197, burnt, b=0.063)
        coin(g, (0, -0.082, 0), 0.402, 0.126, hide, b=0.047)
        coin(g, (0, -0.133, 0), 0.351, 0.111, gold, b=0.031)
        tor(g, (0, -0.196, 0), 0.325, 0.019, edge, front)
        tor(g, (0, -0.196, 0), 0.298, 0.011, burnt, front)
        sphere(g, (0, -0.152, 0), (0.304, 0.128, 0.304), lens, n=64)
        line(
            g,
            [(-0.171, -0.237, 0.112), (-0.112, -0.223, 0.191), (0.041, -0.232, 0.222)],
            0.01,
            "F7F1F7",
            rad=[0.112, 0.85, 0.14],
        )
        for j in range(42):
            a = tau * j / 42
            sphere(g, (0.336 * cos(a), -0.192, 0.336 * sin(a)), 0.0056, hide, n=8)
        # leather ear flaps and loose buckled strap
        flap = group("flap", (1.086 * s, -0.369, -0.059), (0.136, -0.058 * s, s * 0.88), head)
        box(flap, (0, 0.074, -0.034), (0.581, 0.13, 0.864), burnt, 0.073)
        box(flap, (0, -0.036, 0.008), (0.184, 0.098, 0.982), hide, 0.04)
        tab = group("tab", (0, -0.102, -0.341), (-0.148, 0.067, 0), flap)
        box(tab, (0, 0, 0), (0.176, 0.093, 0.331), hide, 0.033)
        belt(flap, (0, -0.095, -0.011), 0.215, 0.185)
        # Backstitch on both edges of the rounded leather tab.
        for side in (-1, 1):
            for j in range(9):
                z = -0.132 + j * 0.03
                line(tab, [(side * 0.058, -0.0466, z + dz) for dz in (0.0, 0.017)], 0.0024, thread, False)
        for j in range(3):
            eyelet = (0, -0.0461, 0.079 - j * 0.079)
            coin(tab, eyelet, 0.014, 0.009, burnt, b=0.003, n=24)
            tor(tab, eyelet, 0.0161, 0.0036, brim, front)
        for i in [-1, 1]:
            for j in range(9):
                box(flap, (i * 0.068, -0.085, 0.051 * j + 0.081), (0.006, 0.009, 0.032), thread, 0.002)
        b = group("buckle", (0.902 * s, -0.594, 0.566), (-0.34, 0.211 * s, s * 0.8), head)
        belt(b, (0, 0, 0), 0.152, 0.221)
    line(head, [(-0.203, -0.921, 0.756), (-0.006, -0.948, 0.815), (0.209, -0.919, 0.745)], 0.081, hide)
    nt = lens.node_tree
    geo = nt.nodes.new("ShaderNodeNewGeometry")
    split = nt.nodes.new("ShaderNodeSeparateXYZ")
    nt.links.new(geo.outputs["Normal"], split.inputs[0])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    colors = ramp.color_ramp.elements
    colors[0].color = rgb("BA8352")
    colors[1].color = rgb("273F75")
    for key, col in [(0.159, "3B4172"), (0.192, "F0DEBF"), (0.233, "92CAD9"), (0.46, "355891")]:
        colors.new(key).color = rgb(col)
    nt.links.new(split.outputs["Z"], ramp.inputs[0])
    cloud = nt.nodes.new("ShaderNodeTexNoise")
    cloud.inputs["Scale"].default_value = 7.4
    cloud.inputs["Detail"].default_value = 6.8
    nt.links.new(geo.outputs["Normal"], cloud.inputs[0])
    cr = nt.nodes.new("ShaderNodeValToRGB")
    cr.color_ramp.elements[0].position = 0.516
    cr.color_ramp.elements[1].position = 0.736
    cr.color_ramp.elements[1].color = rgb("DFDDDC")
    nt.links.new(cloud.outputs[0], cr.inputs[0])
    cm = nt.nodes.new("ShaderNodeMixRGB")
    nt.links.new(cr.outputs[0], cm.inputs[0])
    nt.links.new(ramp.outputs[0], cm.inputs[1])
    cm.inputs[2].default_value = rgb("AFA5AB")
    nt.links.new(cm.outputs[0], nt.nodes["Principled BSDF"].inputs["Base Color"])


def FoxHead():
    for side in (-1, 1):

        def ear(u, v):
            a = tau * u
            k = sinv(pi * v) ** 0.573 * (1.17 - 0.613 * v)
            x = side * (0.744 + 0.471 * v + 0.494 * k * cosv(a))
            z = 0.104 + 1.171 * v - 0.182 * k * cosv(a)
            norm = 1 - ((u - 0.75) / 0.189) ** 2 - ((v - 0.487) / 0.445) ** 2
            y = 0.128 + 0.29 * k * sinv(a) + 0.161 * softzone(norm * 1.36)
            tone = mix(color("FF7984"), color("FFF1D9"), softzone(norm * 3.79))
            return vector(x, y, z), tone

        coat(
            head,
            ear,
            42311,
            0.039,
            0.00156,
            104,
            73,
            flip=side < 0,
            brush=lambda pos: pos * np.array([0.37, 0, 0.41]) + np.array([side * 0.46, 0, 1.0]),
        )
        for j in range(2):

            def tuft(u, v):
                a = tau * u
                r = sinv(pi * v) ** 0.813 * (1.33 - v)
                x = side * (0.841 + 0.471 * v - j * 0.048)
                y = -0.026 + 0.226 * r * cosv(a)
                z = -0.254 - 0.174 * j + (0.218 - 0.086 * j) * v**2 + 0.197 * r * sinv(a)
                return vector(x, y, z), const("FF7283", u)

            coat(
                head,
                tuft,
                5362,
                0.068,
                0.00187,
                57,
                38,
                flip=side < 0,
                brush=lambda p: p * np.array([0.93, 0, 0]) + np.array([0, 0, 0.28]),
            )

    def curl(u, v):
        a = tau * u
        theta = 4.483 - v * 7.848
        rr = 0.421 * (1 - v) ** 1.066 + 0.025
        radius = 0.122 * sinv(pi * v) ** 0.284 * (1.427 - 0.814 * v)
        x = 0.107 + (rr + radius * cosv(a)) * cosv(theta)
        y = -0.025 - 0.169 * v + radius * sinv(a)
        z = 1.221 + (rr + radius * cosv(a)) * sinv(theta)
        return vector(x, y, z), const("FF7689", u)

    coat(
        head,
        curl,
        37930,
        0.033,
        0.00123,
        48,
        178,
        flip=True,
        brush=lambda p: np.stack((p[:, 2] - 1.22, p[:, 0] * 0, 0.12 - p[:, 0]), axis=1),
    )


if fox:
    FoxHead()
if pigs:
    for s in (-1, 1):
        pigEar(s)
    snout()
for s in (-1, 1):
    eyes(s)
mouth()
if mimi or fish:
    capAndGoggles()
if dad:
    for i in range(3):
        x = (i - 1) * 0.109
        line(
            head,
            [
                (x - 0.055, 0.012, 0.948),
                (x - 0.06, -0.06, 1.093),
                (x + 0.051, -0.066, 1.169 - i * 0.026),
                (x + 0.105, -0.02, 1.153 - i * 0.037),
            ],
            0.028,
            "AD503C",
            rad=[0.89, 1, 0.65, 0.054],
        )
if action:
    # Fine detail for the tiny profile in the battle view
    render("actor-" + who + "-" + action, 15 if "detail" in params else 8)
elif __name__ == "plush" and "only" in params:
    render(who + "-head" + ("-joy" if happy else ""), 32 if hd else 9)
