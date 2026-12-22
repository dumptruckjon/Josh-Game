#!/usr/bin/env python3
"""🧩 Puzzle World's pictures (PLAN_PUZZLE.md): ten original toy scenes, modelled
here in code and rendered with Blender's path tracer, then shipped as plain
JPEGs (assets/puzzles/<id>.jpg), so his phone only ever draws a photo.

    pip install bpy pillow        (needs the Python version bpy asks for)
    python3 tools/jig-art.py truck --out assets/puzzles          # the real thing
    python3 tools/jig-art.py all --draft --out /tmp/x            # small and quick

Every model is ours, built from spheres, boxes, cylinders and tubes. Nothing is
taken from a show, a film or a model library.
"""
import math, random, sys, os
import bpy
from mathutils import Vector

W, H = 1080, 1440
CUR = None          # the group new things join
MATS = {}
R = random.Random(7)


def lin(c):
    c = c.lstrip("#")
    v = [int(c[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in v)


def mat(c, rough=.42, coat=.25, emit=0, metal=0, alpha=1, sss=.0):
    k = (c, rough, coat, emit, metal, alpha, sss)
    if k in MATS:
        return MATS[k]
    m = bpy.data.materials.new("m%d" % len(MATS))
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    col = (*lin(c), 1)
    b.inputs["Base Color"].default_value = col
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    b.inputs["Coat Weight"].default_value = coat
    b.inputs["Coat Roughness"].default_value = .2
    if sss:
        b.inputs["Subsurface Weight"].default_value = sss
        b.inputs["Subsurface Scale"].default_value = .3
    if emit:
        b.inputs["Emission Color"].default_value = col
        b.inputs["Emission Strength"].default_value = emit
    if alpha < 1:
        b.inputs["Alpha"].default_value = alpha
    MATS[k] = m
    return m


def _m(c):
    return c if not isinstance(c, str) else mat(c)


MESH = {}           # meshes shared by every object of one shape (bpy.ops is slow in a big scene)


def _obj(me, p):
    o = bpy.data.objects.new("o", me)
    bpy.context.collection.objects.link(o)
    o.location = p
    return o


def _shape(key, make):
    if key not in MESH:
        vs, fs = make()
        me = bpy.data.meshes.new("m")
        me.from_pydata(vs, [], fs)
        me.materials.append(None)
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.update()
        MESH[key] = me
    return MESH[key]


def _fin(o, c, rot=(0, 0, 0), smooth=True):
    if len(o.data.materials) == 0:
        o.data.materials.append(None)
    o.material_slots[0].link = "OBJECT"
    o.material_slots[0].material = _m(c)
    if not smooth:
        o.data.polygons.foreach_set("use_smooth", [False] * len(o.data.polygons))
    o.rotation_euler = [math.radians(a) for a in rot]
    if CUR:
        o.parent = CUR
    return o


class at:
    """with at(x, y, z, rz=30, s=1.2): everything inside is placed in that group."""
    def __init__(self, x=0, y=0, z=0, rz=0, s=1, rx=0, ry=0):
        self.a = (x, y, z, rz, s, rx, ry)

    def __enter__(self):
        global CUR
        self.old = CUR
        x, y, z, rz, s, rx, ry = self.a
        e = bpy.data.objects.new("g", None)
        bpy.context.collection.objects.link(e)
        e.location = (x, y, z)
        e.rotation_euler = [math.radians(v) for v in (rx, ry, rz)]
        e.scale = (s, s, s) if not isinstance(s, tuple) else s
        e.parent = self.old
        CUR = e
        return e

    def __exit__(self, *a):
        global CUR
        CUR = self.old


def _sphere(seg):
    n = seg // 2
    vs = [(math.sin(math.pi * i / n) * math.cos(2 * math.pi * k / seg), math.sin(math.pi * i / n) * math.sin(2 * math.pi * k / seg), math.cos(math.pi * i / n)) for i in range(1, n) for k in range(seg)] + [(0, 0, 1), (0, 0, -1)]
    fs = [(i * seg + k, (i + 1) * seg + k, (i + 1) * seg + (k + 1) % seg, i * seg + (k + 1) % seg) for i in range(n - 2) for k in range(seg)]
    fs += [(len(vs) - 2, k, (k + 1) % seg) for k in range(seg)] + [(len(vs) - 1, (n - 2) * seg + (k + 1) % seg, (n - 2) * seg + k) for k in range(seg)]
    return vs, fs


def sph(p, r, c, rot=(0, 0, 0), seg=40):
    o = _obj(_shape(("s", seg), lambda: _sphere(seg)), p)
    o.scale = (r, r, r) if not isinstance(r, tuple) else r
    return _fin(o, c, rot)


def bev(o, w, n=4):
    if w:
        m = o.modifiers.new("b", "BEVEL")
        m.width = w
        m.segments = n
        m.limit_method = "ANGLE"
        m.harden_normals = True
    return o


def _box(a, b, c):
    vs = [(x * a / 2, y * b / 2, z * c / 2) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
    return vs, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)]


def box(p, s, c, b=.08, rot=(0, 0, 0)):
    """s is the FULL size."""
    return bev(_fin(_obj(_shape(("b", s), lambda: _box(*s)), p), c, rot), min(b, min(s) * .49))


def _cyl(r, r2, h, v):
    vs = [(q * math.cos(2 * math.pi * k / v + (math.pi / 4 if v == 4 else 0)), q * math.sin(2 * math.pi * k / v + (math.pi / 4 if v == 4 else 0)), z) for q, z in ((r, -h / 2), (r2, h / 2)) for k in range(v)]
    return vs, [(k, (k + 1) % v, v + (k + 1) % v, v + k) for k in range(v)] + [tuple(range(v))[::-1], tuple(range(v, 2 * v))]


def cyl(p, r, h, c, rot=(0, 0, 0), r2=None, b=.04, v=48):
    q = r if r2 is None else max(r2, .001)
    o = _fin(_obj(_shape(("c", r, q, h, v), lambda: _cyl(r, q, h, v)), p), c, rot)
    b = min(b, h * .45, r * .45, q * .45)
    return bev(o, b if b > .004 else .004)


def _tor(R_, r):
    A, B = 56, 18
    vs = [((R_ + r * math.cos(2 * math.pi * j / B)) * math.cos(2 * math.pi * i / A), (R_ + r * math.cos(2 * math.pi * j / B)) * math.sin(2 * math.pi * i / A), r * math.sin(2 * math.pi * j / B)) for i in range(A) for j in range(B)]
    return vs, [(i * B + j, (i + 1) % A * B + j, (i + 1) % A * B + (j + 1) % B, i * B + (j + 1) % B) for i in range(A) for j in range(B)]


def tor(p, R_, r, c, rot=(0, 0, 0)):
    return _fin(_obj(_shape(("t", R_, r), lambda: _tor(R_, r)), p), c, rot)


def lathe(prof, colour, p=(0, 0, 0), n=72, fine=6):
    """Spin a smoothed outline of (radius, z) round the z axis; colour(z) -> a colour."""
    pts = []
    q = [prof[0]] + list(prof) + [prof[-1]]
    for i in range(1, len(q) - 2):
        for k in range(fine):
            t = k / fine
            pts.append(tuple(.5 * (2 * q[i][j] + (q[i + 1][j] - q[i - 1][j]) * t + (2 * q[i - 1][j] - 5 * q[i][j] + 4 * q[i + 1][j] - q[i + 2][j]) * t * t
                                   + (3 * q[i][j] - q[i - 1][j] - 3 * q[i + 1][j] + q[i + 2][j]) * t ** 3) for j in (0, 1)))
    pts.append(prof[-1])
    vs = [(max(a, .0005) * math.cos(2 * math.pi * k / n), max(a, .0005) * math.sin(2 * math.pi * k / n), z) for a, z in pts for k in range(n)]
    fs = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(pts) - 1) for k in range(n)]
    me = bpy.data.meshes.new("l")
    me.from_pydata(vs, [], fs)
    cols = []
    for i, f in enumerate(me.polygons):
        c = colour(pts[i // n][1])
        if c not in cols:
            cols.append(c)
            me.materials.append(_m(c))
        f.material_index = cols.index(c)
        f.use_smooth = True
    o = bpy.data.objects.new("l", me)
    bpy.context.collection.objects.link(o)
    o.location = p
    if CUR:
        o.parent = CUR
    return o


def tube(pts, r, c, closed=False, taper=None):
    cu = bpy.data.curves.new("t", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = r
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    s = cu.splines.new("NURBS")
    s.points.add(len(pts) - 1)
    for i, q in enumerate(pts):
        s.points[i].co = (*q, 1)
        s.points[i].radius = taper[i] if taper else 1
    s.use_endpoint_u = not closed
    s.use_cyclic_u = closed
    s.order_u = min(4, len(pts))
    s.resolution_u = 10
    o = bpy.data.objects.new("t", cu)
    bpy.context.collection.objects.link(o)
    cu.materials.append(_m(c))
    if CUR:
        o.parent = CUR
    if not closed:          # round ends: a flat cap reads as a cut pipe
        for q, t in ((pts[0], taper[0] if taper else 1), (pts[-1], taper[-1] if taper else 1)):
            if r * t >= .07:
                sph(q, r * t, c, seg=20)
    return o


def poly(p, pts, d, c, rot=(90, 0, 0), b=.05):
    """A flat outline (x, z) given thickness d."""
    n = len(pts)
    vs = [(x, y, -d / 2) for x, y in pts] + [(x, y, d / 2) for x, y in pts]
    fs = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    me = bpy.data.meshes.new("p")
    me.from_pydata(vs, [], fs)
    me.update()
    o = bpy.data.objects.new("p", me)
    bpy.context.collection.objects.link(o)
    o.location = p
    return bev(_fin(o, c, rot, smooth=False), b, 3)


def star(p, r, c, d=.18, rot=(90, 0, 0), k=.48, n=5):
    return poly(p, [((r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n), (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n)) for i in range(2 * n)], d, c, rot, .05 * r)


def heart(p, r, c, d=.2, rot=(90, 0, 0)):
    q = []
    for i in range(40):
        t = 2 * math.pi * i / 40
        q.append((r * math.sin(t) ** 3, r * (13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)) / 16))
    return poly(p, q, d, c, rot, .05 * r)


# ---- faces ----
INK = "#22202c"


def eye(p, r, look=(0, 0), white=True):
    """Looks toward -Y (the camera), turned by look."""
    x, y, z = p
    if white:
        sph(p, (r, r * .7, r * 1.1), "#ffffff")
        sph((x + look[0] * r * .35, y - r * .42, z + look[1] * r * .35), (r * .62, r * .42, r * .7), INK)
        sph((x + look[0] * r * .35 + r * .2, y - r * .8, z + look[1] * r * .35 + r * .28), r * .17, mat("#ffffff", emit=1.2))
    else:
        sph(p, (r, r * .6, r * 1.15), INK)
        sph((x + r * .3, y - r * .52, z + r * .42), r * .3, mat("#ffffff", emit=1.2))
        sph((x - r * .3, y - r * .52, z - r * .35), r * .14, mat("#ffffff", emit=.8))


def smile(p, w, r, c=INK, drop=.45, bow=.0):
    x, y, z = p
    tube([(x - w, y + bow, z), (x - w * .55, y, z - w * drop), (x + w * .55, y, z - w * drop), (x + w, y + bow, z)], r, c)


def cheeks(x, y, z, r, c="#ff9db0", mid=0):
    for s in (-1, 1):
        sph((mid + s * x, y, z), (r, r * .35, r * .75), c)


# ---- nature ----
def cloud(p, s=1, c="#ffffff", seed=0):
    q = random.Random(seed)
    m = mat(c, .9, 0, .6)
    with at(*p, s=s):
        for i in range(6):
            a = (i - 2.5) / 2.5
            sph((a * 1.35, q.uniform(-.25, .25), .15 + .5 * (1 - a * a) * q.uniform(.7, 1.1)), q.uniform(.42, .62) * (1.15 - .4 * abs(a)), m)
        sph((0, 0, 0), (1.55, .5, .33), m)


def tree(p, s=1, c="#4fb65a", trunk="#8a5a38", fruit=None, seed=0):
    q = random.Random(seed)
    with at(*p, s=s, rz=q.uniform(0, 360)):
        cyl((0, 0, .6), .2, 1.3, trunk, r2=.13)
        for a, b, z, r in ((0, 0, 1.95, .85), (.55, .1, 1.55, .6), (-.52, -.15, 1.6, .62), (.05, -.55, 1.5, .58), (0, .5, 1.6, .58)):
            sph((a, b, z), r, c)
        if fruit:
            for i in range(13):
                t, f = q.uniform(0, 6.28), q.uniform(-.2, .9)
                sph((.86 * math.cos(t) * math.cos(f), .86 * math.sin(t) * math.cos(f), 1.85 + .86 * math.sin(f)), .13, fruit)


def pine(p, s=1, c="#2f8f5b", snow=False):
    with at(*p, s=s):
        cyl((0, 0, .3), .16, .7, "#7a4e30")
        for i, (r, z) in enumerate(((.95, .95), (.75, 1.55), (.52, 2.1))):
            cyl((0, 0, z), r, .95, c, r2=.05, b=.08)
            if snow:
                cyl((0, 0, z + .24), r * .56, .52, "#ffffff", r2=.04, b=.08)


def flower(p, c="#ff6fa3", s=1, mid="#ffd54a", face=True):
    with at(*p, s=s, rz=R.uniform(-25, 25)):
        tube([(0, 0, 0), (.03, 0, .25), (0, 0, .5)], .035, "#3f9b4a")
        sph((.12, 0, .2), (.13, .05, .06), "#4fb65a", (0, -25, 0))
        with at(0, -.02, .55, rx=62 if face else 15):
            for i in range(6):
                t = math.pi * i / 3
                sph((.17 * math.cos(t), .17 * math.sin(t), 0), (.13, .13, .05), c, seg=20)
            sph((0, 0, .04), (.11, .11, .07), mid, seg=20)


def grass(p, s=1, c="#46a94f"):
    with at(*p, s=s, rz=R.uniform(0, 360)):
        for i in range(5):
            t = i * 1.256
            cyl((.07 * math.cos(t), .07 * math.sin(t), .14), .035, .34, c, (18 * math.sin(t), -18 * math.cos(t), 0), r2=.004, b=0, v=8)


def rock(p, s=1, c="#a7a9b5", seed=0):
    seed %= 12

    def make():
        q = random.Random(seed)
        vs, fs = _sphere(14)
        return [tuple(a * q.uniform(.84, 1.08) for a in v) for v in vs], fs
    o = _obj(_shape(("r", seed), make), p)
    o.scale = (s, s * .85, s * .72)
    m = o.modifiers.new("s", "SUBSURF")
    m.levels = m.render_levels = 1
    return _fin(o, c, (0, 0, seed * 53))


def shroom(p, s=1, c="#f0483e"):
    with at(*p, s=s):
        cyl((0, 0, .22), .13, .46, "#fff3dd", r2=.1)
        sph((0, 0, .45), (.38, .38, .28), c)
        for t in range(7):
            a, f = t * 2.4, .35 + .5 * (t % 3) / 2
            sph((.37 * math.cos(a) * math.cos(f), .37 * math.sin(a) * math.cos(f), .45 + .275 * math.sin(f)), .06, "#ffffff", seg=16)


def scatter(n, xr, yr, fn, z=0, seed=1, keep=None):
    q = random.Random(seed)
    k = t = 0
    while k < n and t < n * 40:
        t += 1
        x, y = q.uniform(*xr), q.uniform(*yr)
        if keep and not keep(x, y):
            continue
        fn((x, y, z(x, y) if callable(z) else z), q)
        k += 1


def ground(c="#7ccf63", size=80, z=0):
    return _fin(_obj(_shape(("g", size), lambda: ([(-size / 2, -size / 2, 0), (size / 2, -size / 2, 0), (size / 2, size / 2, 0), (-size / 2, size / 2, 0)], [(0, 1, 2, 3)])), (0, 20, z)), mat(c, .8, 0))


def hill(p, r, c):
    return sph(p, r, mat(c, .8, 0), seg=64)


def wheel(p, r, w, tyre="#2d2c38", hub="#ffd54a", axis="y"):
    rot = (90, 0, 0) if axis == "y" else (0, 90, 0)
    x, y, z = p
    tor(p, r * .72, r * .3, tyre, rot).scale = (1, 1, w / (r * .6))
    cyl(p, r * .62, w * .92, tyre, rot)
    cyl(p, r * .44, w * 1.12, hub, rot, b=.05)
    cyl(p, r * .16, w * 1.3, "#ffffff", rot, b=.03)
    for i in range(12):
        t = i * math.pi / 6
        d = (r * math.cos(t), r * math.sin(t))
        q = (x + d[0], y, z + d[1]) if axis == "y" else (x, y + d[0], z + d[1])
        box(q, (r * .22, w * .95, r * .22) if axis == "y" else (w * .95, r * .22, r * .22), tyre, .03,
            (0, -math.degrees(t), 0) if axis == "y" else (math.degrees(t), 0, 0))


# ---- the stage ----
def sky(top, bottom, light="#dfeaff", power=.9, mid=None):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    n, l = w.node_tree.nodes, w.node_tree.links
    n.clear()
    out, mix, lp = n.new("ShaderNodeOutputWorld"), n.new("ShaderNodeMixShader"), n.new("ShaderNodeLightPath")
    a, b = n.new("ShaderNodeBackground"), n.new("ShaderNodeBackground")
    tc, sep, ramp = n.new("ShaderNodeTexCoord"), n.new("ShaderNodeSeparateXYZ"), n.new("ShaderNodeValToRGB")
    a.inputs[0].default_value = (*lin(light), 1)
    a.inputs[1].default_value = power
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = .3, (*lin(bottom), 1)
    e[1].position, e[1].color = 1, (*lin(top), 1)
    if mid:
        x = e.new(.62)
        x.color = (*lin(mid), 1)
    l.new(tc.outputs["Window"], sep.inputs[0])
    l.new(sep.outputs["Y"], ramp.inputs[0])
    l.new(ramp.outputs[0], b.inputs[0])
    l.new(lp.outputs["Is Camera Ray"], mix.inputs[0])
    l.new(a.outputs[0], mix.inputs[1])
    l.new(b.outputs[0], mix.inputs[2])
    l.new(mix.outputs[0], out.inputs[0])


def sun(rot=(48, 0, -38), power=3.6, c="#fff1d8", soft=6):
    d = bpy.data.lights.new("s", "SUN")
    d.energy, d.color, d.angle = power, lin(c), math.radians(soft)
    o = bpy.data.objects.new("s", d)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = [math.radians(a) for a in rot]


def lamp(p, power, c, r=.5):
    d = bpy.data.lights.new("l", "POINT")
    d.energy, d.color, d.shadow_soft_size = power, lin(c), r
    o = bpy.data.objects.new("l", d)
    bpy.context.collection.objects.link(o)
    o.location = p


def cam(p, look, lens=50, dof=None, f=2.8):
    d = bpy.data.cameras.new("c")
    d.sensor_fit, d.sensor_height, d.lens = "VERTICAL", 36, lens
    d.clip_end = 400
    o = bpy.data.objects.new("c", d)
    bpy.context.collection.objects.link(o)
    o.location = p
    o.rotation_euler = (Vector(look) - Vector(p)).to_track_quat("-Z", "Y").to_euler()
    if dof:
        d.dof.use_dof = True
        d.dof.focus_distance = (Vector(dof) - Vector(p)).length
        d.dof.aperture_fstop = f
    bpy.context.scene.camera = o


SCENES = {}


def scene(f):
    SCENES[f.__name__[2:]] = f
    return f


# ============================ 1. PUPPY ============================
@scene
def s_puppy():
    sky("#63c1f5", "#d9f4ff")
    sun()
    cam((0, -11.5, 3.6), (0, 0, 1.95), 56, dof=(0, -1.2, 2), f=1.6)
    ground("#79cc5e")
    hill((-7, 12, -3.2), (9, 6, 6), "#68bd55")
    hill((7, 15, -3), (11, 6, 7.2), "#8ad46c")
    F, D, L_ = "#e9a55c", "#9a5c33", "#fff1dc"
    # a sitting puppy
    sph((0, .35, 1.0), (1.05, .95, 1.15), F)
    sph((0, -.33, 1.0), (.68, .4, .85), L_)
    for s in (-1, 1):
        sph((s * .85, .1, .45), (.5, .72, .5), F)
        sph((s * .9, -.62, .2), (.33, .46, .22), L_)
        tube([(s * .42, -.4, 1.35), (s * .46, -.68, .8), (s * .46, -.74, .22)], .23, F)
        sph((s * .46, -.9, .2), (.29, .38, .21), L_)
        for k in (-1, 0, 1):
            sph((s * .46 + k * .13, -1.25, .16), (.05, .05, .1), D, seg=12)
    sph((0, -.25, 2.72), (1.12, .98, 1.0), F)
    sph((.46, -.98, 2.98), (.42, .3, .5), D)
    sph((0, -1.05, 2.4), (.6, .5, .42), L_)
    sph((0, -1.52, 2.6), (.21, .15, .15), INK)
    sph((-.06, -1.64, 2.66), (.06, .03, .03), "#ffffff", seg=12)
    eye((-.42, -1.13, 2.95), .2, white=False)
    eye((.42, -1.2, 2.95), .2, white=False)
    tube([(0, -1.53, 2.48), (0, -1.55, 2.3)], .028, INK)
    smile((0, -1.42, 2.3), .3, .035, bow=.1)
    sph((0, -1.4, 2.08), (.16, .1, .2), "#ff7d95")
    for s in (-1, 1):
        sph((s * 1.08, -.22, 2.72), (.3, .34, .78), D, (0, s * -16, 0))
    cheeks(.78, -1.05, 2.5, .15)
    tor((0, -.18, 1.82), .66, .11, "#e5383b", (-12, 0, 0)).scale = (1, 1, 1.2)
    star((0, -.95, 1.6), .22, mat("#ffc72c", .2, .5, metal=.5), .1)
    tube([(.75, 1.0, .7), (1.5, 1.2, .9), (1.75, 1.1, 1.6)], .17, F, taper=[1.2, 1, .5])
    # his ball
    with at(-1.75, -1.55, .55, rz=20, rx=20, ry=25):
        sph((0, 0, 0), .55, "#ff4f5e")
        tor((0, 0, 0), .53, .07, "#ffffff", (90, 0, 0))
        star((0, -.53, 0), .26, "#ffd54a", .1)
    # bone
    with at(1.7, -1.75, .17, rz=-28):
        cyl((0, 0, 0), .12, .85, "#fff8e8", (0, 90, 0))
        for s in (-1, 1):
            for t in (-1, 1):
                sph((s * .45, t * .13, 0), .17, "#fff8e8")
    # kennel
    with at(3.1, 3.4, 0, rz=-24):
        box((0, 0, 1.05), (2.3, 2, 2.1), "#4aa3e8", .06)
        cyl((0, -1.02, .82), .56, .1, "#234a75", (90, 0, 0), b=0)
        box((0, -1.0, .41), (1.12, .1, .82), "#234a75", 0)
        for y in (-.9, .9):
            poly((0, y, 0), [(-1.12, 2.05), (1.12, 2.05), (0, 3.06)], .12, "#5fb2f0", b=0)
        for s in (-1, 1):
            box((s * .72, -.1, 2.62), (1.95, 2.6, .18), "#f0563f", .07, (0, s * 42, 0))
        heart((0, -1.1, 2.35), .3, "#ffffff", .1)
    tree((-3.7, 4.6, 0), 1.65, "#4db45b", fruit="#f0483e", seed=3)
    # fence
    for i in range(9):
        x = -6 + i * 1.5
        box((x, 7.2, .75), (.34, .16, 1.5), "#ffffff", .06)
        cyl((x, 7.2, 1.55), .2, .3, "#ffffff", r2=.02, v=4)
    for z in (.5, 1.1):
        box((0, 7.3, z), (13.5, .1, .2), "#ffffff", .04)
    cs = ["#ff6fa3", "#ffffff", "#a573f0", "#ff9f40", "#ffe066"]
    scatter(34, (-4.4, 4.4), (-3, 6.4), lambda p, q: flower(p, q.choice(cs), q.uniform(.8, 1.25)), seed=4,
            keep=lambda x, y: math.hypot(x, y - .1) > 1.9 and not (x > 1.5 and y > 1.7 and y < 5) and math.hypot(x + 1.75, y + 1.55) > .8 and math.hypot(x - 1.7, y + 1.75) > .8)
    scatter(130, (-5, 5), (-3.6, 7), lambda p, q: grass(p, q.uniform(.7, 1.2), q.choice(["#46a94f", "#5cbb52", "#8fdc6c"])), seed=9, keep=lambda x, y: math.hypot(x, y) > 1.5)
    cloud((-1.5, 14, 6.75), 1.15, seed=1)
    cloud((3.2, 16, 8.6), 1.5, seed=2)
    # butterfly on his nose's side
    with at(-1.7, -1.1, 3.45, rz=25, rx=-20, s=.9):
        for s in (-1, 1):
            sph((s * .24, 0, .1), (.25, .04, .23), "#6f8bff", (0, s * 20, 0))
            sph((s * .19, 0, -.18), (.17, .04, .17), "#ffb52e")
            sph((s * .26, -.04, .12), (.09, .03, .09), "#ffffff")
        cyl((0, 0, 0), .035, .45, INK)


# ============================ 2. DUMP TRUCK ============================
@scene
def s_truck():
    sky("#2f9fee", "#ffe3b0", mid="#8fd4ff")
    sun((50, 0, -34))
    cam((-3.2, -13.5, 5.2), (0, 0, 2.55), 53, dof=(-.6, -1.2, 2), f=2.4)
    ground("#e9bd72")
    Y, O, K = "#ffc21f", "#ff8a1f", "#3a3a48"
    with at(.15, 0, 0, rz=14):
        box((0, 0, 1.12), (5.4, 1.5, .34), K, .08)
        for x in (-1.75, 1.0, 2.15):
            for s in (-1, 1):
                wheel((x, s * .95, .74), .74, .55, hub=Y)
        # cab
        box((-1.95, 0, 1.95), (1.75, 2.0, 1.5), Y, .22)
        box((-1.62, 0, 3.05), (1.35, 1.9, 1.15), Y, .22)
        gl = mat("#9fdcff", .08, 1)
        box((-2.3, 0, 3.08), (.12, 1.55, .72), gl, .1, (0, -6, 0))
        for s in (-1, 1):
            box((-1.6, s * .96, 3.08), (.86, .1, .66), gl, .1)
            box((-1.35, s * 1.02, 1.95), (.85, .06, 1.1), O, .05)
            box((-1.62, s * 1.07, 2.1), (.26, .06, .08), "#ffffff", .02)
            # eyes in the windscreen
            sph((-2.42, s * .38, 3.1), (.1, .27, .31), "#ffffff")
            sph((-2.5, s * .33, 3.08), (.06, .15, .19), INK)
            sph((-2.55, s * .33 - .05, 3.16), .05, mat("#ffffff", emit=1.5))
            cyl((-2.85, s * .72, 1.78), .24, .16, mat("#fff6c9", .2, 1, .7), (0, 90, 0))
            tor((-2.88, s * .72, 1.78), .25, .05, "#ffffff", (0, 90, 0))
        box((-2.95, 0, 1.22), (.34, 2.2, .34), "#d9dde6", .1)
        for i in range(4):
            box((-2.86, 0, 1.6 + i * .16), (.08, .8, .07), K, .02)
        box((-1.62, 0, 3.68), (1.7, 2.1, .16), O, .07)
        for s in (-1, 1):
            cyl((-1.8, s * .6, 3.86), .16, .24, mat("#ff7a1a", .2, 1, 1.2))
        cyl((-.72, 1.0, 3.1), .11, 1.9, "#c9ced9")
        # bed, tipped up
        with at(2.4, 0, 1.4, ry=17):
            box((-1.55, 0, .12), (3.5, 2.1, .22), O, .06)
            for s in (-1, 1):
                box((-1.55, s * 1.02, .75), (3.5, .16, 1.3), O, .06)
                for k in range(4):
                    box((-2.95 + k * .93, s * 1.12, .75), (.16, .12, 1.25), "#e56f10", .03)
            box((-3.25, 0, .85), (.18, 2.1, 1.5), O, .06)
            box((-3.55, 0, 1.62), (.9, 2.1, .16), O, .06)
            q = random.Random(5)
            for i in range(46):
                x, y = q.uniform(-3.0, -.25), q.uniform(-.82, .82)
                h = 1.05 + 1.05 * (1 - ((x + 1.65) / 1.7) ** 2) * (1 - (y / 1.1) ** 2)
                rock((x, y, h * q.uniform(.75, 1)), q.uniform(.22, .36), q.choice(["#a9acb8", "#8d91a1", "#c3c5cf", "#b89f86"]), i)
        cyl((.6, 0, 1.9), .12, 1.5, "#d9dde6", (0, 28, 0))
    # spilled rocks and sand heaps
    q = random.Random(8)
    for i in range(16):
        rock((3.6 + q.uniform(-.7, 1.0), -1.1 + q.uniform(-1.2, .8), .15), q.uniform(.16, .36), q.choice(["#a9acb8", "#8d91a1", "#c3c5cf"]), 60 + i)
    hill((-5.2, 7, -.6), (4.6, 3.5, 3.4), "#dba655")
    hill((4.8, 8.5, -.6), (5.6, 3.5, 4.4), "#f0c67e")
    hill((.3, 12, -.6), (5, 3, 3.6), "#e2b062")
    # cones and a sign
    for x, y in ((-3.6, -2.6), (-1.6, -3.5), (1.3, -3.7), (3.2, -3.1)):
        cyl((x, y, .05), .42, .1, O, v=4)
        cyl((x, y, .5), .29, .9, O, r2=.05)
        cyl((x, y, .55), .215, .2, "#ffffff", r2=.165, b=.01)
    with at(-3.75, 2.2, 0, rz=8):
        cyl((0, 0, .9), .08, 1.8, "#c9ced9")
        box((0, -.1, 2.15), (1.3, .1, 1.3), Y, .09, (0, 45, 0))
        box((0, -.17, 2.15), (.16, .06, .55), K, .04)
        sph((0, -.17, 1.72), .1, K)
    # crane behind
    with at(3.1, 5.0, 0, s=.8):
        for z in range(9):
            for s in (-1, 1):
                box((s * .32, 0, .5 + z), (.12, .12, 1), "#f0483e", .02)
            box((0, 0, .5 + z), (.09, .09, 1.18), "#f0483e", .02, (0, 33 if z % 2 else -33, 0))
        box((0, 0, 8.6), (1.1, .9, .9), "#ffffff", .12)
        box((-3.1, 0, 9.2), (6.4, .22, .26), "#f0483e", .05)
        box((1.5, 0, 9.2), (2.4, .5, .5), "#f0483e", .06)
        cyl((-4.4, 0, 7.9), .03, 2.5, K)
        box((-4.4, 0, 6.4), (1.5, .4, .4), "#4aa3e8", .06)
    cloud((-1.6, 15, 6.6), 1.3, seed=5)
    cloud((4.4, 17, 9.4), 1.3, seed=6)
    sph((-4.2, 22, 9.6), 1.5, mat("#ffe45c", emit=2.2))
    scatter(60, (-6, 6), (-5, 6), lambda p, q: sph(p, (q.uniform(.05, .13),) * 3, q.choice(["#caa15a", "#f7dca2", "#b98f4e"]), seg=12), seed=12, keep=lambda x, y: abs(y) > 1.8 or abs(x) > 3.3)


# ============================ 3. ROCKET ============================
def planet(p, r, c, ring=None, spots=None, seed=0):
    q = random.Random(seed)
    with at(*p, rx=18, ry=-20):
        sph((0, 0, 0), r, mat(c, .55, .1), seg=64)
        for i in range(9 if spots else 0):
            a, f = q.uniform(3.4, 6.0), q.uniform(-1, 1)
            v = Vector((math.cos(a) * math.cos(f), math.sin(a) * math.cos(f), math.sin(f)))
            k = r * q.uniform(.12, .26)
            sph(v * r * .985, (k, k, k * .25), mat(spots, .6, .1), [math.degrees(t) for t in v.to_track_quat("Z", "Y").to_euler()])
        if ring:
            for k, (a, col) in enumerate(ring):
                tor((0, 0, 0), r * a, r * .075, col).scale = (1, 1, .22)


@scene
def s_rocket():
    sky("#1a1550", "#5a35a8", "#8f8cff", .42, mid="#33227d")
    sun((58, 0, -42), 4.2, "#fff0dc", 3)
    cam((0, -14, 2.2), (0, 0, 2.7), 50)
    lamp((-3, -5, -1), 260, "#ff8a3c", 1)
    lamp((5, 2, 6), 380, "#7fa8ff", 1.5)
    WHT, RD, BL = "#fbfbff", "#f2453d", "#2f7de0"
    with at(.05, 0, 2.75, ry=13, rx=6, s=.93):
        prof = [(.62, -1.75), (.86, -1.2), (.98, -.4), (.98, .4), (.84, 1.2), (.56, 1.95), (.2, 2.55), (0, 2.72)]
        lathe(prof, lambda z: RD if z > 1.17 else WHT)
        tor((0, 0, 1.2), .85, .07, "#ffd54a")
        tor((0, 0, -1.2), .87, .08, BL)
        tor((0, 0, -1.75), .6, .1, "#8f95a8")
        # window with a pilot bear
        tor((0, -.93, .35), .5, .1, "#ffd54a", (90, 0, 0))
        cyl((0, -.9, .35), .48, .1, "#1d3a7a", (90, 0, 0))
        sph((0, -.93, .25), (.33, .16, .31), "#b9773f")
        for s in (-1, 1):
            sph((s * .25, -.93, .5), (.11, .07, .11), "#b9773f")
            eye((s * .13, -1.07, .31), .052, white=False)
        sph((0, -1.07, .18), (.13, .07, .1), "#f3d2a8")
        sph((0, -1.13, .22), (.045, .03, .03), INK, seg=14)
        star((0, -.96, -.62), .3, "#ffd54a", .1)
        for a in (-90, 30, 150):
            with at(0, 0, -1.25, rz=a):
                poly((.86, 0, 0), [(-.08, .8), (.35, .35), (.95, -.75), (.9, -1.1), (.45, -.7), (-.15, -.45)], .2, RD, b=.07)
        # flame
        for r, z, c, e in ((.52, -2.25, "#ff5a1f", 3), (.4, -2.6, "#ff9a1f", 4), (.26, -2.3, "#ffe45c", 7)):
            sph((0, 0, z), (r, r, r * 1.9), mat(c, emit=e))
        for i, (x, z, r) in enumerate(((0, -3.5, .3), (.16, -4.0, .22), (-.12, -4.4, .15))):
            sph((x, 0, z), r, mat("#ffb52e", emit=3))
    q = random.Random(3)
    puff = mat("#e9e4ff", .9, 0, .15)
    for i in range(17):
        sph((-1.15 + q.uniform(-1.1, .9) - i * .02, q.uniform(-.8, .9), -1.75 - i * .1 + q.uniform(-.25, .25)), q.uniform(.38, .75), puff)
    planet((3.1, 4.5, 6.6), 1.25, "#ffb347", ring=((1.55, "#fff0c2"), (1.8, "#ff8fa3"), (2.02, "#ffd98a")))
    planet((-3.45, 3.0, 5.2), .92, "#4fc3d9", spots="#2f9fc0", seed=2)
    planet((3.3, 1.5, .15), .82, "#ff7fb0", spots="#ff5a94", seed=5)
    planet((-3.0, 6, 9.4), .72, "#a5e06a", spots="#7cc548", seed=7)
    # moon below, with craters
    with at(3.2, 6, -6.6):
        sph((0, 0, 0), 5.2, mat("#d9d6ea", .8, 0), seg=64)
    # earth peeking
    with at(-4.9, 5, -2.0, rz=30, rx=20):
        sph((0, 0, 0), 2.6, mat("#3f97ee", .35, .5), seg=64)
        for i in range(14):
            a, f = q.uniform(0, 6.28), q.uniform(-.4, 1.2)
            v = Vector((math.cos(a) * math.cos(f), math.sin(a) * math.cos(f), math.sin(f)))
            k = q.uniform(.45, .95)
            sph(v * 2.52, (k, k * .7, .2), mat("#5cc46a", .6, .1), [math.degrees(t) for t in v.to_track_quat("Z", "Y").to_euler()])
    # a little satellite and an alien saucer
    with at(-2.55, -.5, 1.0, ry=22, s=.62):
        box((0, 0, 0), (.6, .6, .8), mat("#ffd54a", .25, .5, metal=.6), .08)
        for s in (-1, 1):
            box((s * 1.05, 0, 0), (1.3, .06, .62), mat("#2f6fd8", .15, 1), .02)
            for k in range(3):
                box((s * (.65 + k * .4), -.04, 0), (.03, .05, .62), "#ffffff", 0)
        cyl((0, -.1, .62), .36, .16, "#ffffff", r2=.1)
    with at(2.55, -1.0, 3.35, ry=-14, s=.68):
        sph((0, 0, 0), (1.05, 1.05, .3), "#8f63e8")
        tor((0, 0, 0), 1.0, .1, "#5cd6c0")
        sph((0, 0, .22), (.55, .55, .55), mat("#bff3ff", .05, 1, alpha=.35))
        sph((0, 0, .36), (.27, .25, .3), "#8be04e")
        for s in (-1, 1):
            eye((s * .11, -.2, .43), .075, white=False)
            tube([(s * .1, 0, .6), (s * .2, 0, .8)], .02, "#8be04e")
            sph((s * .2, 0, .82), .05, "#ff6fa3", seg=14)
        smile((0, -.25, .3), .09, .015)
        for i in range(8):
            a = i * .785
            sph((.98 * math.cos(a), .98 * math.sin(a), -.1), .085, mat("#ffe45c", emit=4), seg=14)
    for i in range(110):
        p = (q.uniform(-8, 8), q.uniform(9, 14), q.uniform(-5, 13))
        sph(p, q.uniform(.025, .07), mat(q.choice(["#ffffff", "#ffe9a8", "#bcd4ff"]), emit=6), seg=10)
    for x, z, r in ((-1.2, 7.9, .26), (1.3, 8.4, .2), (-4.1, 7.6, .2), (4.0, 4.2, .2), (-.6, 9.7, .18), (-3.9, 2.9, .16), (1.7, .4, .16)):
        star((x, 2.5, z), r, mat("#ffe066", .4, 0, 1.6), .1)


# ============================ 4. DINOSAURS ============================
def dino(c, belly, spike, s=1, long=False):
    """A sitting-up baby dinosaur, facing the camera."""
    sph((0, .3, 1.15), (.95, .9, 1.2), c)
    sph((0, -.28, 1.1), (.66, .42, .92), belly)
    for k in range(4):
        tor((0, -.26 - .045 * (1.5 - abs(k - 1.5)), .62 + k * .3), .5 - .06 * abs(k - 1.2), .025, mat("#d8c98a"), (90, 0, 0)).scale = (1, .18, 1)
    for t in (-1, 1):
        sph((t * .72, -.1, .42), (.46, .62, .42), c)
        sph((t * .74, -.62, .18), (.3, .42, .2), c)
        for k in (-1, 0, 1):
            sph((t * .74 + k * .15, -1.0, .15), (.075, .09, .08), "#fff6df", seg=14)
        tube([(t * .7, -.1, 1.65), (t * .98, -.5, 1.5), (t * .8, -.85, 1.65)], .15, c, taper=[1.2, 1, .8])
    tube([(0, .9, .75), (.7, 1.6, .5), (1.6, 1.5, .55), (2.0, 1.0, .9)], .42, c, taper=[1.5, 1.1, .6, .15])
    z = 2.75
    tube([(0, .25, 1.9), (0, .1, z)], .5, c)
    sph((0, -.1, z + .15), (.98, .88, .82), c)
    sph((0, -.72, z - .12), (.7, .55, .45), c)
    sph((0, -.62, z - .28), (.6, .5, .3), belly)
    for t in (-1, 1):
        sph((t * .2, -1.22, z + .06), .05, INK, seg=14)
        eye((t * .46, -.75, z + .5), .27)
    smile((0, -1.25, z - .2), .42, .042, bow=.22)
    cheeks(.62, -.92, z + .02, .14)
    for i, (y, zz, r) in enumerate(((-.2, z + .93, .2), (.3, z + .85, .25), (.72, z + .45, .27), (.85, z - .1, .25), (.98, z - .8, .27), (1.1, 1.3, .25))):
        cyl((0, y, zz), r, r * 1.9, spike, (-30 - i * 16, 0, 0), r2=.02, b=.03)


@scene
def s_dino():
    sky("#ff9a5c", "#fff0b8", "#ffeedd", mid="#ffcf7a")
    sun((52, 0, -36), 3.8, "#ffe6bd")
    cam((0, -14.5, 5.0), (0, 0, 2.75), 50, dof=(0, -.5, 2.6), f=2)
    ground("#8ccf5a")
    # volcano
    with at(-2.6, 13, -.5):
        lathe([(5.4, 0), (3.9, 1.6), (2.5, 3.9), (1.5, 6.1), (1.25, 6.6), (.95, 6.5), (.8, 6.0)], lambda z: mat("#a3614d", .85, 0))
        cyl((0, 0, 6.3), 1.0, .2, mat("#ff6a1f", emit=4))
        q = random.Random(4)
        for a in (-100, -62, -140, -25):
            t = math.radians(a)
            tube([((1.25 + k * .62) * math.cos(t + .1 * math.sin(k)), (1.25 + k * .62) * math.sin(t), 6.55 - k * 1.2 + .12 * (k > 0)) for k in range(q.choice([3, 4, 4]))], .26, mat("#ff7a1f", .3, 1, 1.8), taper=[1.3, 1, .8, .9][:4])
        for i in range(9):
            sph((q.uniform(-.5, .9) + i * .13, q.uniform(-.3, .3), 7.3 + i * .36), q.uniform(.5, .95), mat("#fff1e6", .9, 0, .3))
        for i in range(8):
            a = q.uniform(0, 6.28)
            sph((1.8 * math.cos(a), .4 * math.sin(a) - 1, 7.4 + q.uniform(-.3, 1.7)), q.uniform(.1, .2), mat("#ff7a1f", emit=3))
    hill((6.5, 14, -2.2), (7.5, 5, 5.6), "#74bd4f")
    hill((-9, 10, -2), (6, 5, 4.2), "#6ab048")
    with at(-.9, -.3, 0, rz=8, s=1.05):
        dino("#4cc27a", "#fff0b5", "#ffab2e")
    # a long-necked friend behind
    with at(2.45, 3.6, 0, rz=-18):
        c = "#5b9df0"
        sph((0, .4, 1.5), (1.35, 1.8, 1.25), c)
        for a, b in ((-.8, -.6), (.8, -.6), (-.8, 1.4), (.8, 1.4)):
            cyl((a, b, .5), .42, 1.2, c, r2=.36, b=.12)
        tube([(0, -.8, 1.9), (0, -1.7, 3.2), (0, -1.5, 4.8), (0, -1.9, 5.6)], .5, c, taper=[1.5, 1, .8, .8])
        sph((0, -2.1, 5.75), (.62, .75, .56), c)
        sph((0, -2.55, 5.6), (.48, .5, .38), c)
        for t in (-1, 1):
            eye((t * .36, -2.55, 6.05), .2)
            sph((t * .15, -3.02, 5.72), .04, INK, seg=12)
            cyl((t * .22, -1.95, 6.35), .07, .3, "#3f7fd6")
            sph((t * .22, -1.95, 6.52), .11, "#3f7fd6")
        smile((0, -2.98, 5.55), .26, .028, bow=.16)
        q = random.Random(2)
        for i in range(12):
            a, f = q.uniform(3.3, 6.1), q.uniform(-.1, 1.1)
            sph((1.3 * math.cos(a) * math.cos(f), .4 + 1.74 * math.sin(a) * math.cos(f), 1.5 + 1.2 * math.sin(f)), .17, "#8fc0ff", seg=20)
    # eggs in a nest, one hatching
    with at(2.0, -1.9, 0):
        for i in range(26):
            a = i * .2417
            tube([(.95 * math.cos(a), .75 * math.sin(a), .1 + .1 * (i % 3)), (.95 * math.cos(a + .5), .78 * math.sin(a + .5), .14 + .1 * ((i + 1) % 3))], .055, "#b98a4e")
        for x, y, c in ((-.42, .1, "#fff4dc"), (.44, .16, "#ffd7e2")):
            sph((x, y, .5), (.36, .36, .47), c)
            for a, f in ((-1.2, .1), (-2, .3), (-1.7, -.3), (-.8, .5)):
                sph((x + .35 * math.cos(a) * math.cos(f), y + .35 * math.sin(a) * math.cos(f), .5 + .46 * math.sin(f)), .07, "#6fc8e8" if x < 0 else "#ff8fae", seg=16)
        sph((.02, -.3, .38), (.37, .37, .36), "#e4f5c4")
        sph((.02, -.32, .86), (.31, .29, .3), "#ff8f5a")
        for t in (-1, 1):
            eye((.02 + t * .13, -.57, .94), .085)
        smile((.02, -.61, .82), .09, .015)
        cyl((.02, -.25, 1.2), .1, .18, "#ffd54a", r2=.01)
    # flying one
    with at(1.5, 2.5, 7.55, rz=-20, ry=-10, s=.85):
        c = "#b06be0"
        sph((0, 0, 0), (.36, .7, .33), c)
        for t in (-1, 1):
            poly((t * .1, 0, .05), [(0, .25), (t * 1.0, .5), (t * 2.0, .3), (t * 1.4, -.12), (t * .8, -.18), (0, -.35)][::t], .08, "#c58bee", (24, 0, 0))
        sph((0, -.75, .2), (.27, .33, .26), c)
        cyl((0, -1.2, .12), .13, .7, "#ffb52e", (90, 0, 0), r2=.02)
        cyl((0, -.45, .5), .11, .6, "#ffb52e", (-55, 0, 0), r2=.02)
        for t in (-1, 1):
            eye((t * .16, -.92, .34), .085)
    # palms and ferns
    for x, y, h in ((-3.7, 3.2, 4.2), (4.3, 1.3, 3.2)):
        with at(x, y, 0):
            for k in range(8):
                cyl((.07 * k * (1 if x < 0 else -1) * .6, 0, (k + .5) * h / 8), .23 - .01 * k, h / 8 + .05, "#a8703f" if k % 2 else "#8f5c32", r2=.18 - .008 * k)
            tx = .3 * (1 if x < 0 else -1)
            for k in range(8):
                a = k * .785
                tube([(tx, 0, h), (tx + .8 * math.cos(a), .8 * math.sin(a), h + .45), (tx + 1.6 * math.cos(a), 1.6 * math.sin(a), h - .15)], .2, "#3fa853", taper=[.5, 1.2, .1])
            for k in range(3):
                sph((tx + .2 * math.cos(k * 2.1), .2 * math.sin(k * 2.1) - .1, h - .15), .15, "#7a4a28")
    scatter(70, (-5, 5), (-4, 8), lambda p, q: grass(p, q.uniform(.8, 1.5), q.choice(["#4aa53f", "#6cc04a", "#a5dc5e"])), seed=3, keep=lambda x, y: math.hypot(x + .9, y) > 1.9 and math.hypot(x - 2, y + 1.9) > 1.2)
    scatter(12, (-4.6, 4.6), (-3.8, 1), lambda p, q: flower(p, q.choice(["#ff5a7a", "#ffffff", "#ffd54a", "#c58bee"]), 1.2), seed=8, keep=lambda x, y: math.hypot(x + .9, y) > 2 and math.hypot(x - 2, y + 1.9) > 1.3)
    scatter(9, (-5, 5), (-4, 3), lambda p, q: rock(p, q.uniform(.15, .36), "#b9a893", int(q.random() * 99)), seed=21, keep=lambda x, y: math.hypot(x + .9, y) > 2.1 and math.hypot(x - 2, y + 1.9) > 1.4)


# ============================ 5. UNDER THE SEA ============================
def fish(p, c, c2, s=1, rz=0, stripes=None, look=-1):
    """Side on, facing left (look -1) or right."""
    with at(*p, rz=rz, s=(s * -look, s, s) if look > 0 else s):
        sph((0, 0, 0), (.85, .4, .62), c)
        if stripes:
            for x, k in ((-.28, .97), (.18, .99)):
                sph((x, 0, 0), (.1, .415 * k, .635 * k * math.sqrt(1 - x * x / .8)), stripes)
        poly((.72, 0, 0), [(0, .05), (.62, .55), (.5, 0), (.62, -.55), (0, -.05)], .12, c2)
        poly((-.05, 0, .5), [(-.35, 0), (-.05, .42), (.38, .3), (.4, -.05)], .1, c2)
        poly((.05, -.38, -.12), [(-.12, .1), (.35, .16), (.3, -.2)], .07, c2, (80, 0, 0))
        eye((-.48, -.3, .14), .15)
        tube([(-.82, -.12, -.12), (-.68, -.26, -.2), (-.55, -.3, -.14)], .022, INK)
        sph((-.42, -.36, -.12), (.09, .03, .06), "#ff9db0", seg=16)


def coral(p, c, s=1, seed=0):
    q = random.Random(seed)

    def grow(a, d, r, n):
        b = a + d
        tube([a, a + d * .5 + Vector((q.uniform(-.05, .05), 0, 0)), b], r, c, taper=[1.1, 1, .9])
        sph(b, r * 1.02, c, seg=18)
        if n:
            for t in (-1, 1):
                e = Vector((d.x * .55 + t * q.uniform(.28, .5) * d.length, d.y * .5 + q.uniform(-.25, .25) * d.length, d.z * q.uniform(.6, .85)))
                grow(b, e, r * .78, n - 1)
    with at(*p, s=s):
        grow(Vector((0, 0, 0)), Vector((0, 0, .75)), .17, 3)


@scene
def s_sea():
    sky("#7fe3f2", "#0f5fa8", "#bfeaff", 1.0, mid="#2fa5d8")
    sun((28, 0, -20), 2.7, "#e9fbff", 8)
    cam((0, -14, 3.6), (0, 0, 3.35), 50)
    ground("#f2dca6")
    q = random.Random(11)
    # light shafts
    for i, x in enumerate((-3.4, -1.3, 1.6, 3.7)):
        poly((x, 7.2, 6), [(-.35, 7), (.35, 7), (1.35, -8.5), (-.25, -8.5)], .02, mat("#e8ffff", emit=.6, alpha=.06, coat=0), (90, 0, 0), b=0)
    for x, y, r, c in ((-6.5, 11, 4.4, "#2f7fb8"), (6.2, 12, 5.2, "#2a74ad"), (0, 15, 3.2, "#3a8cc2"), (-1.6, 17, 5.2, "#3f93c9"), (2.2, 18, 5.4, "#3f93c9")):
        hill((x, y, -.8), (r, 3, r * 1.05), c)
    # turtle
    with at(-.35, 0, 3.55, rz=-16, rx=8, s=1.12):
        G, SH = "#63c257", "#c06a2c"
        sph((0, 0, 0), (1.5, 1.15, .72), "#fff0c4")
        sph((0, 0, .18), (1.62, 1.28, .88), SH)
        tor((0, 0, .08), 1.5, .13, "#a8622a").scale = (1.03, .84, .8)
        for a, b in ((0, 0), (.85, 0), (-.85, 0), (.42, .62), (-.42, .62), (.42, -.62), (-.42, -.62), (1.1, -.55), (-1.1, -.55)):
            zz = .18 + .88 * math.sqrt(max(0, 1 - (a / 1.62) ** 2 - (b / 1.28) ** 2))
            v = Vector((a / 1.62 ** 2, b / 1.28 ** 2, (zz - .18) / .88 ** 2)).normalized()
            cyl((a, b, zz), .36, .16, "#ffbe5c", [math.degrees(t) for t in v.to_track_quat("Z", "Y").to_euler()], v=6, b=.045)
        sph((-1.95, -.35, .3), (.66, .58, .58), G)
        for t in (-1, 1):
            eye((-2.08 + t * .27, -.86, .45), .17)
        smile((-2.08, -.9, .2), .2, .028, bow=.08)
        cheeks(.38, -.82, .22, .09, mid=-2.08)
        for x, y, rz, s in ((-.95, -1.25, 32, 1), (-.95, 1.2, -32, 1), (1.05, -1.05, -38, .7), (1.05, 1.0, 38, .7)):
            sph((x, y, -.12), (.36 * s, .82 * s, .13), G, (18 if y < 0 else -18, 0, -rz))
        sph((1.72, 0, -.05), (.32, .13, .1), G)
    # octopus with a wave
    with at(2.75, -1.1, 0, rz=-14, s=.96):
        P = "#a86be8"
        sph((0, 0, 1.45), (.85, .78, .95), P)
        sph((0, 0, .72), (.72, .68, .42), P)
        for k in range(8):
            a = math.radians(-168 + k * 48)
            if k in (0, 7):
                continue
            tube([(.4 * math.cos(a), .4 * math.sin(a), .62), (.95 * math.cos(a), .95 * math.sin(a), .22), (1.4 * math.cos(a), 1.4 * math.sin(a), .13), (1.62 * math.cos(a + .3), 1.62 * math.sin(a + .3), .32)], .2, P, taper=[1.3, 1, .75, .35])
        tube([(-.5, -.2, .8), (-1.15, -.4, 1.1), (-1.2, -.45, 1.9), (-.95, -.5, 2.35)], .19, P, taper=[1.2, 1, .8, .4])
        for t in (-1, 1):
            eye((t * .3, -.68, 1.5), .22)
        smile((0, -.76, 1.17), .24, .032, bow=.08)
        cheeks(.52, -.62, 1.2, .11)
        for a, b, r in ((-.3, 2.2, .1), (.25, 2.28, .13), (.55, 1.95, .09)):
            sph((a, -.42, b), (r, r * .5, r), "#c79af5", seg=18)
    fish((-2.75, -.8, 5.95), "#ff8a2a", "#ffb25c", .85, 8, "#ffffff", 1)
    fish((2.35, .2, 6.35), "#ffd43a", "#ff9f2e", .8, -6, "#3a7fe0")
    fish((2.75, 1.5, 4.35), "#ff6f9f", "#ffb0cb", .66, 0, None)
    fish((-2.9, .6, 1.9), "#2fbfb0", "#8ff0df", .62, 5, "#ffe066", 1)
    for i in range(9):
        fish((-1.4 + (i % 3) * .62 + .3 * (i // 3), 5 + i * .1, 7.6 - (i // 3) * .42), "#bfe3ff", "#7fb8ea", .24, 0)
    # jellyfish
    for x, z, s, c in ((.75, 7.35, .8, "#ff9fd0"),):
        with at(x, 1.6, z, s=s):
            m = mat(c, .2, .8, .35, alpha=.82)
            sph((0, 0, 0), (.75, .75, .6), m)
            tor((0, 0, -.12), .66, .1, m)
            for k in range(7):
                a = k * .9
                tube([(.45 * math.cos(a), .45 * math.sin(a), -.15), (.55 * math.cos(a + .3), .5 * math.sin(a), -.75), (.38 * math.cos(a), .4 * math.sin(a), -1.25), (.5 * math.cos(a), .4 * math.sin(a), -1.7)], .055, m, taper=[1.2, 1, .8, .3])
            for t in (-1, 1):
                eye((t * .2, -.66, .06), .09, white=False)
            smile((0, -.7, -.06), .1, .018)
    # reef
    for x, y, c, s, sd in ((-3.3, .3, "#ff5f6d", 1.05, 1), (-1.75, 2.2, "#ff9f40", 1.0, 2), (1.0, 2.8, "#ff7fc0", 1.15, 3), (3.9, 2.6, "#ffcf3f", 1.2, 4), (-4.3, 3.2, "#c77dff", 1.3, 6)):
        coral((x, y, 0), c, s, sd)
    for x, y, h, c in ((-2.4, 1.2, 2.3, "#3dbb6d"), (-2.65, 1.5, 1.8, "#58d085"), (.25, 3.6, 2.4, "#3dbb6d"), (1.9, 3.3, 2.7, "#58d085"), (4.3, .4, 2.3, "#3dbb6d"), (-4.5, .9, 2.9, "#2fa55c"), (4.0, .8, 1.7, "#58d085")):
        for k in range(3):
            w = q.uniform(-.3, .3)
            tube([(x + k * .18, y, 0), (x + k * .18 + .25 + w, y, h * .33), (x + k * .18 - .2 + w, y, h * .66), (x + k * .18 + .15, y, h * q.uniform(.85, 1.1))], .1, c, taper=[1.3, 1.1, .9, .2])
    # treasure chest
    with at(-1.15, -2.1, 0, rz=14, s=.92):
        box((0, 0, .42), (1.7, 1.1, .84), "#a8683a", .06)
        for x in (-.72, 0, .72):
            box((x, 0, .43), (.16, 1.16, .9), mat("#ffc72c", .25, .5, metal=.5), .03)
        with at(0, .55, .86, rx=-62):
            cyl((0, -.55, 0), .55, 1.7, "#b97a45", (0, 90, 0), b=.05)
            for x in (-.72, 0, .72):
                cyl((x, -.55, 0), .58, .16, mat("#ffc72c", .25, .5, metal=.5), (0, 90, 0), b=.02)
        gold = mat("#ffcf33", .18, .6, .25, metal=.7)
        for i in range(46):
            a, d = q.uniform(0, 6.28), math.sqrt(q.random())
            cyl((.72 * d * math.cos(a), .42 * d * math.sin(a), .84 + .28 * (1 - d) + q.uniform(0, .05)), .13, .045, gold, (q.uniform(-40, 40), q.uniform(-40, 40), 0), v=20, b=.01)
        for x, y, c in ((-.35, -.32, "#ff4f6a"), (.38, -.28, "#35c7ff"), (.02, -.4, "#5ee07a")):
            sph((x, y, 1.05), .13, mat(c, .05, 1, .3), seg=8)
    # sand dwellers
    star((1.05, -3.0, .1), .5, "#ff8a4c", .22, (12, 0, 18), .5)
    star((-3.35, -2.3, .1), .4, "#ff6f91", .2, (10, 0, -10), .5)
    with at(.95, -1.0, 0, rz=-10, s=.7):
        sph((0, 0, .42), (.62, .42, .36), "#f0483e")
        for t in (-1, 1):
            cyl((t * .2, -.2, .82), .035, .3, "#f0483e")
            eye((t * .2, -.24, 1.0), .12)
            for k in range(3):
                tube([(t * .5, 0, .35), (t * (.8 + .05 * k), -.25 + k * .25, .4), (t * (.98 + .04 * k), -.3 + k * .3, .02)], .055, "#d93a34")
            tube([(t * .5, -.2, .5), (t * .92, -.45, .7), (t * .95, -.5, .95)], .08, "#f0483e")
            sph((t * .95, -.5, 1.1), (.2, .14, .24), "#ff5f55")
            poly((t * .95, -.65, 1.22), [(-.09, .16), (.09, .16), (0, -.12)], .12, "#f2dca6", b=0)
        smile((0, -.42, .42), .16, .026)
    scatter(26, (-5, 5), (-4, 6), lambda p, k: rock(p, k.uniform(.1, .32), k.choice(["#b9a4c9", "#8fa9c4", "#d8b48c"]), int(k.random() * 99)), seed=31, keep=lambda x, y: math.hypot(x + 1.1, y + 2.1) > 1.3 and math.hypot(x - 2.7, y + 1.1) > 1.5)
    bub = mat("#e6fbff", .03, 1, .25, alpha=.4)
    for i in range(40):
        g = q.choice([(-2.6, 4), (1.4, 3), (.4, -1), (3.6, 2)])
        sph((g[0] + q.uniform(-.5, .5), g[1] * .3 + q.uniform(-1, 1), q.uniform(1.2, 9)), q.uniform(.05, .17), bub, seg=20)


# ============================ 6. TRAIN ============================
@scene
def s_train():
    sky("#3fa9f5", "#e4f6ff", mid="#a5dcff")
    sun((50, 0, -40))
    cam((-6.4, -15.4, 7.2), (-.05, 0, 3.1), 50)
    ground("#7ccb5d")
    for x, y, r, c in ((-7, 20, 8, "#8fb7e8"), (1.5, 24, 10, "#7aa6de"), (9, 20, 8.5, "#98bdec")):
        cyl((x, y, r * .55), r * .75, r * 1.25, mat(c, .85, 0), r2=.3, v=7, b=.3)
        cyl((x, y, r * .97), r * .29, r * .45, mat("#ffffff", .8, 0, .2), r2=.22, v=7, b=.1)
    hill((-8, 13, -2), (8, 5, 5.4), "#63b84f")
    hill((8, 14, -2), (9, 5, 6.2), "#74c457")
    # river under a bridge
    water = mat("#3cb4ef", .08, 1)
    poly((0, 0, .03), [(-1.5, -9), (1.9, -9), (1.4, -2), (2.4, 4), (.6, 14), (-1.6, 14), (.1, 4), (-1.5, -2)], .05, water, (0, 0, 0), b=0)
    for x, y, w in ((.1, -4.4, .5), (.6, -2.8, .4), (-.2, -5.4, .35), (1.1, 4.6, .4), (.3, -3.4, .3)):
        tube([(x - w, y, .09), (x - w / 3, y + .1, .1), (x + w / 3, y - .06, .1), (x + w, y, .09)], .03, "#d9f4ff")
    B = "#c96f4a"
    for x in (-2.35, 0.15, 2.65):
        box((x, 0, .9), (.62, 1.9, 1.8), B, .06)
    box((0, 0, 1.95), (16, 2.0, .34), "#d98a5f", .06)
    for i in range(33):
        box((-8 + i * .5, 0, 2.17), (.24, 1.7, .1), "#7a4e30", .03)
    for s in (-1, 1):
        cyl((0, s * .5, 2.27), .055, 16, mat("#c9ced9", .2, .4, metal=.8), (0, 90, 0))
    for i in range(17):
        cyl((-8 + i, -1.0, 2.4), .06, .55, "#ffffff")
    for z in (2.45, 2.66):
        box((0, -1.0, z), (16, .06, .07), "#ffffff", .02)
    RD, BK, Y, BL, GR = "#ef4136", "#33333f", "#ffc72c", "#2f86e8", "#3fb562"
    Z = 2.32
    with at(-2.15, 0, Z):
        box((.35, 0, .52), (3.3, 1.15, .3), BK, .08)
        cyl((-.2, 0, 1.12), .58, 2.1, RD, (0, 90, 0), b=.07)
        cyl((-1.28, 0, 1.12), .6, .14, BK, (0, 90, 0))
        for x in (-.75, 0, .6):
            tor((x, 0, 1.12), .585, .045, Y, (0, 90, 0))
        # a face on the front
        cyl((-1.37, 0, 1.12), .5, .08, "#ffe3c2", (0, 90, 0))
        for s in (-1, 1):
            sph((-1.43, s * .18, 1.24), (.05, .12, .14), "#ffffff")
            sph((-1.48, s * .17 - .02, 1.23), (.03, .065, .085), INK)
        tube([(-1.45, -.2, 1.0), (-1.45, -.1, .9), (-1.45, .1, .9), (-1.45, .2, 1.0)], .025, INK)
        sph((-1.46, 0, 1.09), .06, "#ffb58f")
        cyl((-.85, 0, 1.95), .17, .7, BK, r2=.24)
        tor((-.85, 0, 2.3), .23, .05, Y)
        sph((-.15, 0, 1.75), (.24, .24, .2), Y)
        cyl((.35, 0, 1.8), .07, .28, Y)
        box((1.35, 0, 1.45), (1.2, 1.25, 1.65), RD, .09)
        box((1.35, 0, 2.36), (1.6, 1.55, .16), BK, .07)
        for s in (-1, 1):
            box((1.35, s * .63, 1.72), (.72, .06, .6), mat("#bfeaff", .06, 1), .06)
        # driver: a bear
        sph((1.35, -.6, 1.66), (.24, .16, .24), "#b9773f")
        for s in (-1, 1):
            sph((1.35 + s * .18, -.6, 1.86), .08, "#b9773f", seg=18)
            eye((1.35 + s * .09, -.75, 1.71), .035, white=False)
        sph((1.35, -.75, 1.6), (.1, .05, .07), "#f3d2a8", seg=18)
        cyl((1.35, -.6, 1.92), .22, .12, BL)
        poly((-1.6, 0, .4), [(-.35, -.28), (.3, -.28), (.3, .25)], 1.2, Y, b=.03)
        for x, r in ((-.75, .36), (.0, .36), (1.2, .52)):
            for s in (-1, 1):
                cyl((x, s * .58, r), r, .16, BL, (90, 0, 0))
                cyl((x, s * .67, r), r * .3, .1, Y, (90, 0, 0))
                for k in range(6):
                    a = k * 1.047
                    box((x + r * .55 * math.cos(a), s * .665, r + r * .55 * math.sin(a)), (r * .7, .03, .05), "#ffffff", .01, (0, -math.degrees(a), 0))
        box((.2, -.74, .4), (2.0, .06, .1), "#d9dde6", .03)
    for i, (x, r) in enumerate(((-3.05, .3), (-2.75, .42), (-2.3, .55), (-1.65, .68), (-.8, .8), (.2, .7))):
        sph((x, .1 + i * .1, Z + 2.65 + i * .36), r, mat("#ffffff", .9, 0, .3))
        sph((x + r * .7, .1, Z + 2.5 + i * .38), r * .65, mat("#ffffff", .9, 0, .3))
    for n, (x, c) in enumerate(((1.0, BL), (3.35, GR), (5.7, "#a86be8"))):
        with at(x, 0, Z):
            box((0, 0, .42), (2.05, 1.05, .16), BK, .05)
            box((0, 0, .82), (1.95, 1.2, .72), c, .08)
            box((0, 0, 1.18), (2.06, 1.32, .12), Y, .04)
            box((-1.12, 0, .4), (.4, .14, .1), BK, .03)
            for wx in (-.62, .62):
                for s in (-1, 1):
                    cyl((wx, s * .56, .28), .28, .15, "#ffffff", (90, 0, 0))
                    cyl((wx, s * .64, .28), .11, .08, RD, (90, 0, 0))
            star((0, -.62, .82), .24, "#ffffff", .06)
            q = random.Random(n)
            if n == 0:      # apples
                for k in range(26):
                    p = (q.uniform(-.8, .8), q.uniform(-.45, .45))
                    sph((*p, 1.24 + .38 * (1 - abs(p[0])) + q.uniform(0, .08)), .19, q.choice([RD, "#8fd14a", "#ff6a4d"]), seg=22)
            elif n == 1:    # animals
                for a, col in ((-.5, "#ffb347"), (.48, "#ffffff")):
                    sph((a, -.1, 1.45), (.36, .3, .42), col)
                    sph((a, -.3, 1.92), (.36, .32, .33), col)
                    for s in (-1, 1):
                        if a < 0:
                            cyl((a + s * .22, -.28, 2.24), .12, .24, col, (0, s * 14, 0), r2=.01)
                        else:
                            sph((a + s * .14, -.26, 2.42), (.09, .07, .3), col, (0, s * 9, 0))
                        eye((a + s * .13, -.58, 1.97), .055, white=False)
                    sph((a, -.62, 1.87), (.05, .03, .035), "#ff7d95", seg=14)
                    smile((a, -.6, 1.82), .07, .012)
            else:
                for k in range(8):
                    box((q.uniform(-.7, .7), q.uniform(-.35, .35), 1.4 + .1 * k * .5), (.42,) * 3, q.choice([RD, Y, BL, GR]), .05, (0, 0, q.uniform(0, 90)))
    # meadow: trees, houses, cow, flowers
    for x, y, s, f, sd in ((-4.6, 3.0, 1.35, "#ff5f4d", 1), (-3.2, 5.5, 1.2, None, 2), (4.6, 4.4, 1.5, None, 3), (-5.3, 7, 1.5, None, 5), (2.9, 7.6, 1.3, "#ffd54a", 7)):
        tree((x, y, 0), s, ["#4fb65a", "#6cc64f", "#3da45a"][sd % 3], fruit=f, seed=sd)
    for x, y in ((-1.9, 8.5), (-.9, 9.6), (5.6, 8.5), (3.9, 10.5)):
        pine((x, y, 0), 1.35)
    with at(-3.35, -2.6, 0, rz=14, s=.95):
        sph((0, 0, .85), (.85, .5, .52), "#ffffff")
        for x, y, z, r in ((.3, -.42, 1.0, .27), (-.35, -.42, .75, .2), (.55, -.3, .62, .16), (.05, -.2, 1.3, .24)):
            sph((x, y, z), (r, .12, r * .8), "#4a3d3a")
        for x in (-.5, .5):
            for y in (-.22, .22):
                cyl((x, y, .25), .12, .52, "#ffffff")
                cyl((x, y, .07), .13, .14, "#4a3d3a")
        sph((-.95, -.2, 1.25), (.36, .34, .36), "#ffffff")
        sph((-1.1, -.42, 1.08), (.26, .24, .2), "#ffb7c5")
        for s in (-1, 1):
            eye((-1.02 + s * .15, -.5, 1.36), .07, white=False)
            sph((-1.1 + s * .09, -.64, 1.12), .03, "#c76b80", seg=12)
            sph((-.95 + s * .4, -.15, 1.38), (.2, .08, .1), "#4a3d3a", (0, s * 15, 0))
            cyl((-.95 + s * .17, -.15, 1.62), .06, .2, "#fff0cf", (0, s * 15, 0), r2=.02)
        tube([(.8, 0, 1.0), (1.1, 0, .8), (1.05, 0, .45)], .04, "#ffffff")
    with at(2.55, -4.1, 0, rz=-24, s=.8):
        box((0, 0, .8), (1.9, 1.5, 1.6), "#fff1d6", .06)
        for s in (-1, 1):
            box((s * .58, 0, 1.98), (1.5, 1.95, .16), "#ef4136", .05, (0, s * 42, 0))
        box((-.35, -.76, .5), (.5, .08, 1), "#2f86e8", .05)
        box((.45, -.76, .95), (.5, .08, .5), mat("#ffe9a0", .1, 1, .6), .04)
        box((.45, -.8, .95), (.05, .06, .5), "#ffffff", 0)
        box((.45, -.8, .95), (.5, .06, .05), "#ffffff", 0)
        box((.55, .3, 2.5), (.28, .28, .7), "#c96f4a", .04)
        heart((0, -.8, 1.9), .2, "#ff9db0", .08)
    dry = lambda x, y: not (-2.1 < x < 2.7) and abs(y) > 1.6
    scatter(70, (-6.5, 6.5), (-6.5, 9), lambda p, q: flower(p, q.choice(["#ff6fa3", "#ffffff", "#ffe066", "#a573f0", "#ff9f40"]), q.uniform(.9, 1.4)), seed=4, keep=lambda x, y: dry(x, y) and math.hypot(x + 3.7, y + 3.2) > 1.2 and math.hypot(x - 2.6, y + 4.1) > 1.5)
    scatter(110, (-7, 7), (-6.8, 9), lambda p, q: grass(p, q.uniform(.8, 1.4), q.choice(["#46a94f", "#8fdc6c", "#5cbb52"])), seed=5, keep=lambda x, y: dry(x, y) and math.hypot(x - 2.6, y + 4.1) > 1.5)
    scatter(12, (-2.3, 2.9), (-6.5, -1.6), lambda p, q: rock(p, q.uniform(.15, .32), "#aeb3c2", int(q.random() * 99)), seed=6, keep=lambda x, y: abs(x - .2) > 1.45)
    for x, y, c in ((.35, -3.6, "#ffd54a"), (.95, -4.5, "#ffd54a"), (-.35, -4.0, "#ffffff")):
        with at(x, y, .1, s=.8):
            sph((0, 0, .15), (.36, .24, .2), c)
            sph((-.24, -.03, .42), .18, c)
            sph((-.44, -.05, .4), (.12, .1, .05), "#ff8a2a")
            eye((-.3, -.18, .47), .035, white=False)
    cloud((-3.9, 18, 10.5), 1.6, seed=3)
    cloud((3.4, 20, 11.6), 1.7, seed=9)
    cloud((.2, 22, 14.6), 1.4, seed=12)


# ============================ 7. BALLOONS ============================
def balloon(p, cols, s=1, seed=0, rider=None, face=False):
    with at(*p, s=s, rz=seed * 37):
        prof = [(.34, -1.75), (.62, -1.35), (1.2, -.55), (1.52, .3), (1.42, 1.05), (.95, 1.62), (.4, 1.84), (0, 1.88)]
        n = 12
        o = lathe(prof, lambda z: cols[0], n=96)
        o.data.materials.clear()
        for c in cols:
            o.data.materials.append(_m(c))
        for f in o.data.polygons:
            a = math.atan2(f.center.y, f.center.x)
            f.material_index = int((a + math.pi) / (2 * math.pi) * n) % len(cols)
        for k in range(n):
            a = 2 * math.pi * k / n - math.pi
            tube([((q + .012) * math.cos(a), (q + .012) * math.sin(a), z) for q, z in prof], .025, "#ffffff")
        for k in range(4):
            a = math.pi / 4 + k * math.pi / 2
            tube([(.3 * math.cos(a), .3 * math.sin(a), -1.75), (.33 * math.cos(a), .33 * math.sin(a), -2.55)], .02, "#6b4a30")
        tor((0, 0, -1.76), .34, .05, "#ffffff")
        with at(0, 0, 0, rz=-seed * 37):
            box((0, 0, -2.85), (.72, .72, .58), "#c98d4e", .1)
            for z in (-3.02, -2.85, -2.68):
                box((0, 0, z), (.75, .75, .04), "#a86f38", .02)
            box((0, 0, -2.55), (.82, .82, .1), "#8a5a30", .05)
            for t in (-1, 1):
                sph((t * .42, -.25, -2.95), (.09, .09, .13), "#e6c98a", seg=18)
            if rider:
                sph((0, -.1, -2.28), (.25, .22, .24), rider)
                for t in (-1, 1):
                    if rider == "#ffffff":
                        sph((t * .1, -.08, -1.95), (.06, .05, .2), rider, (0, t * 9, 0))
                    elif rider == "#ffb347":
                        cyl((t * .15, -.1, -2.04), .08, .16, rider, (0, t * 14, 0), r2=.01)
                    else:
                        sph((t * .19, -.08, -2.1), .09, rider)
                    eye((t * .1, -.3, -2.25), .042, white=False)
                    sph((t * .3, -.32, -2.5), .08, rider, seg=18)
                sph((0, -.32, -2.33), (.09, .05, .06), "#fff1dc", seg=18)
                sph((0, -.36, -2.31), (.03, .02, .02), INK, seg=12)
            if face:
                for t in (-1, 1):
                    eye((t * .45, -1.4, .55), .24)
                smile((0, -1.56, .12), .34, .045, bow=.06)
                cheeks(.78, -1.32, .2, .15)


@scene
def s_balloons():
    sky("#4a8fe8", "#ffd9b0", "#eadfff", mid="#ffc2d4")
    sun((62, 0, -46), 3.7, "#ffe2b8")
    cam((0, -17, 5.6), (0, 0, 5.0), 47)
    ground("#79c65c", 120, -2.5)
    snow = mat("#ffffff", .7, 0, .1)
    for x, y, h, r, c in ((-9, 34, 12.5, 8, "#8d8fd6"), (.8, 40, 17, 10.5, "#7f86d8"), (11, 35, 13, 8.5, "#9a93dc"), (-3.6, 28, 8, 6, "#a6a0e4"), (6.2, 27, 7.4, 6, "#9792db")):
        with at(x, y, -2.6, rz=x * 20):
            cyl((0, 0, h / 2), r, h, mat(c, .8, 0), r2=.2, v=8, b=.2)
            cyl((0, 0, h * .83), r * .355, h * .36, snow, r2=.24, v=8, b=.15)
    for x, y, r, c in ((-9, 18, 7.5, "#5fb554"), (8, 19, 8.5, "#6cc05a"), (0, 22, 7, "#57aa56"), (-4, 9, 4.5, "#83cf62"), (6, 8, 5, "#79c65c")):
        hill((x, y, -4.4), (r, r * .7, r * .62), c)
    # a lake and a village far below
    poly((.6, 5.2, -2.46), [(2.3 * math.cos(a * .35) * (1 + .15 * math.sin(a * 1.1)), 1.7 * math.sin(a * .35)) for a in range(18)], .05, mat("#49b9f2", .06, 1), (0, 0, 0), b=0)
    q = random.Random(4)
    for x, y, c, rz in ((-2.8, 4.8, "#ef4136", 14), (-1.75, 6.5, "#ffb52e", -18), (3.7, 5.6, "#2f86e8", 20), (-3.7, 6.6, "#a86be8", 0)):
        with at(x, y, -2.5 + (.45 if x < -3 else 0), rz=rz, s=.72):
            box((0, 0, .5), (1.2, 1, 1), "#fff4de", .05)
            for t in (-1, 1):
                box((t * .36, 0, 1.25), (.95, 1.25, .12), c, .04, (0, t * 43, 0))
            box((0, -.52, .33), (.28, .05, .6), "#8a5a38", .03)
    for i in range(24):
        x, y = q.uniform(-6, 6.5), q.uniform(3.5, 12)
        if ((x - .6) / 2.9) ** 2 + ((y - 5.2) / 2.3) ** 2 > 1:
            (pine if i % 2 else tree)((x, y, -2.5 + max(0, (y - 7) * .1)), q.uniform(.55, .85), q.choice(["#3da45a", "#2f8f5b", "#57b85c"]))
    for x, y, c in ((.2, 4.7, "#ffffff"), (1.5, 5.6, "#ffd54a")):   # sailing boats
        with at(x, y, -2.42, s=.5):
            sph((0, 0, .12), (.6, .25, .2), "#ef4136")
            poly((.08, 0, .3), [(0, 0), (.6, 0), (0, 1.2)], .04, c, b=.01)
            poly((-.06, 0, .3), [(0, 0), (-.4, 0), (0, .95)], .04, "#ff9db0", b=.01)
    RB = ["#ff4b4b", "#ff9a2e", "#ffd93b", "#4fc960", "#37a3f2", "#9a63e8"]
    balloon((-.35, 0, 5.3), RB, 1.32, 0, "#b9773f", True)
    balloon((-3.6, 5, 9.0), ["#2f86e8", "#ffffff"], 1.02, 2, "#ffffff")
    balloon((3.55, 4, 8.6), ["#ff6fa3", "#ffe066"], 1.12, 3, "#ffb347")
    balloon((3.35, 1.5, 3.55), ["#3fc7b0", "#fff0c2", "#2a9d8f"], .8, 1, "#ffffff")
    balloon((-3.35, 1.2, 3.6), ["#a86be8", "#ffb3d9"], .8, 4, "#ffb347")
    balloon((.6, 13, 12.4), ["#ff8a2a", "#fff3dc"], .95, 5)
    balloon((-5.6, 16, 6.8), ["#ef4136", "#ffd54a"], .8, 6)
    balloon((6.4, 17, 7.4), ["#4fc960", "#ffffff"], .8, 7)
    for i, (x, y, z, s) in enumerate(((-3.8, 10, 11.9, 1.0), (4.3, 11, 12.6, 1.1), (-2.2, 14, 6.4, .8), (2.5, 9, 6.7, .75), (-4.9, 8, 1.6, .7), (5.0, 9, 2.0, .8), (.4, 20, 9.7, 1.2))):
        cloud((x, y, z), s, "#fff6f2", seed=i)
    for x, z in ((-1.85, 8.9), (-1.2, 9.3), (1.7, 9.75), (2.3, 6.35), (-2.5, 5.9)):
        with at(x, 0, z, s=.8):
            tube([(-.32, 0, .16), (-.14, 0, .2), (0, 0, 0), (.14, 0, .2), (.32, 0, .16)], .035, "#4a4a6a")


# ============================ 8. PANDA LANTERNS ============================
def lantern(p, s=1, c="#f0302e", e=.75):
    with at(*p, s=s):
        m = mat(c, .5, .2, e)
        g = mat("#ffcf4a", .25, .5, .25, metal=.4)
        sph((0, 0, 0), (.62, .62, .5), m)
        for k in range(8):
            a = k * math.pi / 8
            tor((0, 0, 0), .56, .014, g, (90, 0, math.degrees(a))).scale = (1.1, .9, 1)
        for z in (-.47, .47):
            cyl((0, 0, z), .27, .12, g)
        cyl((0, 0, .7), .015, .5, "#7a3b1e")
        for k in range(5):
            cyl(((k - 2) * .06, 0, -.78), .022, .5, "#ffcf4a", b=0)
        sph((0, 0, -.57), .09, "#ffcf4a", seg=16)


def panda(kid="#ef4136", girl=False):
    W_, B_ = "#fdfdfd", "#2e2c38"
    sph((0, .1, .85), (.8, .7, .9), W_)
    sph((0, .1, 1.35), (.72, .62, .42), B_)
    sph((0, 0, .95), (.76, .7, .62), kid)
    for k in range(3):
        sph((0, -.68 + .05 * abs(k - 1), .72 + k * .23), .055, "#ffcf4a", seg=16)
    for t in (-1, 1):
        sph((t * .52, -.45, .28), (.32, .5, .3), B_, (0, 0, t * -16))
        sph((t * .56, -.9, .33), (.21, .08, .22), "#ffb7c5")
        sph((t * .74, .1, 2.72), .27, B_)
        sph((t * .36, -.58, 2.2), (.25, .16, .3), B_, (0, t * -24, 0))
        eye((t * .33, -.72, 2.23), .12, white=False)
    sph((0, 0, 2.12), (.95, .8, .78), W_)
    sph((0, -.68, 1.9), (.33, .22, .22), "#ffffff")
    sph((0, -.89, 2.0), (.1, .06, .07), INK)
    smile((0, -.88, 1.87), .14, .024)
    cheeks(.62, -.62, 1.88, .13)
    if girl:
        for t in (-1, 1):
            sph((.42 + t * .17, -.5, 2.78), (.18, .1, .14), "#ff5fa0", (0, t * -20, 0))
        sph((.42, -.55, 2.76), .08, "#ffd54a")


@scene
def s_panda():
    sky("#1b1c5c", "#b0527e", "#a9a6ff", .5, mid="#4b3a94")
    sun((56, 0, -30), 1.7, "#cfd4ff", 5)
    cam((0, -15, 4.5), (0, 0, 3.7), 48)
    ground("#c9875b")
    # paving
    for i in range(-7, 8):
        for j in range(-5, 9):
            box((i * 1.02 + (.5 if j % 2 else 0), j * 1.02, .02), (.98, .98, .08), ["#d99a68", "#cf8d5e", "#e0a675"][(i * 7 + j * 5) % 3], .04)
    lamp((-2.2, -3.2, 4.2), 330, "#ffb35c", 1)
    lamp((2.6, -3, 4.4), 330, "#ffb35c", 1)
    lamp((0, 3.4, 3.2), 260, "#ff8a4c", 1)
    # moon
    sph((-2.3, 26, 14.6), 2.2, mat("#fff3c4", .9, 0, 1.15), seg=64)
    q = random.Random(2)
    for i in range(80):
        sph((q.uniform(-12, 12), 28, q.uniform(6, 21)), q.uniform(.04, .1), mat("#fff3d0", emit=5), seg=8)
    # pagoda gate
    RD, GO, GN = "#d3302c", mat("#ffc53d", .3, .5, .12, metal=.3), "#2f9c84"
    for t in (-1, 1):
        for x in (2.9, 1.75):
            cyl((t * x, 4.2, 2.3), .24, 4.6, RD)
            cyl((t * x, 4.2, .2), .36, .4, "#e6d3bb")
            tor((t * x, 4.2, 4.3), .26, .06, GO)
    box((0, 4.2, 4.35), (6.9, .5, .4), RD, .08)
    box((0, 4.2, 3.75), (6.4, .3, .22), GN, .05)
    for i in range(-4, 5):
        cyl((i * .72, 3.9, 4.35), .12, .06, GO, (90, 0, 0))

    def roof(z, w, d, h):
        for t in (-1, 1):                      # curved eaves, front and back
            for k in range(int(w * 5) + 1):
                x = -w / 2 + k * w / int(w * 5)
                u = abs(x) / (w / 2)
                up = .55 * u ** 5
                tube([(x * .82, 4.2, z + h), (x * .92, 4.2 + t * d * .45, z + h * .42 + up * .3), (x, 4.2 + t * d, z + up)], .1, GN)
        box((0, 4.2, z + h + .05), (w * .84, .28, .26), GO, .08)
        for t in (-1, 1):
            sph((t * w * .42, 4.2, z + h + .28), (.2, .16, .3), GO)
    roof(4.65, 8.2, 1.5, 1.0)
    box((0, 4.2, 6.0), (4.2, 1.1, .9), RD, .06)
    box((0, 3.62, 6.0), (2.5, .1, .66), "#23407a", .05)
    for i, c in enumerate(("#ffd54a", "#ff8fae", "#ffd54a")):
        star((-.75 + i * .75, 3.52, 6.0), .24, c, .06)
    roof(6.45, 5.6, 1.25, .95)
    sph((0, 4.2, 7.85), .22, GO)
    # the town beyond the gate, its windows lit
    for i, x in enumerate((-7.2, -4.6, -2.2, 0, 2.2, 4.6, 7.2)):
        h = (2.6, 3.3, 2.4, 2.9, 2.4, 3.4, 2.7)[i]
        box((x, 11, h / 2), (2.1, 2, h), ["#7a4a7e", "#8a4a5e", "#6a4a8e"][i % 3], .05)
        for t in (-1, 1):
            box((x + t * .62, 11, h + .35), (1.6, 2.5, .16), "#35486e", .05, (0, t * 30, 0))
            box((x + t * .45, 9.96, h * .55), (.5, .08, .62), mat("#ffd27a", .4, 0, 2.2), .04)
        lantern((x + 1.15, 9.6, 2.1), .5, "#ff5a3a", 1.5)
    # strings of lanterns
    for y, z, n, sg, w in ((0.6, 7.25, 5, .75, 3.9), (-1.2, 8.6, 4, .6, 3.6)):
        pts = [(-w - .8 + (2 * w + 1.6) * k / 8, y, z + .95 - sg * (1 - ((k - 4) / 4) ** 2)) for k in range(9)]
        tube(pts, .025, "#5a3a2a")
        for k in range(n):
            x = -w + 2 * w * k / (n - 1)
            lantern((x, y, z - sg * (1 - (x / (w + .8)) ** 2)), .82, ["#f0302e", "#ff8a1f", "#f0302e", "#ffb52e", "#f0302e"][k % 5])
    # pandas
    with at(-1.35, -1.3, 0, rz=8, s=1.02):
        panda("#ef4136")
        tube([(-.62, -.2, 1.35), (-1.0, -.55, 1.3), (-1.08, -.72, 1.7)], .2, "#2e2c38")
        tube([(-1.08, -.75, 1.35), (-1.12, -.8, 2.75)], .035, "#8a5a38")
        lantern((-1.12, -.85, 2.32), .52, "#ffb52e", 1.4)
        tube([(.62, -.2, 1.35), (.8, -.7, 1.15), (.45, -.85, 1.05)], .2, "#2e2c38")
    with at(1.45, -1.05, 0, rz=-9, s=.9):
        panda("#2fae8f", True)
        for t in (-1, 1):
            tube([(t * .62, -.2, 1.35), (t * .72, -.7, 1.1), (t * .3, -.9, 1.1)], .2, "#2e2c38")
        # a bowl of tangyuan
        lathe([(.2, 0), (.42, .12), (.5, .36)], lambda z: "#3f86e0", (0, -1.05, 1.02))
        for k in range(6):
            a = k * 1.05
            sph((.24 * math.cos(a), -1.05 + .24 * math.sin(a), 1.38), .15, "#fffaf0", seg=20)
        sph((0, -1.05, 1.45), .15, "#ffc7d8", seg=20)
    # a little lion-dance head
    with at(3.35, -.4, 0, rz=-26, s=.82):
        O = "#ff8a1f"
        sph((0, .5, .9), (.75, 1.0, .72), O)
        sph((0, 0, 1.7), (.98, .82, .82), O)
        for k in range(16):
            a = k * .3927
            sph((1.0 * math.cos(a), .12, 1.7 + .86 * math.sin(a)), .2, "#fff3dc", seg=18)
        for t in (-1, 1):
            eye((t * .36, -.72, 1.95), .27)
            tube([(t * .12, -.95, 2.3), (t * .4, -.88, 2.45), (t * .68, -.7, 2.3)], .075, "#fff3dc")
            sph((t * .62, -.66, 1.5), .17, "#ff5f91")
            sph((t * .42, -.2, .22), (.24, .34, .22), "#fff3dc")
        sph((0, -.88, 1.62), (.24, .2, .18), "#e33d3a")
        sph((0, -.72, 1.25), (.55, .3, .18), "#e33d3a")
        for k in range(4):
            box((-.24 + k * .16, -1.0, 1.33), (.12, .06, .14), "#ffffff", .02)
        cyl((0, -.35, 2.6), .1, .5, GO, (-14, 0, 0), r2=.03)
        star((0, -.84, 2.42), .2, GO, .07)
    # drum
    with at(-3.45, -.9, 0, rz=18):
        cyl((0, 0, .75), .72, .85, RD, b=.15)
        for z in (.36, 1.15):
            tor((0, 0, z), .72, .07, GO)
        cyl((0, 0, 1.2), .64, .06, "#fff0d6")
        for k in range(14):
            a = k * .4488
            sph((.76 * math.cos(a), .76 * math.sin(a), .98), .05, GO, seg=12)
        for t in (-1, 1):
            tube([(t * .5, -.4, 1.36), (t * -.25, .15, 1.42)], .045, "#c98d4e")
            sph((t * -.28, .17, 1.42), .1, "#ffffff", seg=16)
            cyl((t * .45, 0, .16), .08, .32, "#8a5a38")
    # treats on a low table, gold ingots, bamboo, plum blossom
    with at(.1, -3.1, 0):
        box((0, 0, .52), (1.9, .9, .12), "#a8522e", .05)
        for a in (-.8, .8):
            for b in (-.32, .32):
                cyl((a, b, .24), .06, .48, "#a8522e")
        for k in range(6):
            sph(((-.5, -.28, -.06, -.39, -.17, -.28)[k], -.05, (.72, .72, .72, .91, .91, 1.1)[k]), .14, "#ff9a2e", seg=20)
        for k in range(3):
            sph((.3 + k * .26, .05 - .14 * (k == 1), .68), (.15, .15, .12), "#fff6e6", seg=20)
            sph((.3 + k * .26, .05 - .14 * (k == 1), .79), .035, "#ef4136", seg=12)
    for x, y in ((-2.35, -3.35), (2.35, -3.2), (2.85, -2.75)):
        with at(x, y, .12, rz=x * 20, s=.9):
            sph((0, 0, .1), (.4, .2, .16), GO)
            sph((0, 0, .24), (.2, .17, .17), GO)
            for t in (-1, 1):
                sph((t * .33, 0, .2), (.14, .15, .17), GO)
    for x, y, h in ((-4.5, 2.2, 6.2), (-4.0, 2.7, 5.2), (-5.0, 1.6, 4.6), (4.55, 2.4, 6.0), (4.05, 2.9, 5.0), (5.0, 1.8, 4.6)):
        for k in range(int(h / .8)):
            cyl((x, y, k * .8 + .4), .13, .76, "#5fbf5a", b=.04)
            tor((x, y, k * .8 + .8), .13, .03, "#3f9b4a")
        for k in range(9):
            a, z = q.uniform(0, 6.28), h * q.uniform(.5, 1)
            sph((x + .38 * math.cos(a), y + .38 * math.sin(a), z), (.38, .1, .04), "#4bb04f", (0, 24, math.degrees(a)), seg=16)
    for sx in (-1, 1):
        with at(sx * 4.4, -2.6, 0):
            pts = [(0, 0, 0), (-sx * .15, 0, 1.0), (sx * .2, 0, 1.9), (-sx * .45, 0, 2.7), (-sx * 1.1, 0, 3.0)]
            tube(pts, .12, "#6b4030", taper=[1.6, 1.2, 1, .8, .4])
            tube([(sx * .1, 0, 1.6), (-sx * .5, -.1, 1.9), (-sx * 1.05, -.1, 1.8)], .07, "#6b4030", taper=[1.2, 1, .5])
            for k in range(22):
                a, b = q.uniform(-1.25, .3), q.uniform(-.25, .25)
                z = 1.75 + 1.35 * q.random()
                with at(-sx * -a, b - .15, z, s=.8):
                    for m in range(5):
                        t = m * 1.257
                        sph((.12 * math.cos(t), 0, .12 * math.sin(t)), (.09, .04, .09), "#ff8fb5", seg=12)
                    sph((0, -.04, 0), .05, "#ffe066", seg=10)
    # fireworks
    for x, z, r, c, k in ((3.1, 12.9, 1.8, "#ffd54a", 22), (.4, 11.4, 1.15, "#ff6fa3", 18), (4.7, 10.2, 1.0, "#7fe3ff", 16), (-4.9, 10.9, 1.0, "#b98cff", 16)):
        for i in range(k):
            a = 2 * math.pi * i / k
            for d, rr in ((.45, .035), (.7, .05), (1, .08)):
                sph((x + r * d * math.cos(a), 22, z + r * d * math.sin(a)), rr, mat(c, emit=4), seg=8)


# ============================ 9. CASTLE ============================
@scene
def s_castle():
    sky("#5fa8f5", "#ffe0ee", "#efe6ff", mid="#b9d4ff")
    sun((50, 0, -40), 3.6, "#fff0d6")
    cam((0, -17, 7.0), (0, 0, 4.15), 48)
    ground("#7ccb5d")
    hill((-9, 16, -2), (8, 6, 6), "#6cbf57")
    hill((9, 17, -2), (9, 6, 6.6), "#84d069")
    ST, S2, RF, R2, GO = "#f4e6f7", "#dccbe8", "#7a5be0", "#ff6f9f", mat("#ffcb45", .25, .5, .1, metal=.4)

    def crenel(x, y, z, r, n=10):
        for k in range(n):
            a = 2 * math.pi * k / n
            box((x + r * math.cos(a), y + r * math.sin(a), z), (.24, .24, .3), ST, .04, (0, 0, math.degrees(a)))

    def tower(x, y, r, h, c, flag, win=2):
        cyl((x, y, h / 2), r, h, ST, r2=r * .94)
        cyl((x, y, .25), r * 1.12, .5, S2)
        cyl((x, y, h + .12), r * 1.16, .34, S2)
        crenel(x, y, h + .42, r * 1.05)
        cyl((x, y, h + 1.35), r * 1.02, 1.95, c, r2=.03)
        tor((x, y, h + .42), r * 1.0, .07, GO)
        cyl((x, y, h + 2.65), .035, .9, "#c98d4e")
        sph((x, y, h + 3.1), .08, GO, seg=16)
        poly((x + .05, y, h + 2.85), [(0, .2), (.75, .02), (0, -.18)], .04, flag, b=.01)
        for k in range(win):
            z = h * (.45 + .32 * k)
            box((x, y - r * .97, z), (.34, .1, .5), "#3b5fa8", .04)
            cyl((x, y - r * .97 - .02, z + .25), .17, .1, "#3b5fa8", (90, 0, 0), b=0)
            tor((x, y - r * .99, z + .25), .2, .045, GO, (90, 0, 0))
        q = random.Random(int(x * 10 + h))
        for k in range(9):
            a, z = q.uniform(3.5, 5.9), q.uniform(.6, h - .3)
            box((x + r * .97 * math.cos(a), y + r * .97 * math.sin(a), z), (.1, .32, .16), S2, .03, (0, 0, math.degrees(a)))
    # keep, walls, towers
    box((0, 5.2, 2.6), (3.6, 2.4, 5.2), ST, .1)
    for i in range(7):
        box((-1.65 + i * .55, 4.05, 5.35), (.3, .3, .36), ST, .04)
    tower(0, 5.6, .95, 7.6, RF, "#ffd54a", 1)
    tower(-1.95, 4.6, .72, 5.7, R2, "#4fc960", 2)
    tower(1.95, 4.6, .72, 5.7, R2, "#37a3f2", 2)
    box((0, 2.6, 1.15), (6.6, .7, 2.3), ST, .08)
    for i in range(13):
        box((-3.18 + i * .53, 2.5, 2.44), (.3, .5, .32), ST, .04)
    tower(-3.45, 2.4, .85, 3.5, RF, "#ef4136", 1)
    tower(3.45, 2.4, .85, 3.5, RF, "#ff8a2a", 1)
    heart((0, 3.95, 4.35), .48, GO, .12)
    for t in (-1, 1):
        box((t * .85, 3.98, 3.45), (.42, .1, .7), "#3b5fa8", .05)
        cyl((t * .85, 3.96, 3.8), .21, .1, "#3b5fa8", (90, 0, 0), b=0)
    # gate and drawbridge
    box((0, 2.2, .95), (1.7, .2, 1.9), S2, .06)
    cyl((0, 2.2, 1.9), .85, .2, S2, (90, 0, 0))
    box((0, 2.1, .85), (1.25, .16, 1.7), "#6b3f22", .03)
    cyl((0, 2.08, 1.7), .625, .16, "#6b3f22", (90, 0, 0), b=0)
    for k in range(4):
        box((-.42 + k * .28, 2.0, 1.0), (.05, .05, 2.2), "#4a4a5a", .01)
    for k in range(3):
        box((0, 2.0, .5 + k * .6), (1.2, .05, .05), "#4a4a5a", .01)
    moat = mat("#45b8f0", .07, 1)
    poly((0, 1.0, .03), [(-9, -.75), (9, -.75), (9, .8), (-9, .8)], .05, moat, (0, 0, 0), b=0)
    for k in range(7):
        box((0, .1 + k * .3, .16), (1.6, .27, .1), "#a86f3f" if k % 2 else "#94602f", .03)
    for t in (-1, 1):
        tube([(t * .72, 1.98, 1.95), (t * .72, 1.0, 1.0), (t * .72, .15, .22)], .035, "#5a5a6a")
    # path
    for k in range(26):
        q = random.Random(k)
        y = -.35 - k * .27
        cyl((.35 * math.sin(k * .45) + (-.36 if k % 2 else .36) + q.uniform(-.08, .08), y, .01 + .004 * k), q.uniform(.24, .33), .1, q.choice(["#ecdcc4", "#dfcdb2", "#f5e9d6"]), v=9)
    # the dragon, a friend
    with at(-2.55, -1.15, 0, rz=16, s=1.02):
        c = "#4fcf86"
        dino(c, "#fff3b8", "#ff7fa8")
        for t in (-1, 1):
            poly((t * .7, .75, 1.75), [(0, 0), (t * .55, 1.35), (t * 1.55, 1.2), (t * 1.2, .7), (t * 1.55, .3), (t * .95, .15), (t * .95, -.25), (t * .45, -.05)][::t], .1, "#ff9fc0", (90, 0, t * 14), b=.03)
            cyl((t * .42, .1, 3.75), .13, .5, "#ffe9b0", (-14, t * 16, 0), r2=.03)
    # a knight and a princess
    with at(1.35, -1.75, 0, rz=-12, s=.92):
        SV = mat("#cfd6e4", .22, .5, metal=.75)
        cyl((0, 0, .75), .36, .8, SV, r2=.3)
        sph((0, -.05, 1.62), .46, "#ffd9b8")
        sph((0, .05, 1.76), (.52, .5, .44), SV)
        tor((0, -.03, 1.66), .47, .05, GO, (8, 0, 0))
        tube([(0, .1, 2.15), (0, .35, 2.5), (0, .75, 2.3)], .13, "#ef4136", taper=[.7, 1.2, .5])
        for t in (-1, 1):
            eye((t * .16, -.48, 1.55), .075, white=False)
            cyl((t * .17, 0, .2), .15, .4, SV)
            sph((t * .17, -.1, .08), (.17, .25, .11), SV)
        smile((0, -.51, 1.42), .1, .02)
        cheeks(.27, -.42, 1.43, .07)
        tube([(.32, 0, 1.05), (.6, -.2, .95), (.66, -.35, 1.15)], .11, SV)
        box((.68, -.4, 1.75), (.1, .05, 1.1), mat("#eef3ff", .1, 1, metal=.6), .02)
        box((.68, -.4, 1.2), (.4, .1, .09), GO, .03)
        poly((-.5, -.4, .85), [(-.36, .4), (.36, .4), (.34, -.05), (0, -.5), (-.34, -.05)], .1, "#2f86e8", b=.03)
        star((-.5, -.48, .9), .22, "#ffd54a", .06)
        tube([(-.32, 0, 1.05), (-.5, -.2, .9)], .11, SV)
    with at(2.75, -1.0, 0, rz=-18, s=.92):
        lathe([(.72, 0), (.66, .2), (.42, .75), (.27, 1.12), (.2, 1.25)], lambda z: "#ff8fc0" if z > .16 else "#ffd3e6")
        sph((0, -.02, 1.62), .44, "#f0bf95")
        sph((0, .1, 1.7), (.5, .47, .46), "#6b3a22")
        for t in (-1, 1):
            sph((t * .42, .12, 1.2), (.15, .15, .4), "#6b3a22")
            eye((t * .15, -.43, 1.6), .07, white=False)
            tube([(t * .22, 0, 1.12), (t * .5, -.2, .95), (t * (.62 if t > 0 else .4), -.4, 1.2 if t > 0 else .9)], .08, "#f0bf95")
        smile((0, -.45, 1.47), .1, .02)
        cheeks(.26, -.37, 1.49, .07)
        cyl((0, .02, 2.12), .24, .14, GO)
        for k in range(7):
            a = k * .8976
            cyl((.23 * math.cos(a), .02 + .23 * math.sin(a), 2.26), .06, .2, GO, r2=.005, b=0)
    # swan, trees, unicorn-coloured flowers, rainbow
    for x, f in ((-4.1, 1), (4.0, -1)):
        with at(x, .85, .1, s=.8):
            sph((0, 0, .2), (.5, .3, .26), "#ffffff")
            tube([(-.38 * -f, 0, .25), (.62 * f, 0, .5), (.42 * f, 0, .85), (.62 * f, -.02, .98)], .09, "#ffffff")
            sph((.62 * f, -.02, 1.0), .13, "#ffffff", seg=20)
            cyl((.8 * f, -.02, .97), .05, .2, "#ff8a2a", (0, 90 * f, 0), r2=.01)
            sph((-.35 * f, 0, .4), (.3, .2, .16), "#ffffff", (0, 24 * f, 0))
    for i, c in enumerate(("#ff5a5a", "#ff9f40", "#ffe04a", "#5fd06a", "#4aa8f5", "#9a6be8")):
        tor((1.2, 24, .5), 11.4 - i * .5, .27, mat(c, .9, 0, .55, alpha=.75), (90, 0, 0))
    for x, y, s, f, sd in ((-5.2, 5, 1.5, "#ff6f9f", 1), (5.3, 5.4, 1.6, "#ffd54a", 2), (-4.6, 8.5, 1.7, None, 3), (4.6, 9, 1.7, None, 4)):
        tree((x, y, 0), s, ["#58bd5f", "#46ad58", "#6cc65a"][sd % 3], fruit=f, seed=sd)
    for t in (-1, 1):
        for k in range(3):
            with at(t * (1.55 + k * .75), 1.88, 0):
                sph((0, 0, .26), (.36, .3, .32), "#3fa853")
                for j in range(6):
                    a = j * 1.05
                    sph((.27 * math.cos(a), -.18 + .08 * math.sin(a), .3 + .18 * math.sin(a * 2)), .07, ["#ff6fa3", "#ffffff", "#ffe066"][j % 3], seg=12)
    ok = lambda x, y: y < -.1 and abs(x - .35 * math.sin((-.35 - y) * 1.67)) > 1.05 and math.hypot(x + 2.55, y + 1.1) > 1.75 and math.hypot(x - 1.35, y + 1.75) > .85 and math.hypot(x - 2.75, y + 1) > .9
    scatter(54, (-5.2, 5.2), (-5.2, 0), lambda p, q: flower(p, q.choice(["#ff6fa3", "#ffffff", "#ffe066", "#a573f0", "#7fc8ff"]), q.uniform(.9, 1.3)), seed=4, keep=ok)
    scatter(90, (-5.5, 5.5), (-5.4, 0), lambda p, q: grass(p, q.uniform(.8, 1.3), q.choice(["#46a94f", "#8fdc6c", "#5cbb52"])), seed=5, keep=ok)
    scatter(5, (-5, 5), (-5, -2.6), lambda p, q: shroom(p, q.uniform(.7, 1), q.choice(["#f0483e", "#a86be8", "#ff9f40"])), seed=16, keep=ok)
    for i, (x, y, z, s) in enumerate(((-3.7, 18, 13.2, 1.5), (4.6, 19, 14.4, 1.3), (-5.4, 16, 8.7, 1.1), (5.6, 17, 9.0, 1.1))):
        cloud((x, y, z), s, "#fffafd", seed=i + 4)


# ============================ 10. BUSY TOWN ============================
def car(p, c, rz=0, s=1, kind="car", c2="#ffffff"):
    gl = mat("#a9e2ff", .06, 1)
    with at(*p, rz=rz, s=s):
        L_ = {"car": 1.9, "taxi": 1.9, "van": 2.2, "bus": 3.6, "fire": 3.6, "police": 1.9, "ice": 2.4}[kind]
        for x in (-L_ * .31, L_ * .31):
            for t in (-1, 1):
                cyl((x, t * .5, .26), .26, .2, "#2d2c38", (90, 0, 0))
                cyl((x, t * .61, .26), .13, .05, "#e6e9f0", (90, 0, 0))
        if kind in ("car", "taxi", "police"):
            box((0, 0, .5), (L_, 1.0, .46), c, .15)
            box((.08, 0, .9), (1.05, .88, .46), c2 if kind == "police" else c, .16)
            box((.08, 0, .91), (.8, .92, .3), gl, .06)
            box((.08, 0, .91), (1.08, .7, .28), gl, .06)
            if kind == "taxi":
                box((.08, 0, 1.2), (.4, .25, .16), "#ffffff", .04)
                for k in range(8):
                    box((-.8 + k * .22, -.51, .5), (.11, .02, .1), INK, 0)
            if kind == "police":
                for t in (-1, 1):
                    cyl((.08, t * .2, 1.2), .1, .14, mat("#ff3b3b" if t > 0 else "#3b7bff", .1, 1, 2))
        else:
            hh = {"van": 1.1, "bus": 1.25, "fire": 1.0, "ice": 1.25}[kind]
            box((0, 0, .3 + hh / 2), (L_, 1.06, hh), c, .13)
            n = {"van": 2, "bus": 5, "fire": 2, "ice": 1}[kind]
            for k in range(n):
                x = -L_ / 2 + .42 + k * (.62 if kind != "fire" else .55)
                for t in (-1, 1):
                    box((x, t * .53, .3 + hh * .68), (.46, .05, .4), gl, .05)
            box((-L_ / 2, 0, .3 + hh * .68), (.06, .84, .42), gl, .05)
            if kind == "bus":
                box((0, 0, .72), (L_ + .02, 1.09, .1), c2, .02)
            if kind == "ice":
                box((.45, -.54, .3 + hh * .62), (.95, .06, .5), "#fff6e0", .03)
                for k in range(5):
                    box((.05 + k * .2, -.68, .3 + hh * .92), (.2, .34, .05), "#ff6fa3" if k % 2 else "#ffffff", .02, (28, 0, 0))
                cyl((.1, 0, 1.85), .28, .62, "#e0a35a", (180, 0, 0), r2=.05)
                sph((.1, 0, 2.2), .32, "#ff9fc4")
                sph((.1, 0, 2.52), .22, "#fff3dc")
                sph((.1, 0, 2.76), .08, "#ef4136")
            if kind == "fire":
                box((.5, 0, 1.42), (2.6, .2, .1), "#e6e9f0", .02)
                for t in (-1, 1):
                    tube([(-.9, t * .2, 1.5), (2.0, t * .2, 1.78)], .05, "#e6e9f0")
                for k in range(9):
                    x = -.75 + k * .32
                    box((x, 0, 1.52 + (x + .9) * .097), (.06, .4, .06), "#e6e9f0", .01)
                box((.75, -.54, .72), (1.9, .05, .42), "#c9ced9", .04)
                for k in range(3):
                    cyl((.2 + k * .55, -.57, .72), .16, .05, "#ffd54a", (90, 0, 0))
                for t in (-1, 1):
                    cyl((-1.3, t * .28, 1.42), .12, .2, mat("#3b7bff", .1, 1, 2.4))
        for t in (-1, 1):
            sph((-L_ / 2 - .01, t * .32, .52), (.05, .11, .11), mat("#fff8d8", .1, 1, 1.2), seg=18)
        box((-L_ / 2 - .02, 0, .3), (.1, .9, .12), "#d9dde6", .04)


def person(p, shirt, hair, skin="#f3c39b", s=1, rz=0, pants="#3b5fa8", wave=False):
    with at(*p, rz=rz, s=s):
        for t in (-1, 1):
            cyl((t * .1, 0, .2), .09, .42, pants)
            sph((t * .1, -.05, .04), (.1, .15, .07), "#3a3a48", seg=16)
        cyl((0, 0, .6), .21, .5, shirt, r2=.16, b=.08)
        sph((0, 0, 1.05), .27, skin, seg=28)
        sph((0, .05, 1.12), (.29, .28, .26), hair, seg=28)
        for t in (-1, 1):
            eye((t * .09, -.25, 1.04), .038, white=False)
            up = wave and t > 0
            tube([(t * .18, 0, .76), (t * .32, -.05, .8 if up else .6), (t * .36, -.08, 1.05 if up else .46)], .06, skin)
        smile((0, -.265, .96), .06, .012)


@scene
def s_town():
    sky("#3d9df2", "#ffeccf", mid="#a6dcff")
    sun((46, 0, -42), 3.5, "#fff0d6")
    cam((-4.6, -21.5, 12.4), (.15, 0, 4.15), 53)
    ground("#86cf66", 160)
    q = random.Random(6)
    for x, y, r, c in ((-14, 34, 13, "#74c25a"), (4, 38, 16, "#83cc64"), (18, 33, 12, "#6cba55")):
        hill((x, y, -5), (r, 8, r * .8), c)
    for i in range(44):
        x, y = q.uniform(-14, 15), q.uniform(16, 26)
        tree((x, y, 0), q.uniform(.9, 1.4), q.choice(["#4fb65a", "#6cc64f", "#3da45a"]), seed=i)
    RDC, WK = mat("#5a5f72", .85, 0), "#e6dfd2"
    for y, w in ((-3.4, 3.0), (3.8, 2.6)):
        box((0, y, .02), (40, w, .08), RDC, .01)
        for t in (-1, 1):
            box((0, y + t * (w / 2 + .3), .06), (40, .6, .16), WK, .03)
        for k in range(24):
            box((-12 + k * 1.05, y, .07), (.55, .09, .03), "#ffffff", 0)
    box((-.75, 0, .03), (2.4, 40, .08), RDC, .01)
    for y0 in (-1.55, -5.25, 2.15, 5.45):
        for k in range(6):
            box((-1.7 + k * .38, y0, .08), (.2, .62, .03), "#ffffff", 0)
    gl = mat("#9ad9ff", .06, 1)

    def shop(x, y, w, d, h, wall, roof_, aw, sign=None, rows=2, flat=True, rz=0):
        with at(x, y, 0, rz=rz):
            box((0, 0, h / 2), (w, d, h), wall, .07)
            if flat:
                box((0, 0, h + .06), (w + .22, d + .22, .2), roof_, .06)
            else:
                for t in (-1, 1):
                    box((t * w * .27, 0, h + w * .22), (w * .72, d + .3, .15), roof_, .05, (0, t * 41, 0))
                poly((0, 0, h), [(-w / 2, 0), (w / 2, 0), (0, w * .47)], d * .98, wall, b=.02)
            f = -d / 2 - .02
            box((-w * .22, f, .48), (.46, .06, .92), "#7a4a30", .04)
            sph((-w * .22 + .15, f - .05, .46), .035, "#ffd54a", seg=10)
            box((w * .19, f, .62), (w * .46, .06, .62), gl, .04)
            n = max(4, int(w / .28))
            for k in range(n):
                box((-w / 2 + (k + .5) * w / n, f - .24, 1.17), (w / n * .98, .55, .06), aw if k % 2 else "#ffffff", .02, (26, 0, 0))
            for r in range(rows):
                for k in range(3):
                    zx = -w * .32 + k * w * .32
                    z = 1.75 + r * .82
                    if z + .3 < h:
                        box((zx, f, z), (.42, .06, .5), gl, .04)
                        box((zx, f - .03, z - .3), (.52, .12, .07), "#ffffff", .02)
                        box((-w / 2 - .02, (k - 1) * d * .3, z), (.06, .38, .48), gl, .04)
            if sign:
                sign(f)
    pizza = lambda f: (cyl((0, f - .12, 3.15), .52, .12, "#e8a94a", (90, 0, 0)), cyl((0, f - .17, 3.15), .43, .08, "#ffd76a", (90, 0, 0)), [cyl((.25 * math.cos(a), f - .22, 3.15 + .25 * math.sin(a)), .085, .05, "#e0392f", (90, 0, 0)) for a in (0, 1.25, 2.5, 3.75, 5)])
    cake = lambda f: (cyl((0, f - .2, 3.0), .42, .4, "#ff9fc4"), cyl((0, f - .2, 3.32), .28, .3, "#ffffff"), sph((0, f - .2, 3.56), .11, "#ef4136"))
    book = lambda f: [box((t * .3, f - .15, 2.95), (.62, .08, .74), "#fffdf4", .03, (0, 0, t * 20)) for t in (-1, 1)] + [box((0, f - .1, 2.95), (1.3, .06, .84), "#2f86e8", .04)]
    # back row
    shop(-6.7, 7.9, 2.5, 2, 4.6, "#ffb59a", "#d95f4a", "#ef4136", rows=4)
    shop(-3.6, 8.0, 2.6, 2, 3.5, "#a5e0d0", "#2f9c84", "#2fae8f", book, 1)
    shop(2.1, 8.0, 2.3, 2, 5.4, "#ffe08a", "#e8963a", "#ff9f40", rows=5)
    shop(4.8, 8.0, 2.5, 2, 3.4, "#c9b5f2", "#7a5be0", "#9a6be8", None, 1, False)
    shop(7.7, 8.2, 2.5, 2, 5.0, "#ffc2d6", "#d9527f", "#ff6fa3", rows=4)
    for x, y, h, c in ((-5.4, 12, 7.2, "#8fb4ea"), (-1.0, 14, 9.2, "#a9c6f2"), (3.8, 13, 8.0, "#7fa3e0"), (8, 14, 7.4, "#9dbcee"), (-9, 13, 6.2, "#a9c6f2"), (1.3, 17, 7.0, "#b7a9ee"), (6.0, 18, 9.0, "#8fb4ea"), (-3.4, 18, 8.0, "#b7a9ee")):
        box((x, y, h / 2), (2.4, 2.2, h), c, .08)
        for r in range(int(h / .85)):
            for k in range(4):
                box((x - .85 + k * .56, y - 1.12, .8 + r * .85), (.34, .05, .48), "#fff3b8" if q.random() < .4 else "#dff2ff", .02)
                box((x - 1.22, y - .75 + k * .5, .8 + r * .85), (.05, .3, .48), "#dff2ff", .02)
    # middle blocks: bakery, pizza, fire station, clock tower, park
    shop(-3.55, .35, 2.7, 2.1, 2.45, "#ffd3e2", "#ff8fb5", "#ff6fa3", cake, 1)
    shop(-6.7, .4, 2.7, 2.1, 2.5, "#fff0cf", "#e8963a", "#4fb65a", pizza, 1)
    with at(2.45, .5, 0):
        box((0, 0, 1.35), (3.0, 2.2, 2.7), "#e8483e", .07)
        box((0, 0, 2.78), (3.25, 2.45, .2), "#ffffff", .06)
        for t in (-1, 1):
            box((t * .7, -1.12, .85), (1.1, .06, 1.6), "#ffffff", .04)
            for k in range(4):
                box((t * .7, -1.16, .3 + k * .38), (1.0, .03, .05), "#c9ced9", .01)
        box((0, -1.13, 2.25), (1.5, .08, .5), "#ffd54a", .05)
        for k in range(3):       # a flame badge
            sph((-.28 + k * .28, -1.2, 2.25 + (.06 if k == 1 else 0)), (.1, .05, .17), "#ff6a1f")
        box((1.1, .3, 3.7), (.9, .9, 1.9), "#e8483e", .06)
        cyl((1.1, .3, 5.05), .8, .9, "#ffffff", r2=.04, v=4)
        cyl((1.1, -.18, 4.05), .3, .08, "#fffdf4", (90, 0, 0))
        tor((1.1, -.2, 4.05), .31, .05, "#ffd54a", (90, 0, 0))
        box((1.1, -.25, 4.14), (.04, .04, .2), INK, 0)
        box((1.18, -.25, 4.05), (.17, .04, .04), INK, 0)
    # park on the right with a fountain, slide, swings
    with at(6.3, .1, 0):
        cyl((0, .4, .14), 1.05, .28, "#e6dfd2")
        cyl((0, .4, .25), .9, .1, mat("#4fc0f5", .05, 1))
        cyl((0, .4, .55), .13, .7, "#e6dfd2")
        cyl((0, .4, .9), .42, .12, "#e6dfd2", r2=.5)
        for k in range(8):
            a = k * .785
            tube([(0, .4, 1.0), (.3 * math.cos(a), .4 + .3 * math.sin(a), 1.4), (.62 * math.cos(a), .4 + .62 * math.sin(a), .35)], .035, mat("#d9f4ff", .05, 1, .3))
    # front: playground and pond, with trees
    with at(3.1, -7.1, 0, rz=12):
        for x in (-.35, .35):
            for y in (-.3, .3):
                cyl((x, y, .8), .05, 1.6, "#ffd54a")
        box((0, 0, 1.0), (.8, .7, .1), "#37a3f2", .03)
        cyl((0, 0, 1.95), .62, .55, "#ef4136", r2=.03, v=4)
        tube([(.4, 0, 1.05), (.95, 0, .8), (1.5, 0, .3), (2.0, 0, .2)], .06, "#ff8a2a")
        for t in (-1, 1):
            tube([(.4, t * .24, 1.2), (.95, t * .24, .95), (1.5, t * .24, .45), (2.0, t * .24, .32)], .06, "#ff8a2a")
        for k in range(12):
            box((.45 + k * .13, 0, 1.03 - .065 * k), (.16, .46, .05), "#ffb347", .01, (0, 27, 0))
        for k in range(5):
            box((-.62 + k * .05, 0, .15 + k * .2), (.05, .5, .05), "#ffd54a", .01)
    with at(-4.6, -7.3, 0):
        poly((0, 0, .03), [(1.75 * math.cos(a * .4) * (1 + .12 * math.sin(a)), 1.05 * math.sin(a * .4)) for a in range(16)], .06, mat("#45b8f0", .06, 1), (0, 0, 0), b=0)
        for x, y, c in ((-.5, .1, "#ffd54a"), (.35, -.2, "#ffd54a"), (.7, .35, "#ffffff")):
            sph((x, y, .22), (.3, .2, .17), c)
            sph((x - .2, y - .03, .45), .15, c)
            sph((x - .36, y - .04, .43), (.1, .08, .04), "#ff8a2a", seg=14)
            eye((x - .25, y - .15, .49), .03, white=False)
    for x, y, s in ((4.8, -1.3, .75), (8.0, 1.3, .9), (7.9, -1.2, .8), (4.6, 1.7, .8), (-7.4, -6.3, .95), (-2.2, -6.5, .8), (1.4, -6.2, .8), (5.9, -6.4, .95), (-1.95, 6.6, .65), (6.4, 6.4, .7), (-5.2, 6.3, .6), (-5.1, -1.35, .55), (4.3, -9.2, .9), (-7, -9.4, 1.0), (.6, -9.2, .8)):
        tree((x, y, 0), s, q.choice(["#4fb65a", "#6cc64f", "#3da45a"]), fruit=q.choice([None, None, "#ff6fa3", "#ff9f40"]), seed=int(x * 7 + 50))
    # traffic
    car((-4.8, -4.1, .06), "#ef4136", 0, 1.05, "fire")
    car((2.4, -4.1, .06), "#ffcf33", 0, 1, "taxi")
    car((5.6, -4.1, .06), "#a86be8", 0, 1, "car")
    car((-6.6, -2.7, .06), "#37a3f2", 180, 1, "car")
    car((-2.9, -2.7, .06), "#ffffff", 180, .98, "ice")
    car((1.7, -2.7, .06), "#4fc960", 180, 1, "van")
    car((5.4, -2.7, .06), "#ff8a2a", 180, 1, "bus")
    car((-4.6, 3.2, .06), "#ffb52e", 0, .95, "bus", "#ef4136")
    car((2.0, 3.2, .06), "#2f86e8", 0, .95, "police")
    car((5.0, 4.4, .06), "#ff6fa3", 180, .95, "car")
    car((-6.4, 4.4, .06), "#4fc960", 180, .95, "car")
    car((-1.35, -7.4, .06), "#2fbfb0", -90, .95, "car")
    car((-.2, 1.0, .06), "#ef4136", 90, .95, "van")
    # crossing guard, people, dog
    PP = [("#ef4136", "#3a2a22"), ("#ffd54a", "#c98d4e"), ("#37a3f2", "#22202c"), ("#a86be8", "#8a4a2a"), ("#4fc960", "#22202c"), ("#ff8a2a", "#e8c26a")]
    for i, (x, y, rz) in enumerate(((-2.35, -1.55, 0), (1.0, -1.6, 10), (-5.4, -1.45, -10), (3.3, -1.55, 0), (-2.4, -5.3, 20), (1.1, -5.25, -15), (4.4, -5.6, 0), (-6.3, -5.4, 0), (5.3, -.7, 0), (7.3, -.3, 0), (-.55, -5.35, 0), (-3.4, 5.75, 0), (3.2, 5.8, 0), (2.2, -8.1, 20))):
        a, b = PP[i % 6]
        person((x, y, .1), a, b, ["#f3c39b", "#b97a4e", "#ffdcc0"][i % 3], .92, rz, ["#3b5fa8", "#5a4a8a", "#3a7a5a"][i % 3], i % 2 == 0)
    # lamps and traffic lights
    for x, y in ((-2.25, -5.0), (.75, -1.9), (-6.9, -5.1), (6.9, -5.1), (3.7, 2.1)):
        cyl((x, y, 1.05), .05, 2.1, "#3a4a6a")
        sph((x, y, 2.2), .19, mat("#fff3c0", .2, .5, 1.1))
    for x, y in ((-2.2, -1.85), (.75, -5.0)):
        cyl((x, y, .9), .05, 1.8, "#3a3a48")
        box((x, y, 1.95), (.26, .24, .72), "#3a3a48", .05)
        for k, c in enumerate(("#4fe06a", "#ffd23b", "#ff4b4b")):
            sph((x, y - .12, 1.74 + k * .21), .085, mat(c, .1, 1, 1.4), seg=16)
    # hot-air balloon and a plane over the town
    balloon((-3.9, 9, 12.3), ["#ff4b4b", "#ffd93b", "#37a3f2"], .95, 1, "#b9773f")
    with at(3.6, 8, 13.2, rz=14, ry=-9, s=1.0):
        sph((0, 0, 0), (1.5, .4, .42), "#ffffff")
        box((.05, 0, .02), (.62, 3.0, .1), "#ef4136", .05)
        box((1.3, 0, .4), (.35, .1, .75), "#ef4136", .05, (0, 20, 0))
        box((1.3, 0, .12), (.35, 1.1, .08), "#ef4136", .03)
        for k in range(4):
            sph((-.6 + k * .4, -.36, .1), .09, "#37a3f2", seg=14)
        sph((-1.12, -.12, .16), (.26, .26, .16), gl)
        cyl((-1.55, 0, 0), .1, .12, "#ffd54a", (0, 90, 0))
        box((-1.6, 0, 0), (.05, .12, 1.1), "#3a3a48", .02, (30, 0, 0))
    for i, (x, y, z, s) in enumerate(((.3, 24, 17.2, 1.6), (7.6, 24, 14.6, 1.6), (-8.0, 24, 16.4, 1.5))):
        cloud((x, y, z), s, seed=i + 20)
    scatter(60, (-8, 8), (-11, -5.9), lambda p, k: flower(p, k.choice(["#ff6fa3", "#ffffff", "#ffe066", "#a573f0"]), .8), seed=8, keep=lambda x, y: (x < -2.3 or x > .8) and math.hypot((x + 4.6) / 2, (y + 7.3) / 1.3) > 1.1 and not (2 < x < 5.6 and -8 < y < -6.3))


# ============================ render ============================
def render(name, out, draft):
    global CUR, R
    bpy.ops.wm.read_factory_settings(use_empty=True)
    MATS.clear()
    MESH.clear()
    CUR, R = None, random.Random(7)
    SCENES[name]()
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = 24 if draft else 72
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.sample_clamp_indirect = 6
    s.render.resolution_x, s.render.resolution_y = W, H
    s.render.resolution_percentage = 34 if draft else 100
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = -.12
    s.render.image_settings.file_format = "PNG"
    tmp = os.path.join(out, name + ".png")
    s.render.filepath = os.path.abspath(tmp)
    bpy.ops.render.render(write_still=True)
    if not draft:
        from PIL import Image
        im = Image.open(tmp).convert("RGB")
        im.save(os.path.join(out, name + ".jpg"), quality=84, optimize=True, progressive=True)
        # the small copy the shelf shows (ten full pictures at once is 60MB of pixels)
        im.resize((360, 480), Image.LANCZOS).save(os.path.join(out, name + "-s.jpg"), quality=84, optimize=True, progressive=True)
        os.remove(tmp)


if __name__ == "__main__":
    a = [x for x in sys.argv[1:] if x != "--draft"]
    out = "."
    if "--out" in a:
        i = a.index("--out")
        out = a[i + 1]
        del a[i:i + 2]
    os.makedirs(out, exist_ok=True)
    for n in (list(SCENES) if a == ["all"] or not a else a):
        render(n, out, "--draft" in sys.argv)
        print("rendered", n, flush=True)
