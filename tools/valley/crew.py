from plush import *

# The whole crew shares one wardrobe, tailored to each silhouette.
jacket = group("jacket", (0, 0.09, -1.279), (0, -0.034 if dad else 0.066, 0.314 if dad else -0.059))
jacket.scale.x = 1.079 if dad else 1.008
coatcloth = mat("564D2B", 0.635, bump=0.674, sheen=0.22)
lapel = mat("5A512C", 0.712, bump=0.73, sheen=0.28)
roll = mat("746335", 0.635, bump=0.764, sheen=0.22)
thread2 = mat("BC995E", 0.65, sheen=0.07)
furcol = "FFD8CA" if pigs else "FF8296" if fox else "FFCE37"
# Neck, pleated jacket, rolled edges
peach(jacket, (0, -0.031, 0.452), (0.367, 0.314, 0.392), furcol, 13731)


def torso(u, v):
    a = tau * u
    r = 1.09 - 0.111 * v - 0.16 * v**7 - 0.045 * (1 - v) ** 7
    return (0.721 * r * cos(a), 0.502 * r * sin(a), -0.57 + 1.03 * v)


grid(jacket, (0, 0, 0), coatcloth, torso, 92, 37)
for s in (-1, 1):
    sphere(jacket, (s * 0.611, 0.035, 0.083), (0.32, 0.391, 0.391), olive, (0, -0.256 * s, 0))

    # stitched shoulder straps, brass slider
    def strap(u, v):
        t = u - 0.5
        return (
            s * (0.396 + 0.103 * v) + 0.242 * t,
            -0.495 + 0.061 * v * v + 0.11 * t * s + 0.361 * v**7 + 0.045 * (1 - v) ** 4,
            -0.55 + 1.025 * v,
        )

    leather = grid(jacket, (0, 0, 0), hide, strap, 9, 43, loop=False)
    leather.modifiers.new("leather", "SOLIDIFY").thickness = 0.049
    bevel(leather, 0.016)
    for i in (0.084, 0.924):
        for j in range(23):
            line(
                jacket,
                [(x, y - 0.02, z) for x, y, z in [strap(i, (j + d) / 23) for d in (0.143, 0.73)]],
                0.0043,
                thread2,
                False,
            )
    slider = group("slider", (s * 0.455, -0.508, 0.028), (0, 0.101 * s, s * 0.432), jacket)
    box(slider, (0, 0.025, 0), (0.246, 0.067, 0.184), hide, 0.025)
    belt(slider, (0, -0.051, 0), 0.246, 0.181)

    # Tuck the doubled end through the antique brass slider.
    box(slider, (0, -0.071, 0.031), (0.186, 0.027, 0.129), hide, 0.012, (-0.21, 0, 0))
    for i in (-1, 1):
        for j in range(3):
            line(
                slider,
                [(i * 0.071, -0.088, -0.013 + j * 0.031 + dz) for dz in (0, 0.016)],
                0.0038,
                thread2,
                False,
            )
    coin(slider, (0, -0.075, -0.164), 0.029, 0.026, gold, b=0.009)

    # A curving double collar
    def collar(u, v):
        x = s * (0.008 + 0.345 * u**1.21 + (0.227 + 0.032 * u + 0.114 * sin(u * pi)) * v)
        y = -0.657 + 0.395 * u**2 - 0.102 * v + 0.267 * u * v - 0.044 * sin(u * pi) - 0.049 * sin(v * pi)
        z = 0.049 + 0.455 * u**0.91 - 0.113 * v * (1 - u) ** 2 - 0.093 * u * v - 0.034 * sin(v * pi)
        if dad:
            z += 0.105 * u * v - 0.052 * (1 - u)
            y -= 0.112 * v * sin(u * pi)
        return x, y, z

    c = grid(jacket, (0, 0, 0), lapel, collar, 40, 8, inv=s < 0, loop=False)
    c.modifiers.new("hem", "SOLIDIFY").thickness = -0.034
    bevel(c, 0.015)
    line(jacket, [collar(i / 32, 1) for i in range(33)], 0.009, roll)
    # The fold above the seam casts a thin shadow along the lapel.
    line(
        jacket,
        [(x, y - 0.012, z) for x, y, z in [collar(i / 32, 0.091) for i in range(33)]],
        0.008,
        coatcloth,
    )
    line(jacket, [collar(0, i / 23) for i in range(24)], 0.011, roll)
    for j in range(7):
        line(
            jacket,
            [(x, y - 0.012, z) for x, y, z in [collar(0.042, (j + d) / 7) for d in (0.082, 0.71)]],
            0.0041,
            thread2,
            False,
        )
    line(jacket, [collar(i / 32, 0) for i in range(33)], 0.008, roll)
    for j in range(17):
        line(
            jacket,
            [(x, y - 0.012, z) for x, y, z in [collar((j + d) / 17, 0.853) for d in (0.143, 0.73)]],
            0.0036,
            thread2,
            False,
        )
