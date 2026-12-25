"""Contemporary fittings, furniture, planting and surroundings for the modern rooms."""
from contextlib import contextmanager
from kit import *

pi = math.pi

MORE.update({
    'paint': dict(color=(.80, .785, .755), rough=.85),
    'white lacquer': dict(color=(.80, .795, .78), rough=.38),
    'greige': dict(color=(.50, .44, .37), rough=.5),
    'sage': dict(color=(.23, .29, .21), rough=.5),
    # Neutral: the app gives these their colour, see PARTS in kit.py
    'fronts low': dict(color=(.5, .5, .5), rough=.5),
    'fronts high': dict(color=(.5, .5, .5), rough=.5),
    'worktop': dict(color=(.75, .75, .75), rough=.35),
    'clay': dict(color=(.55, .30, .19), rough=.6),
    'soft blue': dict(color=(.17, .26, .33), rough=.5),
    'cream': dict(color=(.72, .66, .55), rough=.5),
    'graphite': dict(color=(.028, .029, .032), rough=.42),
    'black metal': dict(color=(.012, .012, .013), rough=.4, metal=.3),
    'bronze': dict(color=(.085, .06, .045), rough=.4, metal=.8),
    'alu': dict(color=(.05, .052, .056), rough=.45, metal=.3),
    'oak': dict(color=(.44, .27, .14), rough=.5, noise=(3, (.58, .39, .22), (9, 9, .7))),
    'oakh': dict(color=(.44, .27, .14), rough=.5, noise=(3, (.58, .39, .22), (.7, 9, 9))),
    'oaky': dict(color=(.44, .27, .14), rough=.5, noise=(3, (.58, .39, .22), (9, .7, 9))),
    'walnut': dict(color=(.13, .063, .033), rough=.42, noise=(3, (.24, .125, .065), (9, 9, .7))),
    'walnuth': dict(color=(.13, .063, .033), rough=.42, noise=(3, (.24, .125, .065), (.7, 9, 9))),
    'teak': dict(color=(.30, .155, .07), rough=.6, noise=(3, (.42, .24, .12), (.7, 9, 9))),
    'teaky': dict(color=(.30, .155, .07), rough=.6, noise=(3, (.42, .24, .12), (9, .7, 9))),
    'quartz': dict(color=(.80, .785, .76), rough=.18, noise=(1.2, (.72, .70, .67), (1, 2.6, 1))),
    'dark stone': dict(color=(.045, .043, .042), rough=.25, noise=(3, (.09, .085, .08), (1, 2, 1))),
    'travertine': dict(color=(.62, .50, .37), rough=.45, noise=(3, (.72, .62, .49), (1, 1, 9))),
    'concrete': dict(color=(.36, .35, .335), rough=.8, noise=(2.5, (.45, .44, .42), (1, 1, 1))),
    'boucle': dict(color=(.72, .68, .60), rough=1, bump=(220, .6)),
    'grey cloth': dict(color=(.27, .265, .26), rough=1, bump=(160, .3)),
    'sand cloth': dict(color=(.52, .43, .32), rough=1, bump=(160, .3)),
    'green cloth': dict(color=(.075, .13, .085), rough=1, bump=(160, .3)),
    'sage cloth': dict(color=(.25, .31, .22), rough=1, bump=(160, .3)),
    'rust cloth': dict(color=(.38, .13, .055), rough=1, bump=(160, .3)),
    'night cloth': dict(color=(.035, .06, .11), rough=1, bump=(160, .3)),
    'tan leather': dict(color=(.34, .155, .065), rough=.5, bump=(60, .2)),
    'rattan': dict(color=(.50, .32, .15), rough=.8, bump=(120, .8)),
    'led': dict(color=(1, .76, .50), emit=6),
    'led soft': dict(color=(1, .88, .70), emit=6),
    'spot': dict(color=(1, .88, .72), emit=12),
    'opal lamp': dict(color=(1, .85, .66), rough=.4, emit=2.6),
    'screen': dict(color=(.008, .009, .011), rough=.1),
    'lawn': dict(color=(.055, .12, .022), rough=1, noise=(14, (.10, .19, .04), (1, 1, 1)), bump=(90, 1)),
    'water': dict(color=(.03, .32, .38), rough=.03, coat=1, bump=(3.5, .12)),
    'gravel': dict(color=(.55, .51, .45), rough=1, bump=(45, 1)),
    'facade': dict(color=(.82, .81, .785), rough=.9, bump=(14, .08)),
    'street': dict(color=(.10, .10, .105), rough=.9),
    'window glass': dict(color=(.03, .045, .06), rough=.08),
    'fire': dict(color=(1, .30, .045), emit=9),
})


# ---------------------------------------------------------------- placing

@contextmanager
def at(x, y, rot=0., z=0.):
    """Everything built inside is moved and turned together. Furniture is drawn facing -y."""
    before = {o.name for o in D.objects}
    yield
    m = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rot, 4, 'Z')
    for o in D.objects:
        if o.name not in before: o.matrix_basis = m @ o.matrix_basis


def wb(w, u0, u1, d0, d1, z0, z1, m, bevel=.003):
    """A block set against a wall w = (axis, position, facing): u along it, d out from it."""
    axis, pos, face = w; a, b = sorted((pos + face * d0, pos + face * d1)); u0, u1 = sorted((u0, u1))
    return box(u0, u1, a, b, z0, z1, m, bevel) if axis == 'y' else box(a, b, u0, u1, z0, z1, m, bevel)


def wp(w):
    axis, pos, face = w
    return (lambda u, d, z: (u, pos + face * d, z)) if axis == 'y' else (lambda u, d, z: (pos + face * d, u, z))


def soft(x0, x1, y0, y1, z0, z1, m, r=.05):
    """An upholstered block."""
    o = box(x0, x1, y0, y1, z0, z1, m, r)
    o.modifiers['b'].segments = 5
    for f in o.data.polygons: f.use_smooth = True
    return o


def bar(p, q, r, m): return tube([p, q], r, m)


# ---------------------------------------------------------------- building

def shell(x0, x1, y0, y1, h, n=(), s=(), e=(), w=(), group=None, skip=''):
    """Four walls with openings; `group` names the walls of the second covering, as in {'n': 'mur2'}."""
    g = group or {}
    for k, a in dict(n=('y', y1, -1, x0, x1, h, n), s=('y', y0, 1, x0, x1, h, s), e=('x', x1, -1, y0, y1, h, e), w=('x', x0, 1, y0, y1, h, w)).items():
        if k not in skip: wall(*a, group=g.get(k, 'mur'), edge='paint')


