import bpy as b, math, sys, os, random as rand
from math import cos, sin, radians, sqrt, pi, tau
from mathutils import Vector, Euler, Matrix
from pathlib import Path

base = Path(__file__).resolve().parent
dest = base / "film"
dest.mkdir(exist_ok=True)
params = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
rand.seed(865)
b.ops.wm.read_factory_settings(use_empty=True)
scene = b.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 16
scene.cycles.max_bounces = 5
scene.cycles.diffuse_bounces = 2
scene.cycles.glossy_bounces = 3
scene.cycles.use_denoising = True
scene.cycles.use_adaptive_sampling = True
scene.cycles.adaptive_threshold = 0.024
scene.render.resolution_percentage = 100
scene.render.image_settings.file_format = "PNG"
scene.render.film_transparent = True
scene.render.image_settings.color_mode = "RGBA"
scene.render.image_settings.color_depth = "8"
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = 0.0
if "gpu" in params:
    prefs = b.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "METAL"
    prefs.get_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "METAL"
    scene.cycles.device = "GPU"


def rgb(h):
    if not isinstance(h, str):
        return h

    def v(a):
        v = int(a, 16) / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return tuple(v(h[i : i + 2]) for i in [0, 2, 4]) + (1,)


def env(color="E8F6FF", power=1.0):
    if scene.world == None:
        scene.world = b.data.worlds.new("Sun")
    scene.world.use_nodes = True
    w = scene.world.node_tree.nodes["Background"]
    w.inputs[0].default_value = rgb(color)
    w.inputs[1].default_value = power


env()


def link(d, name, pt=(0, 0, 0), ang=(0, 0, 0), parent=None):
    o = b.data.objects.new(name, d)
    scene.collection.objects.link(o)
    o.parent = parent
    o.location = pt
    o.rotation_euler = ang
    return o


def group(name="", pt=(0, 0, 0), ang=(0, 0, 0), parent=None):
    return link(None, name, pt, ang, parent)


def look(o, target):
    o.rotation_euler = (Vector(target) - o.location).to_track_quat("-Z", "Y").to_euler()


def area(pt, size, power, color="FFFFFF", target=(0, 0, 1.4)):
    l = b.data.lights.new(name="light", type="AREA")
    l.energy = power
    l.shape = "DISK"
    l.size = size
    l.color = rgb(color)[:3]
    lamp = link(l, "area", pt)
    look(lamp, target)
    return lamp


def sun(pt, power, color="FFFFFF", size=0.15):
    l = b.data.lights.new(name="sun", type="SUN")
    l.energy = power
    l.angle = size
    l.color = rgb(color)[:3]
    lamp = link(l, "sun", pt)
    look(lamp, (0, 0, 0))
    return lamp


def camera(pt, target, w, W, H, ortho=True):
    cam = link(b.data.cameras.new("Camera"), "camera", pt)
    look(cam, target)
    if ortho:
        cam.data.type = "ORTHO"
        cam.data.ortho_scale = w
    else:
        cam.data.type = "PERSP"
        cam.data.lens = w
    cam.data.clip_start = 0.01
    cam.data.clip_end = 500
    scene.camera = cam
    scene.render.resolution_x = W
    scene.render.resolution_y = H
    return cam


def render(name, spp=None):
    scene.render.filepath = str(dest / (name + ".png"))
    if spp:
        scene.cycles.samples = spp
    b.ops.render.render(write_still=True)


materials = {}


def mat(h, r=0.45, m=0, glow=0, bump=0, sheen=0, coat=0):
    if type(h) != str:
        return h
    k = (h, r, m, glow, bump, sheen, coat)
    if k in materials:
        return materials[k]
    item = b.data.materials.new(h)
    item.use_nodes = True
    nt = item.node_tree
    N = nt.nodes
    L = nt.links
    bs = N["Principled BSDF"]
    ins = bs.inputs
    ins["Base Color"].default_value = rgb(h)
    ins["Roughness"].default_value = r
    ins["Metallic"].default_value = m
    if glow:
        ins["Emission Color"].default_value = rgb(h)
        ins["Emission Strength"].default_value = glow
    if sheen:
        ins["Sheen Weight"].default_value = sheen
        ins["Sheen Tint"].default_value = rgb(h)
    if coat:
        ins["Coat Weight"].default_value = coat
        ins["Coat Roughness"].default_value = 0.16
    if bump:
        noise = N.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 145
        noise.inputs["Detail"].default_value = 1.4
        bnode = N.new("ShaderNodeBump")
        bnode.inputs["Distance"].default_value = 0.012
        bnode.inputs["Strength"].default_value = bump
        L.new(noise.outputs["Fac"], bnode.inputs["Height"])
        L.new(bnode.outputs[0], ins["Normal"])
        if sheen or h in ("603720", "422318"):
            # Fine variations in the dye of the leather and the two woven cottons.
            noise.inputs["Scale"].default_value = 69 if sheen else 115
            noise.inputs["Detail"].default_value = 3
            bnode.inputs["Distance"].default_value = 0.021
            mix = N.new("ShaderNodeValToRGB")
            dye = mix.color_ramp.elements
            dye[0].position = 0.266
            dye[1].position = 0.746
            dye[0].color = tuple(v * 0.55 for v in rgb(h)[:3]) + (1,)
            dye[1].color = tuple(v * 1.625 for v in rgb(h)[:3]) + (1,)
            L.new(noise.outputs["Fac"], mix.inputs[0])
            L.new(mix.outputs[0], ins["Base Color"])
    materials[k] = item
    return item


