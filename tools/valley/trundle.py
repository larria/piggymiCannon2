from kit import *

hd = "hd" in params
N = 1664 if hd else 768
cam = camera((0, -13, 4.32), (0, 0, 2.3), 6.04, N, N)
area((-4, -5, 8), 4, 610, "FFE7BE")
area((3, 2, 5), 3, 680, "FFF1CA")
area((3, -5, 2), 4, 128, "C7E7FF")
area((-4, 1, 2), 3, 165, "FFA658")
env("E1EFFF", 0.71)
green = mat("799648", 0.36, 0.09, bump=0.05)
pale = mat("AEC057", 0.38, 0.10, bump=0.05)
dark = mat("4B643D", 0.43, 0.13, bump=0.05)
ink = mat("203038", 0.41, 0.05)
iron = mat("36424A", 0.29, 0.30)
tire = mat("282D33", 0.55)
saffron = mat("FFBC2E", 0.33, 0.25)
gold = mat("E9A446", 0.26, 0.62)
cream = mat("FFECC1", 0.45)
leather = mat("7E4526", 0.42, bump=0.2)
choc = mat("45261E", 0.32)
body = group("trolley", (0.18, 0, 0.0), (0, 0, -0.76))
# Treaded toy car with raised, dimpled wheels
for s in (1, -1):
    x = 1.135 * s
    y = -0.012
    box(body, (x, y, 0.62), (0.59, 3.18, 1.035), ink, 0.28)
    box(body, (x + 0.22 * s, y, 0.62), (0.22, 2.98, 0.84), iron, 0.105)
    for idx in range(4):
        dy = (idx - 1.5) * 0.70
        coin(body, (x + s * 0.31, dy, 0.61), 0.347, 0.23, tire, side, 0.035)
        coin(body, (x + s * 0.424, dy, 0.61), 0.289, 0.10, green, side, 0.032)
        coin(body, (x + s * 0.487, dy, 0.61), 0.211, 0.049, dark, side, 0.016)
        coin(body, (x + s * 0.525, dy, 0.61), 0.116, 0.06, gold if idx in (0, 3) else pale, side, 0.015, 8)
        for j in range(6):
            a = tau * j / 6
            coin(
                body,
                (x + s * 0.522, dy + cos(a) * 0.161, 0.61 + sin(a) * 0.161),
                0.024,
                0.022,
                ink,
                side,
                0.007,
                10,
            )
    for i in range(36):
        length = 2.23
        radius = 0.528
        turn = pi * radius
        f = i * (length + turn) / 18
        if f < length:
            cy = -length / 2 + f
            cz = 0.62 + radius
            rx = 0
        elif f < length + turn:
            rx = -(f - length) / radius
            cy = length / 2 - sin(rx) * radius
            cz = 0.62 + cos(rx) * radius
        elif f < 2 * length + turn:
            rx = pi
            cy = length / 2 - (f - length - turn)
            cz = 0.62 - radius
        else:
            rx = pi - (f - 2 * length - turn) / radius
            cy = -length / 2 - sin(rx) * radius
            cz = 0.62 + cos(rx) * radius
        box(body, (x, cy, cz), (0.75, 0.196, 0.147), tire, 0.042, (rx, 0, 0))
        box(
            body, (x, cy - 0.081 * sin(rx), cz + 0.081 * cos(rx)), (0.56, 0.106, 0.05), iron, 0.02, (rx, 0, 0)
        )
    box(body, (x, 0, 1.242), (1, 3.77, 0.24), dark, 0.115)
    box(body, (x, -0.071, 1.33), (1.03, 3.76, 0.16), green, 0.079)
    box(body, (x, -1.80, 1.35), (0.63, 0.30, 0.18), pale, 0.07)
    # Round headlamps and tiny bolts
    coin(body, (x, -1.73, 1.435), 0.205, 0.18, dark, front, 0.043)
    coin(body, (x, -1.853, 1.435), 0.175, 0.11, iron, front, 0.032)
    tor(body, (x, -1.907, 1.435), 0.15, 0.027, gold, front)
    sphere(body, (x, -1.91, 1.435), (0.136, 0.068, 0.136), mat("FFDF81", 0.26, glow=0.4))
    box(body, (x * 1.23, -0.06, 1.49), (0.32, 0.69, 0.32), dark, 0.072)
    for i in range(4):
        box(body, (s * 1.57, 0.14 - i * 0.135, 1.5), (0.031, 0.072, 0.15), ink, 0.014)
