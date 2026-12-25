"""Shapes, materials and render passes shared by the rooms. Metres, z up, the camera looks along +y."""
import json, math, os, random, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

TILE_ALBEDO = 0.75   # the shader divides by this to recover the light on a tiled surface
PARTS = {'fronts low': 'bas', 'fronts high': 'haut', 'worktop': 'plan'}   # fittings whose colour the customer chooses
RANGE = 3.0          # brightest linear value kept in base and reflection images
GAMMA = 2.4

surfaces, mirrors = [], []
C = bpy.context
D = bpy.data


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    surfaces.clear(); mirrors.clear(); _mats.clear()
    random.seed(7)


# ---------------------------------------------------------------- materials

_mats = {}


def mat(name, color=(.8, .8, .8), rough=.6, metal=0., **kw):
    """A principled material. Optional: noise=(scale, second colour, stretch), bump=(scale, strength), trans, emit, image, coat."""
    if name in _mats and _mats[name] in D.materials.values():
        return _mats[name]
    m = D.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; N, L = nt.nodes, nt.links
    p = next(n for n in N if n.type == 'BSDF_PRINCIPLED')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    if 'coat' in kw: p.inputs['Coat Weight'].default_value = kw['coat']
    if 'trans' in kw: p.inputs['Transmission Weight'].default_value = kw['trans']
    if 'emit' in kw:
        p.inputs['Emission Color'].default_value = (*color, 1)
        p.inputs['Emission Strength'].default_value = kw['emit']
    if 'image' in kw:
        t = N.new('ShaderNodeTexImage'); t.image = image(kw['image'])
        L.new(t.outputs['Color'], p.inputs['Base Color'])
    if 'noise' in kw or 'bump' in kw:
        co = N.new('ShaderNodeTexCoord')
    if 'noise' in kw:
        scale, second, stretch = kw['noise']
        mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = stretch
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale
        n.inputs['Detail'].default_value = 8; n.inputs['Distortion'].default_value = .6
        r = N.new('ShaderNodeValToRGB')
        r.color_ramp.elements[0].position = .35; r.color_ramp.elements[1].position = .68
        r.color_ramp.elements[0].color = (*color, 1); r.color_ramp.elements[1].color = (*second, 1)
        L.new(co.outputs['Object'], mp.inputs[0]); L.new(mp.outputs[0], n.inputs['Vector'])
        L.new(n.outputs[0], r.inputs[0]); L.new(r.outputs[0], p.inputs['Base Color'])
    if 'bump' in kw:
        scale, strength = kw['bump']
        n = N.new('ShaderNodeTexNoise'); n.inputs['Scale'].default_value = scale; n.inputs['Detail'].default_value = 5
        b = N.new('ShaderNodeBump'); b.inputs['Strength'].default_value = strength; b.inputs['Distance'].default_value = .01
        L.new(co.outputs['Object'], n.inputs['Vector']); L.new(n.outputs[0], b.inputs['Height']); L.new(b.outputs[0], p.inputs['Normal'])
    _mats[name] = m
    return m


def image(pixels):
    """numpy h*w*3 (linear 0..1, first row at the bottom) to a Blender image."""
    h, w, _ = pixels.shape
    im = D.images.new('tex', w, h, float_buffer=True)
    im.pixels.foreach_set(np.dstack([pixels, np.ones((h, w))]).astype(np.float32).ravel())
    im.pack()
    return im


MORE = {}   # further named materials, added by furniture.py