def mesh(verts, faces, material, pt=(0, 0, 0), ang=(0, 0, 0), parent=None, smooth=True):
    d = b.data.meshes.new("toy")
    d.from_pydata(verts, [], faces)
    d.update()
    if smooth:
        d.polygons.foreach_set("use_smooth", [True] * len(d.polygons))
    d.materials.append(mat(material))
    return link(d, "toy", pt, ang, parent)


def bevel(o, r):
    if r:
        mod = o.modifiers.new("round", "BEVEL")
        mod.width = r
        mod.segments = 9
        mod.harden_normals = True
        for face in o.data.polygons:
            face.use_smooth = True
        norm = o.modifiers.new("norm", "WEIGHTED_NORMAL")
        norm.keep_sharp = True
    return o


def box(p, pt, sz, h, r=0, a=(0, 0, 0)):
    x, y, z = [s * 0.5 for s in sz]
    v = [(u * x, d * y, t * z) for t in (-1, 1) for d in (-1, 1) for u in (-1, 1)]
    f = [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (0, 4, 6, 2), (1, 3, 7, 5)]
    return bevel(mesh(v, f, h, pt, a, p, False), r)


def grid(par, pt, h, fn, nu, nv, a=(0, 0, 0), loop=True, inv=False, smooth=True):
    v = [fn(u / nu, j / nv) for j in range(nv + 1) for u in range(nu if loop else nu + 1)]
    count = nu if loop else nu + 1
    f = []
    for j in range(nv):
        for i in range(nu):
            k = j * count + i
            l = j * count + (i + 1) % count
            face = (k, l, l + count, k + count)
            f.append(face[::-1] if inv else face)
    return mesh(v, f, h, pt, a, par, smooth)


models = {}


def sphere(p, pt, sz, h, a=(0, 0, 0), n=40):
    if type(sz) in (float, int):
        sz = (sz, sz, sz)
    m = mat(h)
    k = (m, n)
    if k in models:
        o = link(models[k], "round", pt, a, p)
    else:

        def fn(u, v):
            return (sin(v * pi) * cos(tau * u), sin(v * pi) * sin(tau * u), -cos(v * pi))

        o = grid(p, pt, m, fn, n, n // 2, a)
        models[k] = o.data
    o.scale = sz
    return o


def lathe(p, pt, profile, h, a=(0, 0, 0), n=48, rr=1):
    def fn(u, v):
        r, z = profile[round(v * (len(profile) - 1))]
        return r * cos(u * tau), rr * r * sin(u * tau), z

    return grid(p, pt, h, fn, n, len(profile) - 1, a)


def tube(p, pt, r, d, h, a=(0, 0, 0), b=0.015, n=48):
    return bevel(lathe(p, pt, [(0, -d / 2), (r, -d / 2), (r, d / 2), (0, d / 2)], h, a, n), b)


def tor(p, pt, r, t, h, a=(0, 0, 0), rr=1, n=48):
    return lathe(p, pt, [(r + t * cos(i * tau / 16), t * sin(i * tau / 16)) for i in range(17)], h, a, n, rr)


def line(p, pts, r, h, smooth=True, loop=False, rad=None):
    d = b.data.curves.new("rope", "CURVE")
    d.dimensions = "3D"
    d.bevel_depth = r
    d.bevel_resolution = 3
    d.resolution_u = 12
    d.use_fill_caps = True
    s = d.splines.new("BEZIER" if smooth else "POLY")
    s.use_cyclic_u = loop
    points = s.bezier_points if smooth else s.points
    points.add(len(pts) - 1)
    for i, (o, pt) in enumerate(zip(points, pts)):
        if smooth:
            o.co = pt
            o.handle_left_type = o.handle_right_type = "AUTO"
        else:
            o.co = (*pt, 1)
        if rad:
            o.radius = rad[i]
    d.materials.append(mat(h))
    return link(d, "thread", parent=p)


front = (pi / 2, 0, 0)
side = (0, pi / 2, 0)


def coin(p, pt, r, d, h, a=front, b=0.02, n=48):
    return tube(p, pt, r, d, h, a, b, n)


def badge(p, pt, size, thick, h, a=(0, 0, 0), points=5, ratio=0.53):
    V = [
        (
            size * sin(i * pi / points) * (ratio if i % 2 else 1),
            y,
            size * cos(i * pi / points) * (ratio if i % 2 else 1),
        )
        for y in (-thick / 2, thick / 2)
        for i in range(points * 2)
    ]
    k = points * 2
    F = [tuple(reversed(range(k))), tuple(range(k, k * 2))]
    for i in range(k):
        j = (i + 1) % k
        F.append((i, j, j + k, i + k))
    return bevel(mesh(V, F, h, pt, a, p, False), thick * 0.31)
