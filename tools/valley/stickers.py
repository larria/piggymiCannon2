from goodies import *


def headset(p):
    g = group("headphones", (0, 0, 0.13), (0.031, -0.234, 0.507), p)
    arc = [
        (0.922 * cos(0.043 + j * (pi - 0.086) / 18), 0, 0.07 + 1.013 * sin(0.043 + j * (pi - 0.086) / 18))
        for j in range(19)
    ]
    line(g, arc, 0.168, ink)
    line(g, arc[2:17], 0.187, blue)
    for s in (-1, 1):
        box(g, (s * 0.92, 0, -0.164), (0.272, 0.278, 0.661), steel, 0.115)
        pad = group("pad", (s * 0.806, 0, -0.59), (0, -0.251 * s, 0), g)
        coin(pad, (-s * 0.162, 0, 0), 0.531, 0.33, dark, side, 0.139)
        coin(pad, (s * 0.096, 0, 0), 0.491, 0.336, blue, side, 0.129)
        coin(pad, (s * 0.251, 0, 0), 0.357, 0.084, sky, side, 0.039)
        badge(pad, (s * 0.312, 0, 0), 0.254, 0.074, honey, (0, 0, pi / 2))
    n = group("note", (-0.127, -0.301, 0.023), (0, -0.229, -0.112), p)
    for s in (-1, 1):
        sphere(n, (s * 0.229, -0.061, -0.447), (0.214, 0.112, 0.151), gold, (0, -0.284, 0))
        box(n, (s * 0.229 + 0.142, -0.063, -0.125), (0.085, 0.128, 0.736), gold, 0.042)
    box(n, (0.144, -0.064, 0.138), (0.534, 0.142, 0.2), gold, 0.04)


def manual(p):
    g = group("book", (0, 0, 0.01), (-0.054, -0.133, -0.336), p)
    box(g, (0, 0, 0), (1.873, 0.685, 2.069), ink, 0.132)
    box(g, (0.041, -0.049, 0.0), (1.795, 0.527, 2.009), white, 0.093)
    for i in range(4):
        box(g, (0.061, 0.142 - i * 0.101, 0), (1.747, 0.018, 2.023), "D7AC83", 0.01)
    box(g, (-0.857, 0, 0), (0.367, 0.736, 2.086), blue, 0.169)
    box(g, (0, -0.309, 0), (1.88, 0.191, 2.091), blue, 0.088)
    for j in [-1, 1]:
        box(g, (-0.813, -0.317, j * 0.754), (0.225, 0.189, 0.142), gold, 0.079)
        box(g, (0.056, -0.409, j * 0.81), (1.368, 0.033, 0.042), sky, 0.015)
    box(g, (0.514, -0.145, -1.056), (0.214, 0.092, 0.433), red, 0.035)
    coin(g, (0.093, -0.422, 0.012), 0.601, 0.108, gold, b=0.042)
    coin(g, (0.093, -0.492, 0.012), 0.528, 0.055, white, b=0.022)
    badge(g, (0.093, -0.537, 0.012), 0.47, 0.064, sky, (0, 0.37, 0), 4, 0.316)
    badge(g, (0.093, -0.578, 0.012), 0.367, 0.063, red, (0, 0.37, 0), 4, 0.27)
    coin(g, (0.093, -0.62, 0.012), 0.106, 0.051, gold)


def breaktime(p):
    g = group("button", (0, 0, 0), (-0.051, -0.16, 0.318), p)
    coin(g, (0, 0, 0), 1.124, 0.52, ink, b=0.197)
    coin(g, (0, -0.223, 0), 1.051, 0.335, blue, b=0.13)
    tor(g, (0, -0.377, 0), 0.926, 0.062, sky, front)
    for s in [-1, 1]:
        box(g, (s * 0.312, -0.471, 0.011), (0.364, 0.196, 1.054), white, 0.097)
    star = badge(g, (0.948, -0.45, 0.749), 0.307, 0.122, gold, (0, 0.161, 0))


def trophy3(p):
    trophy(p)
    for i in (-1, 1):
        badge(
            p,
            (i * 0.923, -0.516, 0.807 if i == 1 else -0.336),
            0.265 if i == 1 else 0.187,
            0.091,
            honey,
            (0, 0.272 * i, 0),
            4,
            0.41,
        )


def film3(p):
    film(p)
    for i in (-1, 1):
        badge(p, (i * 0.967, -0.312, 0.838 if i < 0 else -0.837), 0.236, 0.074, gold, (0, 0.218, 0), 4, 0.32)


def pennant(p):
    g = group("flag", (-0.776, 0, -0.079), (0, 0.147, 0.166), p)
    tube(g, (0, 0, 0), 0.095, 2.138, "9E5027", b=0.041)
    sphere(g, (0, 0, 1.091), 0.169, gold)

    def flag(u, v):
        x = u * 1.926 - 0.252 * (1 - abs(2 * v - 1)) * max(0, (u - 0.7) / 0.3)
        return x, 0.219 * sin(u * 6.4), 0.83 + 0.203 * sin(6.4 * u) - v * 1.163

    f = grid(g, (0, 0, 0), red, flag, 48, 10, loop=False)
    f.modifiers.new("paper", "SOLIDIFY").thickness = 0.067
    bevel(f, 0.028)
    for k in [0.056, 0.94]:
        line(g, [flag(i / 38, k) for i in range(39)], 0.031, honey)
    badge(g, (0.706, -0.014, 0.456), 0.363, 0.086, white, (0, -0.117, -0.489))


def sunny(p):
    badge(p, (0, 0, 0), 1.206, 0.477, gold, (0.049, 0.162, 0.32), 5, 0.641)
    badge(p, (0, -0.084, 0.026), 0.876, 0.436, honey, (0.049, 0.162, 0.32), 5, 0.641)
    for s in (-1, 1):
        sphere(p, (0.99 * s, -0.25, 0.594 if s == -1 else -0.761), 0.104, gold)


sky = mat("75DEFF", 0.39, 0.181)
for make in (headset, manual, breaktime, trophy3, film3, pennant, sunny):
    root = group(make.__name__)
    make(root)
    render(make.__name__, 24)
    for child in root.children_recursive:
        child.hide_render = True