def M(name):
    """Named materials used across the rooms."""
    s = MORE.get(name) or {
        'lime': dict(color=(.80, .785, .75), rough=.9, bump=(9, .25)),
        'ceiling': dict(color=(.80, .79, .765), rough=.9),
        'blue': dict(color=(.018, .105, .30), rough=.38, bump=(40, .08)),
        'wood': dict(color=(.17, .075, .03), rough=.42, noise=(3, (.33, .165, .07), (1, 1, 14))),
        'woodh': dict(color=(.17, .075, .03), rough=.42, noise=(3, (.33, .165, .07), (1, 14, 14))),
        'olive': dict(color=(.42, .25, .11), rough=.45, noise=(4, (.62, .42, .22), (1, 10, 10))),
        'marble': dict(color=(.80, .775, .73), rough=.16, noise=(2.2, (.70, .655, .59), (1, 2.5, 1))),
        'ceramic': dict(color=(.86, .855, .84), rough=.09, coat=.6),
        'brass': dict(color=(.72, .43, .14), rough=.24, metal=1),
        'copper': dict(color=(.72, .27, .13), rough=.25, metal=1),
        'chrome': dict(color=(.8, .8, .8), rough=.12, metal=1),
        'iron': dict(color=(.02, .02, .02), rough=.45),
        'steel': dict(color=(.5, .5, .5), rough=.3, metal=1),
        'terracotta': dict(color=(.50, .19, .085), rough=.8, noise=(6, (.60, .27, .14), (1, 1, 1))),
        'linen': dict(color=(.74, .69, .59), rough=.95, bump=(160, .25)),
        'white cloth': dict(color=(.80, .79, .76), rough=.95, bump=(120, .25)),
        'red cloth': dict(color=(.33, .035, .028), rough=.95, bump=(160, .25)),
        'blue cloth': dict(color=(.03, .11, .27), rough=.95, bump=(160, .25)),
        'ochre cloth': dict(color=(.58, .30, .06), rough=.95, bump=(160, .25)),
        'leaf': dict(color=(.045, .13, .025), rough=.5, noise=(5, (.10, .22, .045), (1, 1, 1))),
        'olive leaf': dict(color=(.12, .17, .08), rough=.55, noise=(5, (.24, .29, .17), (1, 1, 1))),
        'bract': dict(color=(.55, .02, .20), rough=.7, noise=(5, (.72, .06, .34), (1, 1, 1))),
        'jasmine': dict(color=(.88, .87, .82), rough=.7),
        'orange': dict(color=(.85, .27, .02), rough=.45),
        'pepper': dict(color=(.45, .012, .008), rough=.25),
        'bark': dict(color=(.16, .10, .06), rough=.95, bump=(30, .8)),
        'straw': dict(color=(.55, .38, .17), rough=.9, bump=(90, .8)),
        'soil': dict(color=(.05, .03, .02), rough=1),
        'black': dict(color=(.015, .015, .016), rough=.12),
        'tea': dict(color=(.40, .15, .02), rough=.1),
        'bulb': dict(color=(1, .72, .42), emit=9),
        'sea': dict(color=(.02, .15, .24), rough=.35, bump=(.6, .5)),
        'hill': dict(color=(.17, .25, .33), rough=1),
        'house': dict(color=(.82, .81, .78), rough=.95),
        'glaze blue': dict(color=(.02, .10, .33), rough=.12, coat=.7),
        'glaze green': dict(color=(.03, .17, .07), rough=.12, coat=.7),
        'glaze yellow': dict(color=(.62, .33, .03), rough=.12, coat=.7),
        'glaze white': dict(color=(.80, .77, .68), rough=.15, coat=.7),
    }[name]
    return mat(name, **s)


def tile():
    """The surfaces the customer will cover. Plain here, painted by the shader in the browser."""
    return mat('TILE', (TILE_ALBEDO,) * 3, 1.0)


def mirror_mat():
    return mat('MIRROR', (.93, .93, .93), 0., 1.)


def glass():
    if 'GLASS' in D.materials: return D.materials['GLASS']
    m = D.materials.new('GLASS'); m.use_nodes = True
    N, L = m.node_tree.nodes, m.node_tree.links
    N.clear()
    o = N.new('ShaderNodeOutputMaterial'); mix = N.new('ShaderNodeMixShader')
    t = N.new('ShaderNodeBsdfTransparent'); t.inputs[0].default_value = (.95, .98, .97, 1)
    g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0
    mix.inputs[0].default_value = .06
    L.new(t.outputs[0], mix.inputs[1]); L.new(g.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], o.inputs[0])
    return m


# ---------------------------------------------------------------- shapes

def as_mat(m): return M(m) if isinstance(m, str) else m


def add(mesh_or_curve, m, at=(0, 0, 0), rot=(0, 0, 0), smooth=False):
    o = D.objects.new('o', mesh_or_curve)
    C.scene.collection.objects.link(o)
    o.location = at; o.rotation_euler = rot
    o.data.materials.append(as_mat(m))
    if smooth and isinstance(mesh_or_curve, bpy.types.Mesh):
        for f in o.data.polygons: f.use_smooth = True
    return o


def mesh(verts, faces, m, smooth=False, **kw):
    d = D.meshes.new('m'); d.from_pydata(verts, [], faces); d.update()
    return add(d, m, smooth=smooth, **kw)