def ceiling(x0, x1, y0, y1, h, cove=.45, spots=(), watts=30.):
    """A plasterboard ceiling: a lowered border hiding a line of warm light, and small recessed spots."""
    if cove:
        box(x0 - .2, x1 + .2, y0 - .2, y1 + .2, h + .13, h + .2, 'paint', 0)
        a, b, c, d = x0 + cove, x1 - cove, y0 + cove, y1 - cove
        for q in [(x0 - .2, x1 + .2, y0 - .2, c), (x0 - .2, x1 + .2, d, y1 + .2), (x0 - .2, a, c, d), (b, x1 + .2, c, d)]: box(*q, h, h + .06, 'paint', 0)
        for q in [(a - .04, b + .04, c - .06, c - .03), (a - .04, b + .04, d + .03, d + .06), (a - .06, a - .03, c, d), (b + .03, b + .06, c, d)]: box(*q, h + .065, h + .08, 'led', 0)
    else: box(x0 - .2, x1 + .2, y0 - .2, y1 + .2, h, h + .2, 'paint', 0)
    for x, y in spots:
        cyl((x, y, h - .001), .045, .006, 'black metal'); cyl((x, y, h - .004), .033, .006, 'spot')
    if watts: area(((x0 + x1) / 2, (y0 + y1) / 2, h - .03), ((x0 + x1) / 2, (y0 + y1) / 2, 0), (x1 - x0) * .7, (y1 - y0) * .7, watts, (1, .93, .84))


def bay(w, u0, u1, z0, z1, n=2, m='alu', light=0., out=.16, bar_w=.05):
    """Aluminium glazing in n panes. Cut the wall first."""
    axis, pos, face = w; P = wp(w); t = bar_w; d = -out * .6
    holes = [rect_points(u0 + (u1 - u0) * i / n + t * .6, u0 + (u1 - u0) * (i + 1) / n - t * .6, z0 + t, z1 - t) for i in range(n)]
    stand(plate(rect_points(u0, u1, z0, z1), holes, .06, M(m)), axis, pos + face * d, face, .06)
    wb(w, u0, u1, d - .035, d - .03, z0, z1, glass(), 0)
    if light: area(P((u0 + u1) / 2, -out - .4, (z0 + z1) / 2 + .1), P((u0 + u1) / 2, 2.5, (z0 + z1) / 2 - .9), (u1 - u0) if axis == 'y' else (u1 - u0), z1 - z0, light, (.93, .97, 1))


def door(w, c, wide=.43, h=2.15, m='oak', handle='black metal'):
    """A flush interior door with its thin frame. Cut the wall first."""
    axis, pos, face = w
    wb(w, c - wide, c + wide, -.09, -.05, 0, h, m); P = wp(w)
    frame(axis, pos + face * .004, face, rect_points(c - wide, c + wide, 0, h), .035, .02, M('paint'))
    tube([P(c + wide - .07, -.05, 1.02), P(c + wide - .07, .0, 1.02), P(c + wide - .19, .0, 1.02)], .009, handle, smooth=False)


def panel_door(w, c, wide=.45, h=2.15, m='white lacquer', back=.06, side=1, handle='steel'):
    """A classic door with two raised frames, set `back` from the wall face, in a wide moulded casing. Cut the wall first."""
    axis, pos, face = w; P = wp(w); d = -back; wb(w, c - wide, c + wide, d - .04, d, 0, h, m)
    for z0, z1 in ((.16, .84), (.98, h - .14)):
        for k, r in ((0, .013), (.045, .008)):
            p0, p1, q0, q1 = c - wide + .13 + k, c + wide - .13 - k, z0 + k, z1 - k; e = r * 1.7
            for q in ((p0, p1, q0, q0 + e), (p0, p1, q1 - e, q1), (p0, p0 + e, q0 + e, q1 - e), (p1 - e, p1, q0 + e, q1 - e)): wb(w, q[0], q[1], d - .004, d + r, q[2], q[3], m, .005)
    for u in (c - wide - .1, c + wide): wb(w, u, u + .1, 0, .022, 0, h + .1, 'white lacquer', .006); wb(w, u + (.0 if u < c else .075), u + (.025 if u < c else .1), .022, .034, 0, h + .1, 'white lacquer', .004)
    wb(w, c - wide, c + wide, 0, .022, h, h + .1, 'white lacquer', .006); wb(w, c - wide - .1, c + wide + .1, .022, .034, h + .075, h + .1, 'white lacquer', .004)
    u = c + side * (wide - .07); wb(w, u - .02, u + .02, d, d + .008, .9, 1.12, handle, .003); tube([P(u, d, 1.04), P(u, d + .055, 1.04), P(u - side * .12, d + .055, 1.04)], .009, handle, smooth=False)


def curtain(w, u0, u1, z0, z1, m='sheer', d=.1, waves=9, depth=.045):
    """A hanging curtain in regular folds."""
    if m == 'sheer' and 'sheer' not in D.materials:
        s = D.materials.new('sheer'); s.use_nodes = True; N, L = s.node_tree.nodes, s.node_tree.links; N.clear()
        o = N.new('ShaderNodeOutputMaterial'); mx = N.new('ShaderNodeMixShader'); mx2 = N.new('ShaderNodeMixShader')
        t = N.new('ShaderNodeBsdfTransparent'); tr = N.new('ShaderNodeBsdfTranslucent'); df = N.new('ShaderNodeBsdfDiffuse')
        tr.inputs[0].default_value = df.inputs[0].default_value = (.86, .84, .79, 1); mx2.inputs[0].default_value = .5; mx.inputs[0].default_value = .68
        L.new(tr.outputs[0], mx2.inputs[1]); L.new(df.outputs[0], mx2.inputs[2]); L.new(t.outputs[0], mx.inputs[1]); L.new(mx2.outputs[0], mx.inputs[2]); L.new(mx.outputs[0], o.inputs[0])
    P = wp(w); n = waves * 12; v = []
    for i in range(n + 1):
        t = i / n; k = depth * math.sin(t * waves * 2 * pi) + .012 * math.sin(t * 17)
        for z, s in ((z0, 1.15), (z1, .8)): v.append(P(u0 + (u1 - u0) * t, d + k * s, z))
    return mesh(v, [(2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1) for i in range(n)], D.materials['sheer'] if m == 'sheer' else m, True)


def slats(w, u0, u1, z0, z1, m='oak', step=.05, t=.028, back='black metal'):
    """Vertical wooden battens on a dark panel."""
    wb(w, u0, u1, 0, .012, z0, z1, back, 0); n = max(1, round((u1 - u0) / step)); s = (u1 - u0) / n
    first = None; P = wp(w)
    for i in range(n):
        u = u0 + (i + .5) * s
        if first is None: first, u_first = wb(w, u - t / 2, u + t / 2, .012, .045, z0, z1, m, .002), u; continue
        o = D.objects.new('o', first.data); C.scene.collection.objects.link(o); o.matrix_basis = Matrix.Translation(Vector(P(u, 0, 0)) - Vector(P(u_first, 0, 0))) @ first.matrix_basis


def claustra(w, u0, u1, z0, z1, m='facade', step=.3, d0=-.12, d1=0.):
    """A pierced screen of squares and discs, the moucharabieh redrawn plainly."""
    axis, pos, face = w; nu, nz = max(1, round((u1 - u0) / step)), max(1, round((z1 - z0) / step)); su, sz = (u1 - u0) / nu, (z1 - z0) / nz; holes = []
    for i in range(nu):
        for j in range(nz):
            cu, cz = u0 + (i + .5) * su, z0 + (j + .5) * sz; r = min(su, sz) * .42
            holes.append([(cu + r * math.cos(a), cz + r * math.sin(a)) for a in np.linspace(0, 2 * pi, 24, endpoint=False)] if (i + j) % 2 else
                         [(cu, cz - r), (cu + r, cz), (cu, cz + r), (cu - r, cz)])
    return stand(plate(rect_points(u0, u1, z0, z1), holes, d1 - d0, M(m)), axis, pos + face * d1, face, d1 - d0)


