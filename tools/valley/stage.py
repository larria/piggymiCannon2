from kit import *
import field

if "rotor" not in params:
    far = group("Far")
    field.mountains(far)
    for x, z, h in [
        (-11, 3.6, 1.24),
        (-7, 1.88, 0.895),
        (-5, 3.6, 0.348),
        (-1, 2.9, 0.61),
        (2.2, 2.38, 0.53),
        (8.1, 3.2, 1.12),
        (12.6, 4.8, 1.24),
    ]:
        field.cloud(far, x, 16, z, h, 1.51)
    render("valley", 20)
    for o in far.children_recursive:
        o.hide_render = True
    pasture = group("Pasture")
    field.country(pasture)
    field.mill(pasture, 9.36, 5.81, field.ridge(9.36, 5.81), 1.18)
    field.house(pasture, (-1.43, 5.06, field.ridge(-1.43, 5.06) - 0.087), 0.763)
    field.house(pasture, (8.12, 5.3, field.ridge(8.12, 5.3) - 0.065), 0.63)
    field.near(pasture)
    render("pasture", 22)
    for o in pasture.children_recursive:
        o.hide_render = True
    field.foreground(None)
    render("flowers", 16)
else:
    field.rotor()
