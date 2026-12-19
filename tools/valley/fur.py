from kit import *
import numpy as np
from numpy import sin as sinv, cos as cosv, exp, sqrt as root

rng = np.random.default_rng(888)


def color(h):
    return np.array(rgb(h), dtype=np.float32)


def mix(a, b, f):
    return a + (b - a) * np.clip(f, 0, 1)[:, None]


def const(h, u):
    return np.broadcast_to(color(h), (u.size, 4))


def vector(x, y, z):
    return np.stack((x, y, z), axis=1)


def norm(a):
    return a / np.maximum(0.0000001, np.linalg.norm(a, axis=1, keepdims=True))


def gauss(x, z, xx, zz, w, h):
    return exp(-(((x - xx) / w) ** 2) - ((z - zz) / h) ** 2)


def softzone(x):
    return np.clip(x, 0, 1) ** 2 * (3 - 2 * np.clip(x, 0, 1))


def fmt(a):
    return np.require(a, dtype=np.float32, requirements=["C"]).ravel()


def feel(name, fibres=False, shine=0):
    m = b.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nodes = nt.nodes
    links = nt.links
    bs = nodes["Principled BSDF"]
    a = nodes.new("ShaderNodeAttribute")
    a.attribute_name = "tone"
    links.new(a.outputs["Color"], bs.inputs["Base Color"])
    bs.inputs["Roughness"].default_value = 0.73
    bs.inputs["Specular IOR Level"].default_value = 0.17
    bs.inputs["Sheen Weight"].default_value = shine
    links.new(a.outputs["Color"], bs.inputs["Sheen Tint"])
    if fibres:
        bs.inputs["Emission Strength"].default_value = 0.051
        links.new(a.outputs["Color"], bs.inputs["Emission Color"])
        mix = nodes.new("ShaderNodeMixShader")
        mix.inputs[0].default_value = 0.332
        other = nodes.new("ShaderNodeBsdfTranslucent")
        links.new(a.outputs["Color"], other.inputs["Color"])
        links.new(bs.outputs[0], mix.inputs[1])
        links.new(other.outputs[0], mix.inputs[2])
        links.new(mix.outputs[0], nodes["Material Output"].inputs[0])
    else:
        tex = nodes.new("ShaderNodeTexNoise")
        tex.inputs["Scale"].default_value = 242
        tex.inputs["Detail"].default_value = 1.3
        relief = nodes.new("ShaderNodeBump")
        relief.inputs["Distance"].default_value = 0.012
        relief.inputs["Strength"].default_value = 0.19
        links.new(tex.outputs["Fac"], relief.inputs["Height"])
        links.new(relief.outputs["Normal"], bs.inputs["Normal"])
    return m


surface = feel("cotton", False, 0.237)
fibres = feel("fur", True, 0.34)


def coat(
    parent,
    fn,
    count,
    length=0.048,
    radius=0.0018,
    nu=150,
    nv=91,
    loop=True,
    flip=False,
    brush=None,
    name="fur",
    mask=None,
):
    nx = nu if loop else nu + 1
    vv, uu = np.mgrid[0 : nv + 1, 0:nx]
    u = uu.ravel() / nu
    v = vv.ravel() / nv
    pos, tone = fn(u, v)
    faces = []
    for j in range(nv):
        for i in range(nu):
            k = j * nx + i
            l = j * nx + (i + 1) % nx
            faces.append((k, k + nx, l + nx, l) if flip else (k, l, l + nx, k + nx))
    part = mesh(pos.tolist(), faces, surface, parent=parent)
    attr = part.data.attributes.new("tone", "FLOAT_COLOR", "POINT")
    attr.data.foreach_set("color", fmt(tone))
    if "bald" in params or not count:
        return
    if "hd" not in params and "furry" not in params:
        count = int(count * 0.373)
    count = int(count)
    u = rng.random(count)
    v = 0.5 + np.arcsin(rng.random(count) * 2 - 1) / pi if loop else rng.random(count)
    if mask is not None:
        keep = mask(*fn(u, v)[0].T)
        u = u[keep]
        v = v[keep]
        count = len(u)
    pos, tone = fn(u, v)
    du = norm(fn(u + 0.0001, v)[0] - pos)
    dv = norm(fn(u, v + 0.0001)[0] - pos)
    normal = norm(np.cross(du, dv)) * (-1 if flip else 1)
    basis = rng.normal(size=(count, 3))
    if brush is not None:
        comb = brush(pos)
        axis = norm(comb - (comb * normal).sum(axis=1, keepdims=True) * normal)
        tangent = norm(axis + basis * 0.27)
    else:
        tangent = norm(dv * 0.6 + du * 0.3 + basis * 0.43)
    spread = rng.uniform(0.51, 1.24, size=(count, 1))
    offset = (tangent * 0.75 + normal * rng.normal(0.54, 0.166, (count, 1))) * (spread * length)
    noise = norm(basis + rng.normal(size=(count, 3))) * length * 0.133
    pts = np.stack(
        (
            pos - normal * 0.0031,
            pos + offset * 0.33 + normal * 0.006 + noise,
            pos + offset * 0.67 + normal * 0.005 - noise * 0.546,
            pos + offset + noise * 0.6,
        ),
        axis=1,
    )
    d = b.data.hair_curves.new(name)
    d.add_curves([4] * count)
    d.position_data.foreach_set("vector", fmt(pts))
    rad = d.attributes.new("radius", "FLOAT", "POINT")
    rad.data.foreach_set("value", fmt(radius * np.array([0.763, 1, 0.712, 0.063])[None, :] * spread))
    tint = d.attributes.new("tone", "FLOAT_COLOR", "POINT")
    tone = np.array(tone, copy=True)
    tone[:, :3] *= rng.uniform(0.916, 1.114, (count, 1))
    tint.data.foreach_set("color", fmt(np.repeat(tone, 4, axis=0)))
    d.materials.append(fibres)
    link(d, name, parent=parent)


def peach(parent, pt, sz, h, n, rot=(0, 0, 0), length=0.041):
    g = group("peach", pt, rot, parent)

    def fn(u, v):
        a = tau * u
        return vector(
            sz[0] * cosv(a) * sinv(pi * v), sz[1] * sinv(a) * sinv(pi * v), -sz[2] * cosv(pi * v)
        ), const(h, u)

    coat(
        g, fn, n, length, nu=56, nv=39, brush=lambda pos: pos * np.array([1, 0, 0.5]) + np.array([0, 0, 0.32])
    )
    return g