# ---------------------------------------------------------------- bathroom

def basin(x, y, z, m='ceramic', rx=.24, ry=.17):
    loft([(0, 0, 0, rx * .8, ry * .8, 2.6), (0, 0, .02, rx * .9, ry * .9, 2.6), (0, 0, .125, rx, ry, 2.6), (0, 0, .13, rx * .985, ry * .985, 2.6), (0, 0, .125, rx * .96, ry * .95, 2.6), (0, 0, .03, rx * .82, ry * .8, 2.6), (0, 0, .022, .03, .03, 2)], m, (x, y, z))


def wall_tap(w, u, z, m='black metal', reach=.18):
    P = wp(w)
    for a in (u, u + .11): o = tube([P(a, .0, z), P(a, .012, z)], .028, m)
    bar(P(u, 0, z), P(u, reach, z), .011, m); bar(P(u, reach - .008, z), P(u, reach - .008, z - .025), .009, m); bar(P(u + .11, .01, z), P(u + .11, .055, z), .012, m); bar(P(u + .11, .05, z), P(u + .11, .05, z + .06), .005, m)


def vanity(w, u0, u1, basins=1, m='oakh', top='quartz', z=.46, h=.36, d=.5, taps='black metal', bowl='ceramic', drawers=1):
    """A wall-hung washstand with vessel basins and wall taps."""
    P = wp(w); wb(w, u0, u1, 0, d - .02, z, z + h, m, .003); n = max(1, round((u1 - u0) / .75))
    for i in range(n):
        for k in range(drawers): wb(w, u0 + (u1 - u0) * i / n + .003, u0 + (u1 - u0) * (i + 1) / n - .003, d - .02, d, z + h * k / drawers + .003, z + h * (k + 1) / drawers - .014, m, .003)
    wb(w, u0 - .01, u1 + .01, 0, d + .01, z + h, z + h + .025, top, .004)
    for i in range(basins):
        u = u0 + (u1 - u0) * (i + .5) / basins; a = P(u, d * .54, 0)
        rx, ry = (.24, .17) if w[0] == 'y' else (.17, .24); basin(a[0], a[1], z + h + .025, bowl, rx, ry); wall_tap(w, u - .05, z + h + .27, taps)
    wb(w, u0 + .05, u1 - .05, .04, .06, z - .012, z - .003, 'led', 0)


def lit_mirror(w, outline, glow=True, rim=None):
    axis, pos, face = w; us, zs = [p[0] for p in outline], [p[1] for p in outline]
    if glow:
        cu, cz = (min(us) + max(us)) / 2, (min(zs) + max(zs)) / 2; k = 1 - .05 / max(.1, (max(us) - min(us)) / 2)
        stand(plate([(cu + (u - cu) * k, cz + (z - cz) * k) for u, z in outline], [], .01, M('led')), axis, pos + face * .014, face, .01)
    mirror(axis, pos + face * .034, face, outline)
    if rim: frame(axis, pos + face * .036, face, outline, .012, .03, M(rim))


def circle(u, z, r, n=64): return [(u + r * math.cos(a), z + r * math.sin(a)) for a in np.linspace(0, 2 * pi, n, endpoint=False)]


def pill(u, z0, z1, r, n=24):
    return [(u + r * math.cos(a), z0 + r + r * math.sin(a)) for a in np.linspace(pi, 2 * pi, n)] + [(u + r * math.cos(a), z1 - r + r * math.sin(a)) for a in np.linspace(0, pi, n)]


def toilet_hung(w, u, plate_m='black metal'):
    a = wp(w)(u, 0, 0); rot = {('y', -1): 0, ('y', 1): pi, ('x', -1): -pi / 2, ('x', 1): pi / 2}[(w[0], w[2])]
    loft([(0, -.17, .14, .1, .17, 3), (0, -.22, .24, .15, .22, 2.8), (0, -.265, .36, .178, .265, 2.5), (0, -.265, .39, .18, .267, 2.5)], 'ceramic', (a[0], a[1], 0), rot)
    loft([(0, -.265, .392, .178, .262, 2.5), (0, -.265, .415, .18, .264, 2.5), (0, -.265, .422, .172, .255, 2.5)], 'ceramic', (a[0], a[1], 0), rot)
    wb(w, u - .12, u + .12, 0, .012, .98, 1.14, plate_m, .003)
    for s in (-1, 1): wb(w, u + s * .055 - .045, u + s * .055 + .045, .012, .016, 1.0, 1.12, plate_m, .002)


def rain_shower(w, u, m='black metal', z=2.15, hand=.35, reach=.36):
    P = wp(w)
    bar(P(u, 0, z), P(u, reach, z), .012, m); cyl(P(u, reach, z - .02), .15, .012, m); wb(w, u - .11, u + .11, 0, .012, 1.05, 1.17, m, .003); cylw(w, u - .05, 1.11, .028, .05, m); cylw(w, u + .05, 1.11, .028, .05, m)
    h = u + hand; bar(P(h, .05, .85), P(h, .05, 1.75), .009, m); [bar(P(h, 0, q), P(h, .05, q), .009, m) for q in (.86, 1.74)]
    bar(P(h, .07, 1.45), P(h, .11, 1.66), .014, m); tube([P(h, .07, 1.46), P(h + .06, .08, 1.0), P(h - .04, .06, .8), P(h - .16, .03, 1.02)], .006, m)


def cylw(w, u, z, r, d, m):
    """A disc or knob standing out from a wall."""
    a = wp(w)(u, d / 2, z); return cyl(a, r, d, m, w[0])


def screen(x0, x1, y0, y1, h=2.05, m='black metal'):
    """A fixed glass panel, thin in x or in y, with its rail."""
    box(x0, x1, y0, y1, .01, h, glass(), 0)
    if x1 - x0 > y1 - y0: box(x0, x1, y0 - .008, y1 + .008, h, h + .02, m, .002); box(x0, x1, y0 - .006, y1 + .006, 0, .012, m, 0)
    else: box(x0 - .008, x1 + .008, y0, y1, h, h + .02, m, .002); box(x0 - .006, x1 + .006, y0, y1, 0, .012, m, 0)


def towels(x, y, z, n=3, m=('white cloth', 'sand cloth', 'white cloth'), w=.34, d=.22):
    for k in range(n): soft(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z + k * .055, z + .052 + k * .055, m[k % len(m)], .022)


def bottles(x, y, z, ms=('glaze green', 'clay', 'ceramic'), step=.075, turn=False):
    for k, m in enumerate(ms):
        a, b = (x, y + k * step) if turn else (x + k * step, y)
        cyl((a, b, z + .065 + .012 * (k % 2)), .027, .13 + .024 * (k % 2), m); cyl((a, b, z + .155 + .024 * (k % 2)), .01, .04, 'black metal')