box(jacket, (0, -0.534, -0.239), (0.155, 0.068, 0.638), lapel, 0.027, (0, -0.042, 0))
coin(jacket, (0, -0.579, -0.076), 0.057, 0.028, gold, b=0.009)
tor(jacket, (0, -0.596, -0.076), 0.042, 0.0045, edge, front)
coin(jacket, (0, -0.583, -0.321), 0.059, 0.028, gold, b=0.009)
tor(jacket, (0, -0.599, -0.321), 0.044, 0.0046, edge, front)
for i in (-1, 1):
    # The doubled front seam meets the bottom of the portrait.
    for j in range(9):
        x = i * 0.063
        line(
            jacket, [(x, -0.568, -0.136 - j * 0.041), (x, -0.568, -0.159 - j * 0.041)], 0.0036, thread2, False
        )
# right sleeve and body
sphere(jacket, (0.721, -0.278, 0.026), (0.286, 0.417, 0.259), coatcloth, (0.26, 0.033, 0.044))
tor(jacket, (0.681, -0.582, -0.032), 0.229, 0.042, roll, (pi / 2 + 0.26, 0, 0))
for s in (-1, 1):
    for j in range(2):
        # Curved pocket tops
        x = s * (0.185 + j * 0.028)
        line(
            jacket,
            [
                (x, -0.485, -0.068 - j * 0.038),
                (x + s * 0.114, -0.471, -0.048 - j * 0.039),
                (x + s * 0.211, -0.429, -0.016 - j * 0.038),
            ],
            0.011,
            roll,
        )
if fish:

    def fan(parent, origin, length, span, angle, rot):
        obj = group("fan", origin, (rot, angle, 0.044), parent)

        def fin(u, v):
            a = tau * u
            k = sinv(pi * v) ** 0.263 * (0.176 + v * 1.492)
            z = span * k * cosv(a)
            x = length * v - 0.025 * (1.0 - av(cosv(a))) * v**3
            rib = 0.5 + 0.5 * cosv(22 * cosv(a) + v * 0.343)
            y = (0.092 + 0.046 * rib) * k * sinv(a)
            c = mix(color("FFAA2B"), color("FFF4A6"), softzone(0.67 * v + rib * 0.288))
            return vector(x, y, z), c

        coat(
            obj,
            fin,
            12980,
            0.034,
            0.00148,
            200,
            79,
            flip=True,
            brush=lambda p: p * np.array([1, 0.0, 1]) + np.array([1, 0, 0]),
        )

    fan(jacket, (0.483, 0.543, -0.039), 1.167, 0.423, -0.421, 0.051)
    fan(jacket, (0.527, -0.739, 0.037), 0.377, 0.184, 0.389, 0.132)
elif fox:

    def tail(u, v):
        a = tau * u
        k = sinv(pi * v) ** 0.59 * (0.824 + v * 0.412)
        x = 0.289 + 1.214 * v + 0.352 * k * cosv(a)
        y = 0.393 + 0.383 * k * sinv(a)
        z = -0.017 + 1.115 * v**1.43 - 0.356 * k * cosv(a)
        c = mix(color("FF536C"), color("FFF3DA"), softzone((v - 0.562 - 0.035 * sinv(9 * a)) / 0.174))
        return vector(x, y, z), c

    coat(
        jacket,
        tail,
        88128,
        0.093,
        0.0021,
        100,
        91,
        brush=lambda pos: pos * np.array([0.44, 0, 1]) + np.array([0.892, 0, 0.605]),
    )
    # binoculars from her reference portrait
    spy = group("spy", (0.255, -0.799, 0.053), (0.423, 0.336, -0.447), jacket)
    spy.scale = (1.127, 1.104, 1.111)
    bar = mat("312126", 0.395, bump=0.478)
    box(spy, (0, 0.008, 0), (0.433, 0.184, 0.116), bar, 0.028)
    # Soft cord from each barrel disappears below the fold of the collar.
    for side in (-1, 1):
        line(
            jacket,
            [
                (side * 0.268, -0.053, 0.502),
                (side * 0.33, -0.562, 0.293),
                (side * 0.36, -0.744, 0.217),
                (0.27 + side * 0.208, -0.863 - side * 0.071, 0.081 - side * 0.077),
            ],
            0.0129,
            burnt,
        )
    coin(spy, (0, -0.113, 0.008), 0.05, 0.05, gold, b=0.013)
    for s in (-1, 1):
        for j in range(36):
            t = j * tau / 36
            line(
                spy,
                [(s * 0.166 + 0.144 * cos(t), y, 0.144 * sin(t)) for y in (-0.071, 0.008)],
                0.0048,
                burnt,
                False,
            )
        coin(spy, (s * 0.166, 0, 0), 0.143, 0.46, bar)
        tor(spy, (s * 0.166, 0.035, 0), 0.143, 0.009, gold, front)
        for band in (-0.111, -0.085, 0.065):
            tor(spy, (s * 0.166, band, 0), 0.143, 0.007, burnt, front)
        coin(spy, (s * 0.166, 0.256, 0), 0.089, 0.084, burnt)
        for i in (-1, 1):
            tor(spy, (s * 0.166, i * 0.186, 0), 0.144, 0.0134, gold, front)
        coin(spy, (s * 0.166, -0.234, 0), 0.129, 0.034, gold, b=0.012)
        coin(spy, (s * 0.166, -0.253, 0), 0.109, 0.012, bar, b=0.004)
        sphere(spy, (s * 0.166, -0.26, 0), (0.084, 0.021, 0.084), mat("16345B", 0.162, 0.45, coat=0.656))
        sphere(spy, (s * 0.166 - 0.024, -0.28, 0.038), (0.014, 0.003, 0.006), mat("9CC5D7", 0.25, glow=0.32))
    peach(jacket, (0.642, -0.737, 0.004), (0.179, 0.171, 0.225), furcol, 11464, (0, -0.49, 0.055))