def box(x0, x1, y0, y1, z0, z1, m, bevel=.004, rot=0):
    """An axis-aligned block, turned by `rot` radians about its own vertical axis."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(x1 - x0, y1 - y0, z1 - z0), verts=bm.verts)
    d = D.meshes.new('b'); bm.to_mesh(d); bm.free()
    o = add(d, m, ((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), (0, 0, rot))
    if bevel:
        b = o.modifiers.new('b', 'BEVEL'); b.width = min(bevel, .45 * min(x1 - x0, y1 - y0, z1 - z0)); b.segments = 2
    return o


def cyl(at, r, h, m, axis='z', n=40, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r, radius2=r if r2 is None else r2, depth=h)
    d = D.meshes.new('c'); bm.to_mesh(d); bm.free()
    o = add(d, m, at, {'z': (0, 0, 0), 'x': (0, math.pi / 2, 0), 'y': (math.pi / 2, 0, 0)}[axis])
    for f in o.data.polygons: f.use_smooth = len(f.vertices) == 4
    return o


def ball(at, r, m, squash=1):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=14, radius=r)
    d = D.meshes.new('s'); bm.to_mesh(d); bm.free()
    o = add(d, m, at, smooth=True); o.scale = (1, 1, squash)
    return o


def loft(sections, m, at=(0, 0, 0), rot=0, n=56, cap=(True, True)):
    """Stacks rounded outlines: (cx, cy, z, rx, ry, power). Power 2 is an ellipse, 4 a soft rectangle."""
    verts, faces = [], []
    for cx, cy, z, rx, ry, p in sections:
        for i in range(n):
            a = 2 * math.pi * i / n; c, s = math.cos(a), math.sin(a)
            verts.append((cx + rx * math.copysign(abs(c) ** (2 / p), c), cy + ry * math.copysign(abs(s) ** (2 / p), s), z))
    for k in range(len(sections) - 1):
        for i in range(n):
            j = (i + 1) % n
            faces.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    if cap[0]: faces.append(tuple(reversed(range(n))))
    if cap[1]: faces.append(tuple(range((len(sections) - 1) * n, len(sections) * n)))
    return mesh(verts, faces, m, True, at=at, rot=(0, 0, rot))


def lathe(profile, m, at, scale=1):
    """Turns (radius, height) pairs about the vertical axis: pots, columns, glasses."""
    return loft([(0, 0, z * scale, max(r, .0005) * scale, max(r, .0005) * scale, 2) for r, z in profile], m, at)


def tube(points, r, m, cyclic=False, smooth=True):
    c = D.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = 4; c.use_fill_caps = True
    s = c.splines.new('NURBS' if smooth and len(points) > 2 else 'POLY')
    s.points.add(len(points) - 1)
    for p, q in zip(s.points, points): p.co = (*q, 1)
    s.use_cyclic_u = cyclic
    if smooth and len(points) > 2: s.use_endpoint_u = not cyclic; s.order_u = 3
    return add(c, m)


def arch_points(c, w, spring, r, base=0., n=40):
    """Outline of an opening: straight jambs, then a round head. r > w gives the horseshoe arch."""
    if r <= w: r = w
    a0 = math.asin(math.sqrt(max(0, 1 - (w / r) ** 2)))     # the head starts below its centre
    pts = [(c + w, base)]
    for i in range(n + 1):
        a = -a0 + (math.pi + 2 * a0) * i / n
        pts.append((c + r * math.cos(a), spring + r * math.sin(a)))
    pts.append((c - w, base))
    return pts


def rect_points(u0, u1, z0, z1): return [(u0, z0), (u1, z0), (u1, z1), (u0, z1)]


def plate(outline, holes, thick, m):
    """A flat panel with holes, in local x (along) and y (up), front face at local z = 0, body behind it."""
    c = D.curves.new('p', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'; c.extrude = thick / 2
    for pts in [outline, *holes]:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1)
        for p, q in zip(s.points, pts): p.co = (q[0], q[1], 0, 1)
        s.use_cyclic_u = True
    o = add(c, m)
    return o


def stand(o, axis, pos, face, thick):
    """Puts a plate upright on the plane axis = pos, its front looking towards `face` (+1 or -1)."""
    # Local x runs along +x for y planes and +y for x planes; the body sits behind the front face.
    if axis == 'y':
        o.matrix_world = Matrix.Translation((0, pos - face * thick / 2, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    else:
        o.matrix_world = Matrix.Translation((pos - face * thick / 2, 0, 0)) @ Matrix(((0, 0, 1, 0), (1, 0, 0, 0), (0, 1, 0, 0), (0, 0, 0, 1)))
    return o


def wall(axis, pos, face, u0, u1, z1, holes=(), thick=.2, z0=0., tiled=True, through=None, group='mur', edge='lime', outline=None):
    """A wall whose front can be tiled. `through` = (centre, half width, spring, radius) when tiles are visible behind its arch."""
    o = stand(plate(outline or rect_points(u0, u1, z0, z1), holes, thick, edge), axis, pos, face, thick)
    if tiled:
        C.view_layer.update()
        me = D.meshes.new_from_object(o.evaluated_get(C.evaluated_depsgraph_get()))
        n = D.objects.new('w', me); C.scene.collection.objects.link(n); n.matrix_world = o.matrix_world
        D.objects.remove(o)
        me.materials.append(tile())
        i = 'xyz'.index(axis)
        for f in me.polygons:
            if abs((n.matrix_world.to_3x3() @ f.normal)[i]) > .9: f.material_index = 1
        s = dict(axis=axis, pos=pos, face=face, u=[u0, u1], z=[z0, z1], group=group)
        if through: s['arch'] = list(through)
        surfaces.append(s)
        return n
    return o


def floor(x0, x1, y0, y1, z=0., group='sol'):
    surfaces.append(dict(axis='z', pos=z, face=1, u=[x0, x1], z=[y0, y1], group=group))
    return box(x0, x1, y0, y1, z - .1, z, tile(), 0)


def mirror(axis, pos, face, outline):
    o = stand(plate(outline, [], .004, mirror_mat()), axis, pos, face, .004)
    us, zs = [p[0] for p in outline], [p[1] for p in outline]
    mirrors.append(dict(axis=axis, pos=pos, face=face, u=[min(us), max(us)], z=[min(zs), max(zs)]))
    return o


def frame(axis, pos, face, outline, width, thick, m):
    """A moulding that follows an outline, for mirrors, doors and arches."""
    pts = [Vector(p) for p in outline]; n = len(pts); out = []
    area = sum(pts[i].x * pts[(i + 1) % n].y - pts[(i + 1) % n].x * pts[i].y for i in range(n))
    for i in range(n):
        a, b = pts[i] - pts[i - 1], pts[(i + 1) % n] - pts[i]
        na = Vector((a.y, -a.x)).normalized() if a.length else Vector((0, 0)); nb = Vector((b.y, -b.x)).normalized() if b.length else na
        v = na + nb; v = v.normalized() if v.length > 1e-6 else na
        k = width / max(.4, v.dot(nb))
        out.append(tuple(pts[i] + v * k * (1 if area > 0 else -1)))
    return stand(plate(out, [outline], thick, m), axis, pos, face, thick)


def lattice(axis, pos, u0, u1, z0, z1, step, m, face=1, w=.012):
    """Moucharabieh: a turned-wood screen of crossed bars with a bead on every crossing."""
    nu, nz = max(1, round((u1 - u0) / step)), max(1, round((z1 - z0) / step))
    P = (lambda u, z: (u, pos, z)) if axis == 'y' else (lambda u, z: (pos, u, z))
    bead = None
    for i in range(nu + 1):
        u = u0 + (u1 - u0) * i / nu; tube([P(u, z0), P(u, z1)], w / 2, m)
    for j in range(nz + 1):
        z = z0 + (z1 - z0) * j / nz; tube([P(u0, z), P(u1, z)], w / 2, m)
    for i in range(nu + 1):
        for j in range(nz + 1):
            at = P(u0 + (u1 - u0) * i / nu, z0 + (z1 - z0) * j / nz)
            if bead is None: bead = ball(at, w * 1.05, m)
            else:
                o = D.objects.new('o', bead.data); C.scene.collection.objects.link(o); o.location = at


def grille(axis, pos, face, u0, u1, z0, z1, belly=.16, m='blue', step=.12):
    """The bellied wrought-iron window grille of Sidi Bou Saïd, with scrolls."""
    P = (lambda u, z, d: (u, pos + face * d, z)) if axis == 'y' else (lambda u, z, d: (pos + face * d, u, z))
    n = round((u1 - u0) / step); h = z1 - z0; zb = z0 + h * .42
    for i in range(n + 1):
        u = u0 + (u1 - u0) * i / n
        tube([P(u, z0, .02), P(u, z0 + .03, belly * .7), P(u, z0 + h * .14, belly), P(u, z0 + h * .3, belly * .75), P(u, zb, .05), P(u, z1, .05)], .006, m)
    for z, d in [(z0, .02), (zb, .05), (z0 + h * .7, .05), (z1, .05)]:
        tube([P(u0, z, d), P(u1, z, d)], .008, m)
    for i in range(n):
        u = u0 + (u1 - u0) * (i + .5) / n
        for zc, s in [(zb + h * .14, 1), (z0 + h * .85, -1)]:
            r = step * .36
            tube([P(u + r * (1 - t / 15) * math.cos(t * .62), zc + s * r * (1 - t / 15) * math.sin(t * .62) * 1.5, .05) for t in range(14)], .004, m)


def studded_door(axis, pos, face, c, w, h, m='blue', arch=True, stud='iron'):
    """The arched nailed door: two leaves, studs drawn as stars and arches, ring knockers."""
    spring = h - w if arch else h
    out = arch_points(c, w, spring, w) if arch else rect_points(c - w, c + w, 0, h)
    stand(plate(out, [], .06, m), axis, pos, face, .06)
    P = (lambda u, z, d: (u, pos + face * d, z)) if axis == 'y' else (lambda u, z, d: (pos + face * d, u, z))
    tube([P(c, 0, .003), P(c, h - .01, .003)], .006, 'iron')
    pts = []
    for s in (-1, 1):
        cc = c + s * w / 2
        for z0, z1 in [(.12, .8), (.9, spring - .02)]:
            for t in np.linspace(0, 1, 13):
                pts += [(cc - w * .4, z0 + (z1 - z0) * t), (cc + w * .4, z0 + (z1 - z0) * t)]
            for t in np.linspace(0, 1, 9)[1:-1]:
                pts += [(cc - w * .4 + w * .8 * t, z0), (cc - w * .4 + w * .8 * t, z1)]
            zc = (z0 + z1) / 2; R = w * .3
            for a in np.linspace(0, 2 * math.pi, 32, endpoint=False):
                q = R * (.72 + .28 * abs(math.cos(4 * a)))
                pts.append((cc + q * math.cos(a), zc + q * math.sin(a)))
            pts.append((cc, zc))
        if arch:
            for a in np.linspace(.12, math.pi / 2 - .1, 9):
                pts.append((c + s * w * .88 * math.cos(a), spring + w * .88 * math.sin(a)))
                pts.append((c + s * w * .55 * math.cos(a), spring + w * .55 * math.sin(a)))
    b = None
    for u, z in pts:
        if b is None: b = ball(P(u, z, .004), .013, stud, .8)
        else:
            o = D.objects.new('o', b.data); C.scene.collection.objects.link(o); o.location = P(u, z, .004)
    for s in (-1, 1):
        ring = [P(c + s * .13 + .055 * math.cos(a), 1.28 + .055 * math.sin(a), .03) for a in np.linspace(0, 2 * math.pi, 16, endpoint=False)]
        tube(ring, .008, 'iron', True)


def column(x, y, h, m='marble', r=.11):
    """A Hafsid-style column: base, shaft, capital and abacus."""
    lathe([(r * 1.5, 0), (r * 1.5, .06), (r * 1.25, .08), (r * 1.35, .12), (r * 1.05, .16), (r, .2), (r * .88, h - .34), (r * 1.0, h - .33), (r * 1.0, h - .30),
           (r * .9, h - .28), (r * 1.1, h - .2), (r * 1.55, h - .1), (r * 1.6, h - .08)], m, (x, y, 0))
    box(x - r * 1.75, x + r * 1.75, y - r * 1.75, y + r * 1.75, h - .08, h, m)


def lantern(x, y, z, top, s=1., m='brass'):
    """A pierced brass lantern hanging from the ceiling."""
    tube([(x, y, z + .42 * s), (x, y, top)], .004, m)
    n = 8
    prof = [(.03, .42), (.05, .36), (.13, .27), (.14, .25), (.14, .06), (.10, 0), (.03, -.05)]
    for k in range(n):
        a = 2 * math.pi * k / n
        tube([(x + r * s * math.cos(a), y + r * s * math.sin(a), z + h * s) for r, h in prof], .004 * s, m, smooth=False)
    for r, h in prof[2:6]:
        tube([(x + r * s * math.cos(a), y + r * s * math.sin(a), z + h * s) for a in np.linspace(0, 2 * math.pi, n, endpoint=False)], .006 * s, m, True, smooth=False)
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        for t in (.25, .5, .75):
            q = [(x + .14 * s * (math.cos(a) * (1 - t) + math.cos(b) * t), y + .14 * s * (math.sin(a) * (1 - t) + math.sin(b) * t), z + h * s) for h in (.06, .25)]
            tube(q, .002 * s, m)
    lathe([(.0, .42), (.045, .38), (.13, .275), (.135, .27), (.05, .375), (0, .41)], m, (x, y, z), s)
    ball((x, y, z + .14 * s), .05 * s, 'bulb')


def cushion(at, w, h, d, m, rot=(0, 0, 0)):
    """A plump cushion, w wide, h high, d thick."""
    n = 14; v, f = [], []
    for side in (1, -1):
        for i in range(n + 1):
            for j in range(n + 1):
                a, b = 2 * i / n - 1, 2 * j / n - 1
                puff = max(0., (1 - a ** 4) * (1 - b ** 4)) ** .5
                pinch = 1 - .06 * (1 - abs(a * b))
                v.append((a * w / 2 * pinch, side * d / 2 * puff, b * h / 2 * pinch))
    k = (n + 1) ** 2
    for s in range(2):
        for i in range(n):
            for j in range(n):
                q = [s * k + i * (n + 1) + j, s * k + (i + 1) * (n + 1) + j, s * k + (i + 1) * (n + 1) + j + 1, s * k + i * (n + 1) + j + 1]
                f.append(q if s == 0 else q[::-1])
    o = mesh(v, f, m, True, at=at, rot=rot)
    uv = o.data.uv_layers.new()
    for l in o.data.loops:
        c = o.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (c.x / w + .5, c.z / h + .5)
    return o


def cloth_plane(x0, x1, y0, y1, z, m, turn=False):
    o = mesh([(x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z)], [(0, 1, 2, 3)], m)
    uv = o.data.uv_layers.new()
    for l, q in zip(uv.data, [(0, 0), (0, 1), (1, 1), (1, 0)] if turn else [(0, 0), (1, 0), (1, 1), (0, 1)]): l.uv = q
    return o


def margoum(w=96, h=160, field=(.36, .035, .028)):
    """A woven margoum rug: borders and stepped diamonds, one pixel per knot."""
    im = np.zeros((h, w, 3)); im[:] = field
    cream, dark, blue, ochre = (.66, .55, .38), (.03, .018, .018), (.035, .08, .19), (.55, .27, .05)
    yy, xx = np.mgrid[:h, :w]
    e = np.minimum(np.minimum(xx, w - 1 - xx), np.minimum(yy, h - 1 - yy))
    im[e < 13] = dark
    im[(e >= 3) & (e < 10)] = cream
    t = (np.where(np.minimum(xx, w - 1 - xx) < np.minimum(yy, h - 1 - yy), yy, xx) % 8)
    im[(e >= 3) & (e < 10) & (np.abs(t - 3.5) + np.abs(e - 6) < 3.4)] = blue
    im[(e == 12)] = ochre
    for k in range(3):
        cy = h * (k + .5) / 3 * .8 + h * .1
        q = np.abs(xx - (w - 1) / 2) // 2 * 2 + np.abs(yy - cy) // 2 * 2
        for r, c in [(24, dark), (22, cream), (17, blue), (12, ochre), (7, field), (3, cream)]: im[q < r] = c
    m = (e > 15)
    for sx in (24, w - 25):
        for sy in range(26, h - 20, 18):
            q = np.abs(xx - sx) + np.abs(yy - sy)
            im[m & (q < 5)] = ochre; im[m & (q < 2)] = dark
    im = im * (1 + .22 * (np.random.default_rng(3).random((h, w, 1)) - .5))
    return np.kron(im, np.ones((4, 4, 1)))


def stripes(colors, h=256, w=64, reps=2):
    im = np.zeros((h, w, 3)); total = sum(c[1] for c in colors) * reps; y = 0.
    for _ in range(reps):
        for c, n in colors:
            im[round(y / total * h):round((y + n) / total * h)] = c; y += n
    return im * (1 + .15 * (np.random.default_rng(4).random((h, w, 1)) - .5))


def leaves(points, size, m, droop=.4, narrow=.45, seed=1):
    """One mesh holding a folded leaf at every point, facing at random."""
    rng = np.random.default_rng(seed); v, f = [], []
    for p in points:
        a = rng.uniform(0, 2 * math.pi); t = rng.uniform(-.9, .5) - droop * .5; s = size * rng.uniform(.65, 1.2)
        d = Vector((math.cos(a) * math.cos(t), math.sin(a) * math.cos(t), math.sin(t)))
        side = d.cross(Vector((rng.normal() * .5, rng.normal() * .5, 1))).normalized(); up = side.cross(d)
        p = Vector(p); w = s * narrow / 2; k = len(v)
        v += [p, p + d * s * .45 + side * w + up * w * .5, p + d * s - Vector((0, 0, droop * s * .25)), p + d * s * .45 - side * w + up * w * .5]
        f += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return mesh([tuple(q) for q in v], f, m)


def blob(center, radii, n, seed=1):
    """Points near the skin of an ellipsoid, for foliage."""
    rng = np.random.default_rng(seed); d = rng.normal(size=(n, 3)); d /= np.linalg.norm(d, axis=1)[:, None]
    lump = 1 + .18 * np.sin(d[:, 0] * 7 + 1) * np.sin(d[:, 1] * 6) + .12 * np.sin(d[:, 2] * 9)
    return np.array(center) + d * np.array(radii) * (rng.uniform(.55, 1, n) ** .5 * lump)[:, None]


def pot(x, y, r=.2, h=.36, m='terracotta', z=0.):
    lathe([(r * .62, 0), (r * .8, h * .3), (r * .98, h * .8), (r, h * .86), (r * 1.12, h * .87), (r * 1.12, h), (r * .98, h), (r * .95, h * .85), (.001, h * .85)], m, (x, y, z))
    cyl((x, y, z + h * .86), r * .95, .01, 'soil')


def jar(x, y, z=0., s=1., m='terracotta'):
    """A tall two-handled jar in the manner of Nabeul and Guellala."""
    lathe([(.07, 0), (.13, .1), (.175, .26), (.165, .38), (.10, .48), (.065, .53), (.065, .58), (.085, .61), (.07, .61), (.05, .56), (.001, .5)], m, (x, y, z), s)
    for k in (-1, 1):
        tube([(x + k * .062 * s, y, z + .57 * s), (x + k * .15 * s, y, z + .57 * s), (x + k * .17 * s, y, z + .45 * s), (x + k * .145 * s, y, z + .41 * s)], .012 * s, m)


def orange_tree(x, y, z=0., s=1.):
    pot(x, y, .27 * s, .46 * s, 'glaze blue', z)
    tube([(x, y, z + .35 * s), (x + .02, y + .01, z + .8 * s), (x - .01, y, z + 1.3 * s)], .03 * s, 'bark')
    c = (x, y, z + 1.65 * s)
    leaves(blob(c, (.52 * s, .52 * s, .46 * s), 1900), .11 * s, 'leaf', narrow=.5)
    for p in blob(c, (.5 * s, .5 * s, .42 * s), 22, 5): ball(p, .036 * s, 'orange')


def tall_plant(x, y, z=0., s=1., pot_m='terracotta'):
    """An olive tree in a pot."""
    pot(x, y, .19 * s, .34 * s, pot_m, z)
    pts = []; rng = np.random.default_rng(11)
    for k in range(9):
        a = k * 2.4; r = .18 + .2 * rng.random(); h = 1.0 + .55 * rng.random()
        p = [(x, y, z + .3 * s), (x + .04 * math.cos(a) * s, y + .04 * math.sin(a) * s, z + .7 * s), (x + r * math.cos(a) * s, y + r * math.sin(a) * s, z + h * s)]
        tube(p, .008 * s, 'bark')
        for t in np.linspace(.35, 1, 40):
            q = (1 - t) * np.array(p[1]) + t * np.array(p[2]); pts += [q + rng.normal(0, .035 * s, 3) for _ in range(3)]
    leaves(pts, .075 * s, 'olive leaf', narrow=.24)


def bougainvillea(points, spread, n, seed=3):
    """Foliage and bracts scattered along a path."""
    rng = np.random.default_rng(seed); pts = []
    P = [np.array(p, float) for p in points]
    for a, b in zip(P, P[1:]): tube([tuple(a), tuple((a + b) / 2 + rng.normal(0, .04, 3)), tuple(b)], .018, 'bark')
    for _ in range(n):
        i = rng.integers(len(P) - 1); t = rng.random(); grow = .35 + .65 * (i + t) / (len(P) - 1)
        pts.append(P[i] * (1 - t) + P[i + 1] * t + rng.normal(0, 1, 3) * np.array(spread) * grow)
    k = int(n * .42)
    leaves(pts[:k], .075, 'leaf', narrow=.6, seed=2); leaves(pts[k:], .062, 'bract', droop=0, narrow=.85, seed=4)


def tea_tray(x, y, z, r=.16):
    lathe([(r * .9, 0), (r, .006), (r * 1.06, .022), (r * 1.03, .022), (r * .97, .01), (.001, .008)], 'brass', (x, y, z))
    lathe([(.035, 0), (.055, .03), (.06, .06), (.04, .1), (.03, .115), (.032, .12), (.012, .14), (.012, .15), (.001, .16)], 'brass', (x - r * .3, y, z + .01))
    tube([(x - r * .3 + .05, y, z + .055), (x - r * .3 + .09, y, z + .09), (x - r * .3 + .105, y, z + .125)], .006, 'brass')
    tube([(x - r * .3 - .04, y, z + .11), (x - r * .3 - .09, y, z + .1), (x - r * .3 - .055, y, z + .04)], .005, 'brass')
    for a in (-.9, 0, .9):
        gx, gy = x + r * .6 * math.cos(a), y + r * .62 * math.sin(a)
        lathe([(.02, 0), (.024, .06), (.001, .06)], 'tea', (gx, gy, z + .01))
        lathe([(.022, 0), (.027, .075), (.0262, .075), (.021, .003)], glass(), (gx, gy, z + .009))


def tap(x, y, z, reach=.13, h=.2, m='brass', d=-1):
    cyl((x, y, z + .01), .024, .02, m)
    tube([(x, y, z), (x, y, z + h * .8), (x, y + d * reach * .15, z + h), (x, y + d * reach * .9, z + h), (x, y + d * reach, z + h * .82)], .011, m)
    for s in (-1, 1):
        cyl((x + s * .09, y, z + .025), .016, .05, m)
        for a in (0, math.pi / 2): tube([(x + s * .09 - .026 * math.cos(a), y - .026 * math.sin(a), z + .055), (x + s * .09 + .026 * math.cos(a), y + .026 * math.sin(a), z + .055)], .006, m)


# ---------------------------------------------------------------- light and render

def world(top, horizon, strength, fill=None):
    """Sky colours seen by the camera; `fill` = (colour, strength) of the light it gives, when that should differ."""
    w = D.worlds.new('w'); C.scene.world = w; w.use_nodes = True
    N, L = w.node_tree.nodes, w.node_tree.links
    bg = next(n for n in N if n.type == 'BACKGROUND')
    co = N.new('ShaderNodeTexCoord'); sep = N.new('ShaderNodeSeparateXYZ'); r = N.new('ShaderNodeValToRGB')
    r.color_ramp.elements[0].color = (*horizon, 1); r.color_ramp.elements[1].color = (*top, 1); r.color_ramp.elements[1].position = .55
    L.new(co.outputs['Generated'], sep.inputs[0]); L.new(sep.outputs['Z'], r.inputs[0]); L.new(r.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = strength
    if fill:
        f = N.new('ShaderNodeBackground'); f.inputs[0].default_value = (*fill[0], 1); f.inputs[1].default_value = fill[1]
        lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader'); o = next(n for n in N if n.type == 'OUTPUT_WORLD')
        L.new(lp.outputs['Is Diffuse Ray'], mx.inputs[0]); L.new(bg.outputs[0], mx.inputs[1]); L.new(f.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])


def sun(direction, power, color=(1, .93, .82), size=.012):
    l = D.lights.new('sun', 'SUN'); l.energy = power; l.color = color; l.angle = size
    o = D.objects.new('sun', l); C.scene.collection.objects.link(o)
    o.rotation_euler = Vector(direction).to_track_quat('-Z', 'Y').to_euler()


def area(at, to, w, h, power, color=(1, 1, 1)):
    """A soft light that the camera and reflections do not see."""
    l = D.lights.new('a', 'AREA'); l.shape = 'RECTANGLE'; l.size = w; l.size_y = h; l.energy = power; l.color = color
    o = D.objects.new('a', l); C.scene.collection.objects.link(o); o.location = at
    o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    o.visible_camera = o.visible_glossy = False


def _emission(m, camera, glossy, keep_glossy):
    """Rewrites a material for the mask passes: what the camera sees, and what a reflection sees."""
    nt = m.node_tree; N, L = nt.nodes, nt.links; N.clear()
    o = N.new('ShaderNodeOutputMaterial'); e = N.new('ShaderNodeEmission'); lp = N.new('ShaderNodeLightPath')
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'
    col = [s for s in mix.inputs if s.type == 'RGBA']
    col[0].default_value = (*glossy, 1); col[1].default_value = (*camera, 1)
    L.new(lp.outputs['Is Camera Ray'], mix.inputs[0]); L.new(next(s for s in mix.outputs if s.type == 'RGBA'), e.inputs[0])
    if keep_glossy:
        g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = 0; g.inputs['Color'].default_value = (1, 1, 1, 1)
        ms = N.new('ShaderNodeMixShader')
        L.new(lp.outputs['Is Camera Ray'], ms.inputs[0]); L.new(e.outputs[0], ms.inputs[1]); L.new(g.outputs[0], ms.inputs[2]); L.new(ms.outputs[0], o.inputs[0])
    else: L.new(e.outputs[0], o.inputs[0])


def _render(path, w, samples, denoise):
    s = C.scene; s.render.engine = 'CYCLES'; cy = s.cycles
    s.render.resolution_x, s.render.resolution_y, s.render.resolution_percentage = w, w // 2, 100
    cy.device = 'CPU'; cy.samples = samples; cy.use_denoising = denoise; cy.use_adaptive_sampling = denoise; cy.adaptive_threshold = .07
    cy.max_bounces = 8; cy.diffuse_bounces = 5; cy.glossy_bounces = 4; cy.transparent_max_bounces = 16; cy.sample_clamp_indirect = 4
    cy.caustics_reflective = cy.caustics_refractive = False
    s.view_settings.view_transform = 'Raw'
    s.render.image_settings.file_format = 'OPEN_EXR'; s.render.image_settings.color_depth = '16'
    s.render.filepath = path; bpy.ops.render.render(write_still=True)
    im = D.images.load(path); im.colorspace_settings.name = 'Non-Color'
    a = np.empty(w * (w // 2) * im.channels, np.float32); im.pixels.foreach_get(a)
    a = a.reshape(w // 2, w, im.channels)[::-1, :, :3]
    D.images.remove(im); os.remove(path)
    return a


def shoot(name, cam, out, width=4096, samples=96, yaw=0., pitch=-.12, title='', second=None, exposure=1., heights=None, only_geometry=False, only_light=False):
    """Renders the three images and writes the room's geometry for the shader."""
    from PIL import Image
    os.makedirs(out, exist_ok=True)
    parts = [p for n, p in PARTS.items() if n in D.materials]
    json.dump(dict(id=name, title=title, second=second, camera=list(cam), yaw=yaw, pitch=pitch, heights=heights, surfaces=surfaces, mirrors=mirrors, **(dict(parts=parts) if parts else {})),
              open(f'{out}/{name}.json', 'w'), separators=(',', ':'))
    if only_geometry: return
    c = D.cameras.new('c'); c.type = 'PANO'
    (c if hasattr(c, 'panorama_type') else c.cycles).panorama_type = 'EQUIRECTANGULAR'
    c.clip_end = 20000
    o = D.objects.new('c', c); C.scene.collection.objects.link(o); C.scene.camera = o
    o.location = cam; o.rotation_euler = (math.pi / 2, 0, 0)
    tmp = os.path.join('/tmp', f'{name}-{os.getpid()}.exr')
    enc = lambda a: Image.fromarray((np.clip(a * exposure / RANGE, 0, 1) ** (1 / GAMMA) * 255 + .5).astype(np.uint8))
    enc(_render(tmp, width, samples, True)).save(f'{out}/{name}-base.webp', quality=84, method=6)
    if only_light: return

    # Reflections: what a polished tile would mirror, everything else unchanged.
    t = tile(); nt = t.node_tree; N, L = nt.nodes, nt.links; N.clear()
    mo = N.new('ShaderNodeOutputMaterial'); d = N.new('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = (*(TILE_ALBEDO,) * 3, 1)
    g = N.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value = .05; g.inputs['Color'].default_value = (1, 1, 1, 1)
    lp = N.new('ShaderNodeLightPath'); mx = N.new('ShaderNodeMixShader')
    L.new(lp.outputs['Is Camera Ray'], mx.inputs[0]); L.new(d.outputs[0], mx.inputs[1]); L.new(g.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], mo.inputs[0])
    enc(_render(tmp, width // 2, max(16, samples // 2), True)).save(f'{out}/{name}-refl.webp', quality=78, method=6)

    # Masks: red = tile seen directly, green = tile seen in a mirror, blue = tile seen reflected in a tile.
    if C.scene.world: C.scene.world.node_tree.nodes.clear()
    for l in [x for x in D.objects if x.type == 'LIGHT']: D.objects.remove(l)
    for m in D.materials:
        if m.name not in ('TILE', 'MIRROR', 'GLASS'): _emission(m, (0, 0, 0), (0, 0, 0), False)
        elif m.name == 'GLASS':
            m.node_tree.nodes.clear(); n = m.node_tree.nodes
            m.node_tree.links.new(n.new('ShaderNodeBsdfTransparent').outputs[0], n.new('ShaderNodeOutputMaterial').inputs[0])
    _emission(D.materials['TILE'], (1, 0, 0), (0, 1, 0), False)
    if 'MIRROR' in D.materials: _emission(D.materials['MIRROR'], (0, 0, 0), (0, 0, 0), True)
    a = _render(tmp, width, 12, False).copy()
    _emission(D.materials['TILE'], (0, 0, 0), (0, 0, 1), True)
    if 'MIRROR' in D.materials: _emission(D.materials['MIRROR'], (0, 0, 0), (0, 0, 0), False)
    b = _render(tmp, width // 2, 16, False)
    a[..., 2] = np.kron(b[..., 2], np.ones((2, 2)))
    a = np.round(np.clip(a, 0, 1) * 16) / 16                # few levels, so that the lossless file stays small
    Image.fromarray((a * 255).astype(np.uint8)).save(f'{out}/{name}-mask.webp', lossless=True, quality=90, method=6)
    if parts:                                               # red = lower cupboards, green = upper ones, blue = worktop
        for m in D.materials:
            if m.name != 'GLASS': _emission(m, tuple(float(m.name == n) for n in PARTS), (0, 0, 0), False)
        a = np.round(np.clip(_render(tmp, width, 12, False), 0, 1) * 16) / 16
        Image.fromarray((a * 255).astype(np.uint8)).save(f'{out}/{name}-parts.webp', lossless=True, quality=90, method=6)
    print('done', name, flush=True)
