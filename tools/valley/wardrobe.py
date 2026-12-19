"""Tiny jackets and paws, separated for the canvas rig."""

from fur import *

who = params[0]
skin, shade, fold, piping = {
    "mimi": ("FFAD9F", "626334", "918349", "DCC58C"),
    "dad": ("FFAE9B", "66522E", "8A6E38", "FAD492"),
    "fox": ("F34C71", "7E592F", "93783C", "F2BF79"),
    "fish": ("FFCA40", "37695E", "4C9B83", "B6E4B7"),
}[who]
cloth = mat(shade, 0.679, bump=0.71, sheen=0.11)
light = mat(fold, 0.69, bump=0.64, sheen=0.18)
hem = mat(piping, 0.675, bump=0.4)
leather = mat("793E22", 0.55, bump=0.38)
copper = mat("C48036", 0.36, 0.68)
gold = mat("FFDA75", 0.31, 0.58)
roots = {}


def piece(name):
    root = group(name)
    roots[name] = root
    return root


# Soft trapezoidal shoulders and a turned-out collar in three-quarter view.
j = piece("vest")
j.rotation_euler.z = 0.22
sphere(j, (0, 0, -0.126), (1.03, 0.63, 0.50), cloth)
for s in (-1, 1):
    sphere(j, (s * 0.777, 0, -0.234), (0.34, 0.503, 0.335), cloth, (0, -0.22 * s, 0))
    strap = group("strap", (s * 0.58, -0.48, -0.194), (0, 0.235 * s, s * 0.43), j)
    box(strap, (0, 0, 0), (0.198, 0.115, 0.605), leather, 0.047)
    for z in (-0.028, 0.127):
        box(strap, (0, -0.085, z), (0.248, 0.061, 0.047), gold, 0.011)
    for x in (-0.108, 0.108):
        box(strap, (x, -0.088, 0.052), (0.045, 0.045, 0.18), copper, 0.011)

    def collar(u, v):
        x = s * (-0.102 + 0.695 * u + 0.129 * v)
        y = -0.676 + 0.291 * u * u - 0.126 * v
        z = -0.288 + 0.514 * u + 0.198 * v + 0.062 * sin(u * pi)
        return (x, y, z)

    part = grid(j, (0, 0, 0), light, collar, 36, 12, inv=s < 0, loop=False)
    part.modifiers.new("fold", "SOLIDIFY").thickness = 0.053
    bevel(part, 0.026)
    line(j, [collar(i / 24, 0) for i in range(25)], 0.019, hem)
coin(j, (0, -0.698, -0.37), 0.093, 0.087, copper)
coin(j, (0, -0.757, -0.37), 0.062, 0.021, gold, b=0.006)
sphere(j, (0, 0.027, 0.278), (0.52, 0.48, 0.435), skin)
if who == "fox":
    for x in (0.348, 0.652):
        coin(j, (x, -0.731, -0.356), 0.157, 0.237, leather)
        coin(j, (x, -0.873, -0.356), 0.155, 0.04, gold, b=0.013)
        sphere(j, (x, -0.902, -0.356), (0.117, 0.05, 0.117), mat("27597A", 0.21, 0.4, coat=0.9))
# The hand rotates together with a short bent sleeve in a cheer.
cuff = piece("cuff")
cuff.rotation_euler.y = 0.744
sphere(cuff, (-0.052, 0.077, -0.125), (0.498, 0.453, 0.689), cloth, (0, 0.213, 0))
tube(cuff, (0, 0, 0.246), 0.473, 0.337, light, b=0.093)
for z in (0.115, 0.357):
    tor(cuff, (0, 0, z), 0.447, 0.03, hem)
p = piece("paw")
if who == "fish":
    for j in range(4):
        peach(
            p,
            ((j - 1.5) * 0.197, 0, 0.051 - 0.037 * j),
            (0.248, 0.382, 0.579 - abs(j - 1.5) * 0.092),
            ["FFD66A", "FFBD37", "FFB625", "F9960D"][j],
            7304,
            (0.048, 0.126 + j * 0.143, -0.1),
            0.037,
        )
elif who == "fox":
    peach(p, (0, 0, 0), (0.51, 0.463, 0.526), skin, 18540, (0.0, 0.12, 0), 0.042)
    for k in range(3):
        peach(
            p,
            ((k - 1) * 0.286, -0.314, 0.178 + (0.128 if k == 1 else 0)),
            (0.208, 0.166, 0.228),
            skin,
            4145,
            (0, 0.22 * (k - 1), 0),
            0.027,
        )
else:
    peach(p, (0, 0, 0), (0.493, 0.448, 0.497), skin, 18734, (0, 0, 0.09), 0.038)
    for k in range(3):
        peach(
            p,
            ((k - 1) * 0.218, -0.333, 0.178 + (0.092 if k == 1 else 0)),
            (0.172, 0.156, 0.182),
            skin,
            3528,
            (0, 0.17 * (k - 1), 0),
            0.023,
        )
    peach(p, (-0.294, -0.392, -0.045), (0.195, 0.167, 0.219), "FFA59A", 6583, (0.16, 0.884, 0.12), 0.031)
if who in ["fox", "fish"]:
    tail = piece("tail")
    if who == "fish":

        def fin(u, v):
            a = tau * u
            k = sinv(pi * v) ** 0.288 * (0.16 + 1.298 * v)
            z = 0.576 * k * cosv(a)
            x = 0.96 - v * 1.849 + 0.257 * (1.0 - np.abs(cosv(a))) * v**4
            rib = 0.5 + 0.5 * cosv(19 * cosv(a) + v * 0.27)
            y = (0.107 + 0.082 * rib) * k * sinv(a)
            c = mix(color("FF9821"), color("FFF6A2"), softzone(0.73 * v + rib * 0.221))
            return vector(x, y, z), c

        coat(
            tail,
            fin,
            22552,
            0.035,
            0.00244,
            129,
            93,
            flip=False,
            brush=lambda p: np.array([-1.0, 0, 0.3]) + p * 0.82,
        )
    else:

        def plume(u, v):
            a = tau * u
            k = sinv(pi * v) ** 0.59 * (0.924 + v * 0.337)
            x = 0.76 - 1.442 * v + 0.223 * k * cosv(a)
            y = 0.429 * k * sinv(a)
            z = -0.345 + 0.983 * v**1.618 + 0.349 * k * cosv(a)
            c = mix(color("FF436A"), color("FFF0CC"), softzone((v - 0.574 - 0.043 * sinv(9 * a)) / 0.179))
            return vector(x, y, z), c

        coat(
            tail,
            plume,
            44867,
            0.086,
            0.0032,
            95,
            69,
            flip=True,
            brush=lambda p: p * np.array([0.4, 0, 0.87]) + np.array([-0.833, 0, 0.44]),
        )
cam = camera((0, -11, 1.4), (0, 0, 0), 2.5, 354, 354)
area((-3, -4, 4), 3.55, 312, "FFF4E5", (0, 0, 0))
area((3, -4, 1.2), 3.33, 179, "FFF1E4", (0, 0, 0))
area((2.5, 0.91, 2.418), 2.28, 782, "FFE993", (0, 0, 0))
area((-3.61, 1.245, 1.16), 2.5, 647, "E5F7FF", (0, 0, 0))
env("E9F4FF", 0.361)
for name, root in roots.items():
    for obj in roots.values():
        for item in obj.children_recursive:
            item.hide_render = obj != root
    cam.data.ortho_scale = {"vest": 2.5, "cuff": 1.984, "paw": 1.582, "tail": 2.216}[name]
    render("wardrobe-" + who + "-" + name, 16)