else:
    peach(
        jacket,
        (0.674, -0.731, -0.026),
        (0.213, 0.182, 0.176),
        furcol,
        15333,
        (0.16, -0.27, 0.08),
        length=0.024,
    )
    for j in range(2):
        line(
            jacket,
            [
                (0.604 + 0.115 * j, -0.912, -0.091),
                (0.616 + 0.115 * j, -0.938, -0.023),
                (0.632 + 0.115 * j, -0.886, 0.073),
            ],
            0.007,
            "D37969",
            rad=[0.09, 1, 0.048],
        )

# separately articulated arm, anchored in the same socket
hand = group("hello", (-0.487, -0.198, -1.125))


def sleeve(pts):
    P = [Vector(t) for t in pts]

    def bez(v):
        return P[0] * (1 - v) ** 2 + 2 * P[1] * (1 - v) * v + P[2] * v * v

    def tubeat(u, v):
        a = tau * u
        axis = (bez(v + 0.002) - bez(v - 0.002)).normalized()
        U = axis.cross(Vector((1, 0, 0))).normalized()
        V = axis.cross(U)
        radius = (
            0.223
            + 0.056 * sin(v * pi) ** 0.68
            + 0.031 * v
            + 0.031 * cos(v * 19 + 0.46 * cos(a))
            - 0.014 * cos(v * 34 + a * 1.9) * sin(v * pi) ** 2
        )
        return bez(v) + (cos(a) * U + sin(a) * V) * radius

    cloth = grid(hand, (0, 0, 0), coatcloth, tubeat, 61, 47)
    for v in (0.375, 0.707, 0.916):
        line(hand, [tubeat(i / 54, v) for i in range(54)], 0.013, lapel, loop=True)
    pos = bez(1)
    axis = (bez(1) - bez(0.966)).normalized()
    axes = axis.to_track_quat("Z", "Y").to_euler()
    tube(hand, pos, 0.278, 0.187, lapel, axes, 0.045)
    tor(hand, pos + axis * 0.081, 0.252, 0.026, roll, axes)
    tor(hand, pos - axis * 0.052, 0.285, 0.011, roll, axes)
    return pos, axis


if mimi:
    wrist, d = sleeve([(0, 0.035, 0.021), (-0.577, -0.437, 0.166), (-0.548, -0.852, 0.771)])
    # curved mitten, with a tucked thumb
    paw = group("paw", wrist + d * 0.293, (0.252, 0.379, -0.132), hand)

    def fist(u, v):
        a = tau * u
        x = 0.29 * cosv(a) * sinv(pi * v)
        z = -0.322 * cosv(pi * v)
        y = 0.256 * sinv(a) * sinv(pi * v)
        groove = gauss(x, z, 0.047, 0.067, 0.036, 0.124)
        y += 0.059 * groove
        c = mix(color(furcol), color("ED8E7C"), groove)
        return vector(x, y, z), c

    coat(paw, fist, 24736, 0.016, 0.00104, 124, 76)
    peach(paw, (0.147, -0.139, 0.132), (0.123, 0.139, 0.132), "FFD4C6", 6625, (0, 0.39, 0.0), length=0.021)