# ---------------------------------------------------------------- kitchen

def units(w, u0, u1, n, m, z0=.1, z1=.86, d=.6, top='quartz', drawers=(), th=.03, plinth='black metal'):
    """Base cupboards without handles, plinth and worktop. `drawers` lists the units split in three."""
    wb(w, u0, u1, 0, d - .06, 0, z0, plinth, 0); wb(w, u0, u1, 0, d - .022, z0, z1 - .02, m, 0); s = (u1 - u0) / n
    wb(w, u0, u1, d - .05, d - .021, z1 - .035, z1, 'black metal', 0)
    for i in range(n):
        a, b = u0 + s * i + .002, u0 + s * (i + 1) - .002
        for p, q in ([(z0, z0 + .3), (z0 + .304, z0 + .56), (z0 + .564, z1 - .035)] if i in drawers else [(z0, z1 - .035)]): wb(w, a, b, d - .02, d, p, q, m, .002)
    if top: wb(w, u0, u1, 0, d + .015, z1, z1 + th, top, .003)


def uppers(w, u0, u1, n, m, z0=1.45, z1=2.25, d=.34, led=True):
    s = (u1 - u0) / n; wb(w, u0, u1, 0, d - .02, z0, z1, m, 0)
    for i in range(n): wb(w, u0 + s * i + .002, u0 + s * (i + 1) - .002, d - .02, d, z0 - .01, z1, m, .002)
    if led: wb(w, u0 + .03, u1 - .03, .05, .065, z0 - .008, z0 - .001, 'led', 0)


def tall(w, u0, u1, n, m, h=2.4, d=.62):
    s = (u1 - u0) / n; wb(w, u0, u1, 0, d - .022, .08, h, m, 0); wb(w, u0, u1, 0, d - .07, 0, .08, 'black metal', 0)
    for i in range(n):
        wb(w, u0 + s * i + .002, u0 + s * (i + 1) - .002, d - .02, d, .08, h, m, .002)
        wb(w, u0 + s * i + (.02 if i % 2 else s - .035), u0 + s * i + (.035 if i % 2 else s - .02), d, d + .022, .85, 1.55, 'black metal', .003)


def oven(w, u0, u1, z, d=.6, h=.58):
    P = wp(w); wb(w, u0, u1, d, d + .012, z, z + h, 'screen', .004); bar(P(u0 + .05, d + .045, z + h - .11), P(u1 - .05, d + .045, z + h - .11), .008, 'steel')
    for u in (u0 + .07, u1 - .07): bar(P(u, d, z + h - .11), P(u, d + .045, z + h - .11), .006, 'steel')
    wb(w, (u0 + u1) / 2 - .05, (u0 + u1) / 2 + .05, d + .012, d + .013, z + h - .055, z + h - .035, 'led', 0)


def hob(x, y, z, w=.72, d=.46):
    box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, z, z + .006, 'screen', .002)


def sink(w, u, z, wide=.6, m='steel', taps='black metal', d=.3):
    P = wp(w); wb(w, u - wide / 2, u + wide / 2, d - .2, d + .2, z - .02, z + .003, m, .01); wb(w, u - wide / 2 + .015, u + wide / 2 - .015, d - .185, d + .185, z - .01, z + .0042, 'graphite', .03)
    mixer(P(u, .06, z), P(u, .3, z), taps)


def mixer(a, b, m='black metal', h=.36):
    a, b = Vector(a), Vector(b); d = b - a; z = Vector((0, 0, 1))
    tube([tuple(q) for q in (a, a + z * h * .7, a + z * h + d * .15, a + z * h + d * .8, a + z * h * .8 + d, a + z * h * .55 + d)], .012, m); cyl(tuple(a + z * .02), .024, .04, m)
    s = d.cross(z).normalized(); bar(tuple(a + z * .06), tuple(a + z * .08 + s * .09), .007, m)


def bar_stool(x, y, rot, m='tan leather', legs='black metal', z=.66):
    with at(x, y, rot):
        soft(-.2, .2, -.19, .19, z - .06, z, m, .03); soft(-.2, .2, .15, .2, z, z + .24, m, .022)
        for a in (-1, 1):
            for b in (-1, 1): bar((a * .15, b * .14, z - .06), (a * .2, b * .19, 0), .011, legs)
        for a in (-1, 1): bar((a * .18, -.175, .26), (a * .18, .175, .26), .008, legs)
        bar((-.18, -.175, .26), (.18, -.175, .26), .008, legs)


def fruit_bowl(x, y, z, m='ceramic', f='orange', r=.17):
    lathe([(r * .4, 0), (r * .8, .035), (r, .09), (r * .96, .09), (r * .75, .04), (.001, .015)], m, (x, y, z))
    for k in range(7): a = k * .9; ball((x + r * .45 * math.cos(a) * (k > 0), y + r * .45 * math.sin(a) * (k > 0), z + .075 + .05 * (k == 0)), .04, f)


def board(x, y, z, rot=0.):
    with at(x, y, rot, z): box(-.2, .2, -.13, .13, 0, .02, 'oakh', .008); cyl((.0, .02, .05), .035, .2, mat('pain', (.58, .33, .13), .85, bump=(40, .5)), 'x')


def dishes(w, u0, u1, d, z, seed=1):
    """Cups, bowls and jars standing on a shelf."""
    rng = np.random.default_rng(seed); P = wp(w); u = u0 + .08; ms = ['ceramic', 'clay', 'concrete', 'glaze green', 'boucle', 'graphite']
    while u < u1 - .08:
        m = ms[rng.integers(len(ms))]; k = rng.integers(4); a = P(u, d, z)
        if k == 0: lathe([(.04, 0), (.07, .02), (.085, .055), (.08, .055), (.06, .02), (.001, .012)], m, a)
        elif k == 1: lathe([(.045, 0), (.06, .05), (.055, .13), (.025, .17), (.03, .2), (.02, .2), (.001, .1)], m, a)
        elif k == 2: [lathe([(.05, 0), (.095, .012), (.094, .016), (.05, .006), (.001, .005)], m, (a[0], a[1], z + q * .011)) for q in range(5)]
        else: lathe([(.035, 0), (.04, .02), (.04, .09), (.035, .09), (.034, .02), (.001, .01)], m, a)
        u += .16 + rng.random() * .1


# ---------------------------------------------------------------- living

def sofa(w=2.2, d=.95, m='boucle', seats=3, legs='black metal', pillows=('sand cloth', 'rust cloth'), arm=.16, z=.42):
    """Low and deep, facing -y, centred on its back edge."""
    x = w / 2
    soft(-x, x, -d, 0, .11, .27, m, .03); soft(-x, -x + arm, -d, 0, .2, .58, m, .06); soft(x - arm, x, -d, 0, .2, .58, m, .06); soft(-x + arm * .6, x - arm * .6, -.22, 0, .2, .74, m, .07)
    s = (w - 2 * arm) / seats
    for i in range(seats):
        a = -x + arm + s * i; soft(a + .003, a + s - .003, -d + .01, -.18, .25, z, m, .055); soft(a + .01, a + s - .01, -.36, -.16, z - .02, .82, m, .08)
    for a in (-1, 1):
        for b in (-d + .08, -.08): box(a * (x - .08) - .02, a * (x - .08) + .02, b - .02, b + .02, 0, .11, legs, .003)
    for k, c in enumerate(pillows): cushion(((-1) ** k * (x - arm - .26), -.46, z + .2), .44, .44, .15, c, (-.28, 0, (-1) ** k * .25))