box(body, (0, 0, 0.917), (2.2, 3.09, 1.03), dark, 0.29)
box(body, (0, -0.081, 1.165), (2.55, 3.22, 0.94), green, 0.29)
box(body, (0, -1.65, 1.03), (1.55, 0.16, 0.69), dark, 0.08)
box(body, (0, -1.77, 1.024), (1.42, 0.15, 0.628), green, 0.075)
for s in (-1, 1):
    for j in (0, 1):
        coin(body, (s * 0.593, -1.845, 0.84 + j * 0.37), 0.045, 0.031, gold, front, 0.01, 6)
# little pig badge
sphere(body, (0, -1.852, 1.027), (0.395, 0.078, 0.241), saffron)
for s in (-1, 1):
    sphere(body, (s * 0.134, -1.92, 1.032), (0.059, 0.021, 0.09), choc)
tor(body, (0, -0.055, 1.55), 1.04, 0.125, ink)
box(body, (0, -0.034, 1.902), (2.53, 2.42, 0.92), green, 0.405)
box(body, (0, -0.01, 1.733), (2.55, 2.426, 0.15), dark, 0.071)
for s in (-1, 1):
    badge(body, (s * 1.279, -0.12, 2.005), 0.285, 0.045, cream, (0, 0, pi / 2 * s))
    for y in (-0.596, 0.33):
        for z in (1.92, 2.13):
            coin(body, (s * 1.265, y, z), 0.036, 0.041, dark, side, 0.01, 6)
    # luggage straps
    box(body, (s * 1.287, 0.686, 1.945), (0.375, 0.64, 0.632), leather, 0.101)
    box(body, (s * 1.391, 0.686, 2.058), (0.19, 0.65, 0.31), mat("AA5C2A", 0.49), 0.085)
    box(body, (s * 1.483, 0.686, 1.967), (0.061, 0.154, 0.4), choc, 0.026)
    box(body, (s * 1.52, 0.686, 1.92), (0.028, 0.173, 0.154), gold, 0.013)
    box(body, (s * 1.54, 0.686, 1.92), (0.014, 0.085, 0.065), leather, 0.006)
# striped, stubby toy trumpet
nozzle = group("horn", (0, -0.99, 1.95), (radians(12) + pi / 2, 0, 0), body)
nozzle.rotation_euler.x = pi / 2 - radians(12)
tube(nozzle, (0, 0, 0.17), 0.428, 0.46, dark, b=0.108)
tube(nozzle, (0, 0, 0.46), 0.358, 0.4, pale, b=0.06)
tube(nozzle, (0, 0, 1.08), 0.288, 1.11, green, b=0.05)
for i in range(2):
    tube(nozzle, (0, 0, 1.03 + i * 0.17), 0.294, 0.082, cream, b=0.01)
tube(nozzle, (0, 0, 1.636), 0.382, 0.47, dark, b=0.085)
tube(nozzle, (0, 0, 1.767), 0.398, 0.158, green, b=0.03)
tube(nozzle, (0, 0, 1.865), 0.33, 0.08, ink, b=0.038)
tube(nozzle, (0, 0, 1.909), 0.258, 0.025, mat("0C141C", 0.88), b=0.009)
tor(nozzle, (0, 0, 1.909), 0.287, 0.023, iron)
tor(body, (0, 0.056, 2.286), 0.8, 0.114, dark, rr=0.88)

render("trundle", 40 if hd else 10)