elif fox or fish:
    wrist, d = sleeve([(0, 0.035, 0.021), (-0.735, -0.318, 0.218), (-0.717, -0.746, 0.969)])
    paw = group("paw", wrist + Vector((0.107, -0.128, 0.291)), (0.192, 0.521, 0.019), hand)
    if fox:

        def glove(u, v):
            a = (u - 0.75) * tau
            k = sinv(pi * v)
            z = -0.367 * cosv(pi * v)
            x = 0.203 * k * sinv(a)
            groove = gauss(x, z, 0.056, 0.282, 0.0163, 0.152) * np.maximum(0, cosv(a))
            y = -0.163 * k * cosv(a) + 0.018 * groove
            tone = mix(color(furcol), color("F3667B"), groove)
            return vector(x, y, z), tone

        paw.rotation_euler.y += 0.161
        coat(paw, glove, 21340, 0.021, 0.00114, 99, 71)
    else:

        def fin_hand(u, v):
            a = (u - 0.75) * tau
            k = sinv(pi * v) ** 0.882
            z = -0.373 * cosv(pi * v)
            x = 0.202 * k * sinv(a) + 0.045 * v
            crease = np.exp(-(((x - 0.024 - 0.126 * z) / 0.023) ** 2)) * v**2
            y = -(0.153 - 0.053 * crease) * k * cosv(a)
            tone = mix(
                color("FFC934"), color("FFF6B9"), softzone(0.395 * v + crease * 0.61 + 0.24 * av(x / 0.21))
            )
            return vector(x, y, z), tone

        coat(
            paw,
            fin_hand,
            25620,
            0.018,
            0.00115,
            68,
            61,
            brush=lambda p: p * np.array([0.5, 0, 0]) + np.array([0, 0, 1]),
        )
else:
    wrist, d = sleeve([(0, 0.006, 0), (-0.681, -0.273, -0.062), (-0.581, -0.691, 0.266)])
    paw = group("paw", wrist + Vector((-0.032, -0.137, 0.196)), (0.16, -0.209, -0.074), hand)
    peach(paw, (0, 0, 0), (0.228, 0.229, 0.236), furcol, 14712)
    for j in range(3):
        peach(
            paw,
            (0.092, -0.089, 0.126 - 0.127 * j),
            (0.168, 0.122, 0.097),
            furcol,
            4221,
            (0.01, 0.01, 0.031),
            0.017,
        )
    peach(paw, (-0.145, -0.071, 0.267), (0.12, 0.135, 0.276), furcol, 8231, (0.027, -0.114, 0.011), 0.022)
# The light rakes over the stitched cuff, or the white tip of the tail.
area((-2.68, -1.75, 1.467), 1.76, 68, "FFF1DD", (-1, -0.76, -0.56))


def portrait_camera(angle=0.0):
    # The first three values describe the optical centre along the camera's right
    # vector. Measure the silhouette across the arc, including the swept tail and
    # raised hand. Keep the same lens throughout the turn so nothing pumps in size.
    centre, pan, curve, span, height = {
        "mimi": (0.055, 0.334, -0.33, 3.49, 0.067),
        "dad": (0.021, 0.246, -0.164, 3.62, 0.014),
        "fox": (0.122, 0.145, -0.171, 3.81, 0.158),
        "fish": (0.119, 0.139, -0.15, 3.832, 0.13),
    }[who]
    cam.data.ortho_scale = span

    sweep = sin(angle)
    mid = centre + pan * sweep + curve * sweep**2
    focus = Vector((mid * cos(angle), -mid * sweep, height))
    cam.location = focus + Vector((-14 * sin(angle), -14 * cos(angle), 0.095))
    look(cam, focus)


if "turn" in params:
    pass
elif "split" in params:
    for name, root in [("face", head), ("suit", jacket), ("hello", hand)]:
        if (happy or "face" in params) and name != "face":
            continue
        if "suit" in params and name != "suit":
            continue
        if "hand" in params and name != "hello":
            continue
        for off in [jacket, hand, head]:
            for item in off.children_recursive:
                item.hide_render = off != root
        render(who + "-" + name + ("-joy" if happy else ""), 36 if hd else 8)
    # For the still portrait use ray-traced contact shadows, even on the raised
    # paw and lashes. The home scene keeps its independently animated layers.
    if hd and not happy and not {"face", "suit", "hand"}.intersection(params):
        for root in [jacket, hand, head]:
            for item in root.children_recursive:
                item.hide_render = False
        portrait_camera()
        render(who + "-gallery", 46)
else:
    render(who + "-hello-all", 35 if hd else 11)