def chaise(w=1.0, d=1.6, m='boucle', side=1):
    """The long end of an L sofa, drawn with its back on y = 0 and an arm on one side."""
    x = w / 2; soft(-x, x, -d, 0, .11, .27, m, .03); soft(-x + .01, x - .01, -d + .01, -.18, .25, .42, m, .055); soft(-x, x, -.22, 0, .2, .74, m, .07); soft(-x + .02, x - .02, -.36, -.16, .4, .82, m, .08)


def lounge_chair(m='tan leather', legs='walnut'):
    """An open armchair with a wooden frame."""
    soft(-.32, .32, -.72, -.1, .32, .44, m, .045); o = soft(-.31, .31, -.07, .06, 0, .56, m, .05); o.rotation_euler = (-.28, 0, 0); o.location = (0, -.02, .66)
    for a in (-1, 1):
        x = a * .37; tube([(x, -.7, 0), (x, -.68, .57)], .017, legs); tube([(x, .12, 0), (x, .0, .57)], .017, legs); box(x - .03, x + .03, -.74, .06, .56, .585, legs, .01); tube([(x, -.7, .3), (x, .07, .28)], .014, legs)


def arc_sofa(R, a0, a1, m='boucle', depth=.95):
    """A curved sofa: its section swept round a centre, seats on the inner side."""
    sec = [(R, .06), (R, .40), (R + .03, .44), (R + depth * .62, .44), (R + depth * .66, .47), (R + depth * .68, .72), (R + depth * .74, .78), (R + depth * .9, .78), (R + depth, .70), (R + depth, .06)]
    n = 60; v, f = [], []; k = len(sec)
    for i in range(n + 1):
        t = i / n; a = a0 + (a1 - a0) * t; e = min(1, 6 * min(t, 1 - t) + .0) ** .35 if t not in (0, 1) else .6; mid = R + depth / 2
        for r, z in sec: q = mid + (r - mid) * (.8 + .2 * e); v.append((q * math.cos(a), q * math.sin(a), .06 + (z - .06) * (.9 + .1 * e)))
    for i in range(n):
        for j in range(k): f.append((i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j))
    f += [tuple(range(k)), tuple(reversed(range(n * k, (n + 1) * k)))]
    o = mesh(v, f, m, True); b = o.modifiers.new('b', 'BEVEL'); b.width = .035; b.segments = 4; return o


def chair(x, y, rot, m='boucle', legs='oak'):
    with at(x, y, rot):
        soft(-.23, .23, -.24, .2, .42, .48, m, .025); v = []; n = 16                          # a rounded back
        for i in range(n + 1):
            a = pi * (.12 + .76 * i / n); c, s = math.cos(a), math.sin(a)
            for r, z in ((.25, .56), (.285, .56), (.285, .80), (.25, .80)): v.append((r * c, -.04 + r * s, z))
        f = [(4 * i + j, 4 * i + (j + 1) % 4, 4 * i + 4 + (j + 1) % 4, 4 * i + 4 + j) for i in range(n) for j in range(4)] + [(3, 2, 1, 0), tuple(range(4 * n, 4 * n + 4))]
        mesh(v, f, m, True).modifiers.new('b', 'BEVEL').width = .008
        for a, b in ((-1, -1), (1, -1), (-1, 1), (1, 1)): bar((a * .19, b * .19 - .02, .44), (a * .22, b * .22 - .02, 0), .014, legs)
        for a in (-1, 1): bar((a * .19, .17, .44), (a * .2, .17, .6), .012, legs)


def round_table(x, y, r=.55, z=.74, top='oakh', leg='oak'):
    cyl((x, y, z - .015), r, .03, top, n=80); lathe([(r * .5, 0), (r * .46, .03), (r * .14, .12), (r * .12, z * .6), (r * .3, z - .03)], leg, (x, y, 0))


def drum(x, y, r, h, m='travertine', z=0.):
    cyl((x, y, z + h / 2), r, h, m, n=80).modifiers.new('b', 'BEVEL').width = .008


def rug(x0, x1, y0, y1, m='plain', z=0.):
    """A pale wool rug, plain or with the open lozenges of the Berber weavers."""
    w, h = 120, round(120 * (y1 - y0) / (x1 - x0)); im = np.zeros((h, w, 3)); im[:] = (.66, .61, .53)
    yy, xx = np.mgrid[:h, :w]
    if m == 'berber':
        p = np.abs((xx + yy) % 34 - 17), np.abs((xx - yy) % 34 - 17); im[(p[0] < 1) | (p[1] < 1)] = (.07, .06, .055)
        im[(np.abs((xx + 17) % 34 - 17) + np.abs(yy % 34 - 17)) < 0] = (.4, .14, .06)
    if m == 'lines': im[(yy % 16) < 2] = (.40, .31, .21)
    if m == 'grey': im[:] = (.30, .295, .285)
    im *= 1 + .16 * (np.random.default_rng(3).random((h, w, 1)) - .5); im = np.kron(im, np.ones((4, 4, 1)))
    soft(x0, x1, y0, y1, z, z + .016, 'boucle' if m != 'grey' else 'grey cloth', .007); cloth_plane(x0 + .01, x1 - .01, y0 + .01, y1 - .01, z + .0165, mat('rug ' + m, image=im, rough=1, bump=(200, .5)))


def art(w, u, z, wide, high, seed=1, rim='oak'):
    """An abstract print: a few arches and discs in earth colours."""
    n = 200; a = round(n * high / wide); yy, xx = np.mgrid[:a, :n] / n; im = np.zeros((a, n, 3)); im[:] = (.70, .64, .54); r = np.random.default_rng(seed); H = high / wide
    pal = [(.40, .13, .05), (.03, .08, .16), (.55, .33, .12), (.10, .15, .09), (.045, .04, .04), (.62, .42, .28)]; r.shuffle(pal)
    for k in range(3):
        c, b, q = .22 + .28 * k + r.uniform(-.05, .05), H * r.uniform(.3, .62), .13 + .1 * r.random()
        im[((np.hypot(xx - c, yy - b) < q) | ((np.abs(xx - c) < q) & (yy < b))) & (yy > H * .08)] = pal[k]
    im[np.hypot(xx - r.uniform(.25, .75), yy - H * .8) < .09] = pal[4]
    P = wp(w); q = [P(u + s * wide / 2, .021, z + t * high / 2) for s, t in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    if (w[0] == 'y') == (w[2] > 0): q = [q[1], q[0], q[3], q[2]]
    o = mesh(q, [(0, 1, 2, 3)], mat(f'art{seed}', image=im, rough=.7)); uv = o.data.uv_layers.new()
    for l, c in zip(uv.data, [(0, 0), (1, 0), (1, 1), (0, 1)]): l.uv = c
    frame(w[0], w[1] + w[2] * .03, w[2], rect_points(u - wide / 2, u + wide / 2, z - high / 2, z + high / 2), .018, .03, M(rim))


def tv(w, u, z, wide=1.5): wb(w, u - wide / 2, u + wide / 2, .03, .06, z - wide * .28, z + wide * .28, 'screen', .003)


def books(w, u, d, z, n=7, seed=1):
    r = np.random.default_rng(seed)
    for _ in range(n):
        t, h = r.uniform(.015, .035), r.uniform(.17, .25); wb(w, u, u + t, d - .08, d + .08, z, z + h, ['clay', 'boucle', 'graphite', 'sage', 'sand cloth', 'white lacquer'][r.integers(6)], .002); u += t + .001


def vase(x, y, z, m='ceramic', s=1., stems='pampas', seed=1):
    lathe([(.05, 0), (.09, .06), (.1, .14), (.07, .22), (.035, .27), (.04, .3), (.03, .3), (.025, .26), (.001, .1)], m, (x, y, z), s)
    r = np.random.default_rng(seed)
    if stems == 'pampas':
        for k in range(8):
            a, b = r.uniform(0, 2 * pi), r.uniform(.08, .2) * s; e = (x + b * math.cos(a), y + b * math.sin(a), z + (.75 + .15 * r.random()) * s); tube([(x, y, z + .25 * s), ((x + e[0]) / 2, (y + e[1]) / 2, z + .55 * s), e], .003, 'straw')
            leaves([Vector((x, y, z + .3 * s)).lerp(Vector(e), t) + Vector(r.normal(0, .012 * s, 3)) for t in np.linspace(.62, 1.05, 60)], .06 * s, 'straw', narrow=.12, seed=k)
    if stems == 'olive': leaves([(x + q[0], y + q[1], z + q[2]) for q in r.normal(0, 1, (150, 3)) * np.array([.1, .1, .12]) * s + [0, 0, .5 * s]], .07 * s, 'olive leaf', narrow=.28); [tube([(x, y, z + .25 * s), (x + .1 * s * math.cos(k), y + .1 * s * math.sin(k), z + .6 * s)], .003, 'bark') for k in range(6)]


def pendant(x, y, z, top, kind='globe', m='black metal', s=1.):
    bar((x, y, z), (x, y, top), .003, 'black metal'); cyl((x, y, top - .012), .05, .024, m)
    if kind == 'globe': ball((x, y, z), .11 * s, 'opal lamp'); cyl((x, y, z + .11 * s), .03, .04, m)
    if kind == 'dome': lathe([(.17, 0), (.165, .06), (.12, .13), (.03, .17), (.0, .17), (.02, .16), (.11, .125), (.158, .058), (.163, 0)], m, (x, y, z), s); ball((x, y, z + .05 * s), .04 * s, 'bulb')
    if kind == 'tube': cyl((x, y, z + .13 * s), .035 * s, .26 * s, m); cyl((x, y, z), .028 * s, .006, 'spot')
    if kind == 'rattan':
        for k in range(26): a = 2 * pi * k / 26; tube([(x + r * s * math.cos(a), y + r * s * math.sin(a), z + h * s) for r, h in ((.2, 0), (.27, .1), (.22, .24), (.05, .34))], .005, 'rattan')
        for r, h in ((.2, 0), (.262, .06), (.27, .1), (.262, .15), (.22, .24), (.13, .3), (.05, .34)): tube([(x + r * s * math.cos(a), y + r * s * math.sin(a), z + h * s) for a in np.linspace(0, 2 * pi, 28, endpoint=False)], .006, 'rattan', True)
        ball((x, y, z + .14 * s), .055 * s, 'opal lamp')
    if kind == 'ring': tube([(x + .42 * s * math.cos(a), y + .42 * s * math.sin(a), z) for a in np.linspace(0, 2 * pi, 48, endpoint=False)], .014, m, True); tube([(x + .42 * s * math.cos(a), y + .42 * s * math.sin(a), z - .012) for a in np.linspace(0, 2 * pi, 48, endpoint=False)], .009, 'led', True); [bar((x, y, z + .5), (x + .42 * s * math.cos(a), y + .42 * s * math.sin(a), z), .002, m) for a in (0, 2 * pi / 3, 4 * pi / 3)]


def wall_lamp(w, u, z, m='black metal', h=.24):
    P = wp(w); wb(w, u - .035, u + .035, .0, .06, z - h / 2, z + h / 2, m, .004)
    for q in (z - h / 2 - .002, z + h / 2 + .002): wb(w, u - .022, u + .022, .015, .048, q - .002, q + .002, 'spot', 0)
    for q, t in ((z + h / 2 + .05, 1), (z - h / 2 - .05, -1)): area(P(u, .09, q), P(u, .02, q + t * .6), .05, .05, 1.4, (1, .8, .56))


def floor_lamp(x, y, h=1.6, m='black metal', shade='linen'):
    cyl((x, y, .012), .15, .024, m); bar((x, y, 0), (x, y, h), .01, m); lathe([(.2, 0), (.15, .26), (.145, .26), (.195, 0)], shade, (x, y, h - .2)); ball((x, y, h - .08), .05, 'bulb')


# ---------------------------------------------------------------- planting and surroundings

def planter(x0, x1, y0, y1, h=.42, m='concrete', z=0.):
    box(x0, x1, y0, y1, z, z + h - .03, m, .006); t = .03
    for q in ((x0, x1, y0, y0 + t), (x0, x1, y1 - t, y1), (x0, x0 + t, y0, y1), (x1 - t, x1, y0, y1)): box(*q, z + h - .04, z + h, m, .003)
    box(x0 + t, x1 - t, y0 + t, y1 - t, z + h - .04, z + h - .02, 'soil', 0)


def round_pot(x, y, r=.2, h=.36, m='concrete', z=0.):
    lathe([(r * .75, 0), (r, h * .15), (r, h), (r * .9, h), (r * .88, h * .88), (.001, h * .88)], m, (x, y, z)); cyl((x, y, z + h * .89), r * .88, .01, 'soil')


def big_leaf(x, y, z=0., s=1., m='concrete', n=26, seed=1):
    """A rubber plant or strelitzia: broad leaves on upright stems."""
    round_pot(x, y, .19 * s, .34 * s, m, z); r = np.random.default_rng(seed); v, f = [], []
    for i in range(n):
        a = i * 2.4; t = r.uniform(.25, 1); h = (.55 + 1.0 * t) * s; o = (.08 + .34 * (1 - t * .55)) * s
        b, e = Vector((x, y, z + .28 * s)), Vector((x + o * math.cos(a), y + o * math.sin(a), z + h)); tube([tuple(b), tuple(b.lerp(e, .6) + Vector((0, 0, .06 * s))), tuple(e)], .006 * s, 'leaf')
        d = Vector((math.cos(a) * .75, math.sin(a) * .75, .5)).normalized(); side = d.cross(Vector((0, 0, 1))).normalized(); L, W = .42 * s * r.uniform(.8, 1.1), .1 * s; k = len(v); m_ = 8
        for j in range(m_ + 1):
            q = j / m_; c = e + d * L * q - Vector((0, 0, .16 * s * q * q)); wd = W * math.sin(pi * min(1, q * .92 + .06)) ** .7
            v += [tuple(c + side * wd + Vector((0, 0, .02 * s))), tuple(c), tuple(c - side * wd + Vector((0, 0, .02 * s)))]
        for j in range(m_): f += [(k + 3 * j, k + 3 * j + 1, k + 3 * j + 4, k + 3 * j + 3), (k + 3 * j + 1, k + 3 * j + 2, k + 3 * j + 5, k + 3 * j + 4)]
    mesh(v, f, 'leaf', True)


def blades(x, y, z, r, h, n=60, m='leaf', w=.018, seed=1, lean=.5):
    """A tuft of upright blades: grasses, sansevieria, agave, by width and lean."""
    g = np.random.default_rng(seed); v, f = [], []
    for _ in range(n):
        a = g.uniform(0, 2 * pi); q = r * .5 * g.random() ** .5; b = Vector((x + q * math.cos(a), y + q * math.sin(a), z)); H = h * g.uniform(.65, 1); out = Vector((math.cos(a), math.sin(a), 0)); side = Vector((-math.sin(a), math.cos(a), 0)); k = len(v)
        for j in range(5): t = j / 4; c = b + Vector((0, 0, H * t * (1 - .25 * lean * t))) + out * lean * H * t * t; e = w * (1 - t ** 3) * .5 + .0006; v += [tuple(c - side * e), tuple(c + side * e)]
        for j in range(4): f.append((k + 2 * j, k + 2 * j + 1, k + 2 * j + 3, k + 2 * j + 2))
    mesh(v, f, m, True)


def bush(x, y, z, r, h, n=700, m='leaf', size=.06, seed=1, flowers=None):
    leaves(blob((x, y, z + h / 2), (r, r, h / 2), n, seed), size, m, narrow=.5, seed=seed)
    if flowers: leaves(blob((x, y, z + h * .56), (r * 1.03, r * 1.03, h / 2), n // 4, seed + 5), size * .7, flowers, droop=0, narrow=.8, seed=seed + 3)


def hedge(x0, x1, y0, y1, h, seed=1, z=0., density=900):
    g = np.random.default_rng(seed); dx, dy = x1 - x0, y1 - y0; pts = []
    for k, (S, mk) in enumerate([(dx * h * 2, lambda a, b, c: (x0 + dx * a, y0 if c < .5 else y1, z + h * b)), (dy * h * 2, lambda a, b, c: (x0 if c < .5 else x1, y0 + dy * a, z + h * b)), (dx * dy, lambda a, b, c: (x0 + dx * a, y0 + dy * b, z + h))]):
        pts += [mk(*q) for q in g.random((int(S * density), 3))]
    box(x0 + .05, x1 - .05, y0 + .05, y1 - .05, z, z + h - .05, mat('hedge core', (.012, .03, .008), 1), 0); leaves(np.array(pts) + g.normal(0, .025, (len(pts), 3)), .09, 'leaf', narrow=.55, seed=seed)


def tree(x, y, z=0., s=1., m='olive leaf', n=5200, seed=1, trunk=1.5):
    """A garden tree: an olive by default."""
    g = np.random.default_rng(seed); top = Vector((x, y, z + trunk * s)); tube([(x, y, z), (x + .06 * s, y + .03 * s, z + trunk * .5 * s), tuple(top)], .075 * s, 'bark'); pts = []
    for k in range(7):
        a = k * 2.4; e = top + Vector((math.cos(a) * .75, math.sin(a) * .75, .55 + .35 * (k % 3))) * s; tube([tuple(top - Vector((0, 0, .15 * s))), tuple(top.lerp(e, .5) + Vector((0, 0, .1 * s))), tuple(e)], .028 * s, 'bark')
        pts.append(blob(tuple(e), (.62 * s, .62 * s, .48 * s), n // 7, seed + k))
    leaves(np.vstack(pts), .10 * s, m, narrow=.3 if m == 'olive leaf' else .5, seed=seed)


def palm(x, y, h=5., z=0., s=1., seed=1):
    g = np.random.default_rng(seed); lean = g.uniform(-.2, .2)
    lathe([(.2 * s, 0), (.15 * s, .3)] + [(.13 * s + .012 * (i % 2), .3 + (h - .3) * i / 40) for i in range(1, 41)], 'bark', (x, y, z)); v, f = [], []
    for i in range(34):
        a = i * 2.4; up = 1.15 - 1.75 * i / 34 + g.uniform(-.1, .1); L = 2.1 * s * g.uniform(.85, 1.1); p = Vector((x, y, z + h)); d = Vector((math.cos(a) * math.cos(up), math.sin(a) * math.cos(up), math.sin(up))); path = []
        for j in range(15): path.append(p.copy()); p = p + d * L / 14; d = (d - Vector((0, 0, .095))).normalized()
        tube([tuple(q) for q in path[::3]], .012 * s, 'leaf')
        for j in range(2, 14):
            t = path[min(j + 1, 14)] - path[j - 1]; t.normalize(); side = t.cross(Vector((0, 0, 1))).normalized(); l = .55 * s * math.sin(pi * (j + 1) / 16) ** .6
            for sg in (-1, 1):
                for q in (0, .5): b = path[j] + t * q * L / 14; e = b + (side * sg * .8 + t * .6 - Vector((0, 0, .28))).normalized() * l; k = len(v); w = t * .022 * s; v += [tuple(b - w), tuple(b + w), tuple(e)]; f.append((k, k + 1, k + 2))
    mesh(v, f, 'leaf')


def lawn(x0, x1, y0, y1, z=0., tufts=0, seed=1):
    box(x0, x1, y0, y1, z - .1, z, 'lawn', 0)
    if tufts:
        g = np.random.default_rng(seed); n = int((x1 - x0) * (y1 - y0) * tufts); v, f = [], []; q = g.random((n, 5))
        for a, b, c, d, e in q:
            px, py, h, t = x0 + (x1 - x0) * a, y0 + (y1 - y0) * b, .03 + .035 * c, d * 6.283; ox, oy = math.cos(t), math.sin(t); k = len(v)
            v += [(px - oy * .004, py + ox * .004, z), (px + oy * .004, py - ox * .004, z), (px + ox * h * .5, py + oy * h * .5, z + h)]; f.append((k, k + 1, k + 2))
        mesh(v, f, 'lawn')


def garden_view(w, u0, u1, depth=9., seed=1, pool=False, z=-.02):
    """What a large window shows: lawn, a white garden wall, hedges, trees and a palm."""
    axis, pos, face = w; P = wp(w)
    def b(a0, a1, d0, d1, z0, z1, m): wb(w, a0, a1, -d1, -d0, z0, z1, m, 0)
    b(u0 - 9, u1 + 9, .2, 2.2, z - .1, z, 'travertine'); b(u0 - 9, u1 + 9, 2.2, depth, z - .1, z, 'lawn'); b(u0 - 9, u1 + 9, depth, depth + .2, z, 2.1, 'facade')
    if pool: b(u0 - .5, u1 + 1.5, 3.2, 6.2, z, z + .03, 'quartz'); b(u0 - .2, u1 + 1.2, 3.5, 5.9, z, z + .035, 'water')
    r = np.random.default_rng(seed)
    for k in range(6): q = P(u0 - 3 + (u1 - u0 + 6) * (k + r.random()) / 6, -depth + .6, 0); bush(q[0], q[1], z, .6, .9 + .5 * r.random(), 900, 'leaf', .11, seed + k, 'bract' if k % 3 == 0 else None)
    q = P(u0 - .3, -depth + 1.7, 0); tree(q[0], q[1], z, 1.25, seed=seed); q = P(u1 + .6, -depth - 1.6, 0); palm(q[0], q[1], 5.2, z, 1.1, seed); q = P(u1 - .2, -depth + 1.3, 0); blades(q[0], q[1], z, .5, .9, 90, 'olive leaf', .06, seed)


def sky(kind='day'):
    if kind == 'day': world((.10, .27, .68), (.62, .76, .92), 1.1, ((.92, .96, 1), 1.1))
    if kind == 'evening': world((.10, .20, .45), (.95, .62, .40), 1.0, ((1, .90, .82), 1.0))


def sea(z=-22.): mesh([(-9000, -15000, z), (9000, -15000, z), (9000, 15000, z), (-9000, 15000, z)], [(0, 1, 2, 3)], 'sea')


def coast(z=-22.):
    xs = np.linspace(-2600, 2600, 160); e = 330 * np.exp(-((xs - 500) / 260) ** 2) + 285 * np.exp(-((xs - 1000) / 240) ** 2) + 70 * np.exp(-((xs - 700) / 900) ** 2) + 60 * np.exp(-((xs + 1500) / 700) ** 2) + 9 * np.sin(xs / 37) + 6 * np.sin(xs / 17)
    mesh([(x, 3300, z) for x in xs] + [(x, 3300, z + max(0, a)) for x, a in zip(xs, e)], [(i, i + 1, i + 161, i + 160) for i in range(159)], 'hill')


def city(ground=-14., y0=14., y1=85., half=70., seed=1, n=44, floors=(2, 6), clear=None):
    """White apartment blocks of a Tunisian suburb, with balconies, water tanks and trees between them."""
    g = np.random.default_rng(seed); box(-400, 400, y0 - 60, 700, ground - .5, ground, 'street', 0); done = []; tries = 0
    walls = ['facade', mat('facade sable', (.72, .62, .48), .9), mat('facade grise', (.55, .545, .53), .9), 'facade']
    while len(done) < n and tries < 2000:
        tries += 1; x, y = g.uniform(-half, half), g.uniform(y0, y1); w, d = g.uniform(8, 14), g.uniform(8, 12)
        if any(abs(x - a) < (w + b) / 2 + 2.5 and abs(y - c) < (d + e) / 2 + 4 for a, c, b, e in done): continue
        done.append((x, y, w, d)); k = int(g.integers(*floors)); m = walls[g.integers(4)]; h = k * 3.1 + 1; box(x - w / 2, x + w / 2, y - d / 2, y + d / 2, ground, ground + h, m, 0); f = y - d / 2
        for i in range(k):
            z = ground + 1.2 + i * 3.1; box(x - w * .42, x - w * .08, f - .04, f, z + .1, z + 2.0, 'window glass', 0); box(x + w * .1, x + w * .4, f - .04, f, z + .1, z + 2.0, 'window glass', 0)
            box(x - w * .46, x + w * .02, f - 1.2, f, z - .35, z - .15, m, 0); box(x - w * .46, x + w * .02, f - 1.2, f - 1.12, z - .15, z + .75, m if (i + k) % 2 else 'window glass', 0)
        for q in range(2): cyl((x + (q - .3) * 3, y, ground + h + .8), .55, 1.3, 'white lacquer'); box(x + q * 2 - 2, x + q * 2 - 1.4, y + 1, y + 2.4, ground + h, ground + h + 1.2, m, 0)
    for k in range(40): x, y = g.uniform(-half, half), g.uniform(y0 - 6, y1); leaves(blob((x, y, ground + 3.5), (2, 2, 2.4), 420, k), .7, 'leaf', seed=k)


def outdoor_sofa(w=2.2, frame_m='teak', m='boucle', pillows=('rust cloth', 'sand cloth'), back=True):
    x = w / 2; box(-x, x, -.85, 0, .16, .24, frame_m, .006); n = max(1, round(w / .75)); s = (w - .1) / n
    for a in (-x + .05, x - .05):
        for b in (-.8, -.05): box(a - .035, a + .035, b - .035, b + .035, 0, .16, frame_m, .003)
    if back: box(-x, x, -.05, 0, .24, .66, frame_m, .006)
    for i in range(n):
        a = -x + .05 + s * i; soft(a + .004, a + s - .004, -.84, -.06, .24, .4, m, .05)
        if back: soft(a + .012, a + s - .012, -.24, -.06, .38, .76, m, .07)
    for k, c in enumerate(pillows): cushion(((-1) ** k * (x - .32), -.36, .58), .42, .42, .15, c, (-.28, 0, (-1) ** k * .25))


def lounger(m='boucle', frame_m='teaky'):
    box(-.33, .33, -1.9, 0, .22, .28, frame_m, .006); soft(-.31, .31, -1.88, -.62, .28, .37, m, .035); o = soft(-.31, .31, -.36, .36, -.045, .045, m, .035); o.rotation_euler = (.62, 0, 0); o.location = (0, -.33, .52)
    for a in (-.28, .28):
        for b in (-1.8, -.1): box(a - .03, a + .03, b - .03, b + .03, 0, .22, frame_m, .003)


def pergola(x0, x1, y0, y1, h, m='black metal', slat='teaky', n=22, t=.07, posts=((0, 0), (1, 0), (0, 1), (1, 1))):
    """A flat metal frame with a slatted roof."""
    for a, b in posts: x, y = (x0, x1)[a], (y0, y1)[b]; box(x - t, x + t, y - t, y + t, 0, h, m, .004)
    for y in (y0, y1): box(x0 - t, x1 + t, y - t, y + t, h, h + .16, m, .004)
    for x in (x0, x1): box(x - t, x + t, y0, y1, h, h + .16, m, .004)
    for k in range(n): x = x0 + (x1 - x0) * (k + .5) / n; box(x - .02, x + .02, y0, y1, h + .03, h + .14, slat, .002)


def string_lights(points, sag=.25, n=9):
    for a, b in zip(points, points[1:]):
        a, b = Vector(a), Vector(b); q = lambda t: tuple(a.lerp(b, t) - Vector((0, 0, sag * 4 * t * (1 - t)))); tube([q(t) for t in np.linspace(0, 1, 12)], .004, 'black metal')
        for k in range(1, n): p = q(k / n); ball((p[0], p[1], p[2] - .05), .03, 'bulb')
