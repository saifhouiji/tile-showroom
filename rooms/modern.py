"""Contemporary models of each room, as built today in Tunisian villas and apartments."""
from furniture import *

R = rect_points


def day(direction=(.72, -.12, -.62), power=5):
    sky(); sun(direction, power)


# ================================================================ bathrooms

def salle_de_bain_douche():
    """Long room, a clay washstand, a walk-in shower across the end."""
    x0, x1, y0, y1, h, s = -1.25, 1.25, -1.6, 2.35, 2.7, 1.35
    floor(x0, x1, y0, y1); niche = R(-.35, .75, 1.15, 1.45)
    wall('y', y1, -1, x0, x1, h, [niche], group='mur2', edge='paint'); wall('y', y0, 1, x0, x1, h, [R(-.03, .83, 0, 2.15)], edge='paint')
    for x, f in ((x0, 1), (x1, -1)): wall('x', x, f, y0, s, h, edge='paint'); wall('x', x, f, s, y1, h, group='mur2', edge='paint')
    door(('y', y0, 1), .4); N, W, E = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1)
    wb(N, -.35, .75, -.12, -.1, 1.15, 1.45, 'oak', 0); wb(N, -.33, .73, -.09, -.08, 1.435, 1.445, 'led', 0); bottles(.3, y1 + .05, 1.15); bottles(-.2, y1 + .05, 1.15, ('concrete', 'white lacquer'))
    ceiling(x0, x1, y0, y1, h, .22, [(-.6, 1.85), (.6, 1.85), (.75, .2), (.75, -.8)], 26)
    screen(.0, x1, s - .005, s + .005, 2.1, 'brass'); rain_shower(E, 1.95, 'brass', hand=-.3); box(x0 + .2, x1 - .2, y1 - .1, y1 - .06, 0, .004, 'brass', 0)
    vanity(W, -.55, 1.05, 1, 'fronts low', 'worktop', z=.48, taps='brass'); lit_mirror(W, R(-.45, .95, 1.22, 2.1)); towels(x0 + .26, -.28, .865, 3)
    vase(x0 + .2, .9, .865, 'ceramic', .75, 'olive')
    toilet_hung(E, .55, 'brass')
    bar((x1 - .07, -.75, 1.45), (x1 - .07, -.1, 1.45), .009, 'brass'); [bar((x1, y, 1.45), (x1 - .07, y, 1.45), .009, 'brass') for y in (-.72, -.13)]; soft(x1 - .1, x1 - .04, -.62, -.24, .75, 1.46, 'sand cloth', .012)
    big_leaf(x1 - .32, 1.02, 0, .8, 'clay', 20)
    soft(-.75, .15, .55, 1.1, 0, .02, 'boucle', .008)
    area((.2, 1.85, 2.66), (.2, 1.85, 0), 1.6, .5, 16, (1, .93, .84)); day()
    return dict(cam=(.12, -1.1, 1.5), yaw=-.02, second='Douche', heights=[1.2, 2.1, 2.7])


def salle_de_bain_compacte():
    """The usual apartment bathroom: under five square metres, bath with a shower."""
    x0, x1, y0, y1, h, t = -.95, .95, -1.35, 1.5, 2.55, .76
    floor(x0, x1, y0, y1)
    wall('y', y1, -1, x0, x1, h, [R(.2, .7, 1.75, 2.3)], group='mur2', edge='paint'); wall('y', y0, 1, x0, x1, h, [R(-.6, .2, 0, 2.1)], edge='paint')
    for x, f in ((x0, 1), (x1, -1)): wall('x', x, f, y0, t, h, edge='paint'); wall('x', x, f, t, y1, h, group='mur2', edge='paint')
    wall('y', t, -1, x0, x1, .54, thick=.06, group='mur2', edge='ceramic'); N, W, E = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1)
    door(('y', y0, 1), -.2, .4, 2.1, 'white lacquer'); bay(N, .2, .7, 1.75, 2.3, 1, 'white lacquer', 32, bar_w=.045)
    # Bath built into the end of the room
    z = .56
    for q in ((x0, x1, t - .01, t + .06), (x0, x1, y1 - .06, y1), (x0, x0 + .08, t + .06, y1 - .06), (x1 - .08, x1, t + .06, y1 - .06)): box(*q, z - .03, z, 'ceramic', .008)
    loft([(0, 0, .002, .90, .325, 16), (0, 0, -.03, .87, .31, 9), (0, 0, -.25, .82, .28, 6), (0, 0, -.41, .74, .23, 5)], 'ceramic', (0, (t + y1) / 2, z - .004), cap=(False, False)); box(-.8, .8, t + .1, y1 - .1, z - .42, z - .4, 'ceramic', 0)
    box(-.02 - .9, -.12, t + .02, t + .028, z, 2.0, glass(), 0); box(-.125, -.115, t + .015, t + .033, z, 2.0, 'chrome', 0)
    rain_shower(W, 1.12, 'chrome', 2.12, .25)
    vanity(W, -.32, .56, 1, 'fronts low', 'worktop', .42, .44, .44, 'chrome', drawers=2)
    lit_mirror(W, pill(.12, 1.18, 2.1, .3), True); toilet_hung(E, .3, 'chrome')
    wb(E, .02, .58, 0, .16, 1.24, 1.265, 'oaky'); vase(x1 - .08, .45, 1.265, 'clay', .5, 'olive'); bottles(x1 - .08, .1, 1.265, ('ceramic', 'sage'), turn=True)
    # Washing machine under a top, by the door
    box(x1 - .6, x1, -1.05, -.42, 0, .86, 'white lacquer', .008); box(x1 - .62, x1, -1.07, -.40, .86, .89, 'oaky'); cylw(('x', x1 - .6, -1), -.735, .45, .19, .02, 'chrome'); cylw(('x', x1 - .6, -1), -.735, .45, .15, .03, 'screen'); lathe([(.14, 0), (.19, .16), (.18, .16), (.13, .02)], 'rattan', (x1 - .3, -.73, .89)); towels(x1 - .3, -.73, .95, 2, w=.24, d=.2)
    soft(-.3, .35, .1, .62, 0, .018, 'sand cloth', .008); ceiling(x0, x1, y0, y1, h, 0, [(-.4, 1.1), (.4, 1.1), (-.4, .1), (.4, .1), (0, -.8)], 24)
    sky()
    return dict(cam=(.12, -.92, 1.5), yaw=-.02, pitch=-.2, second='Baignoire', heights=[1.2, 2.1, 2.55])


def salle_de_bain_familiale():
    """Soft blue and oak, a bath along the window side with its shower."""
    x0, x1, y0, y1, h, e, f = -1.5, 1.5, -1.9, 1.65, 2.7, .72, -.1
    floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, n=[R(-.62, .3, 1.2, 2.25)], s=[R(-.43, .43, 0, 2.15)], group=dict(n='mur2', e='mur2')); N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    bay(N, -.62, .3, 1.2, 2.25, 1, 'white lacquer', 60); door(S, 0, m='white lacquer', handle='brass')
    # Bath built in along the right wall
    z = .56; wall('x', e, -1, f + .002, y1, .54, thick=.06, group='mur2', edge='ceramic'); wall('y', f, -1, e + .002, x1, .54, thick=.06, group='mur2', edge='ceramic'); box(e + .003, e + .05, f + .003, f + .05, 0, .53, 'ceramic', 0)
    for q in ((e - .01, e + .07, f - .01, y1), (x1 - .07, x1, f - .01, y1), (e + .07, x1 - .07, f - .01, f + .09), (e + .07, x1 - .07, y1 - .09, y1)): box(*q, z - .03, z, 'ceramic', .008)
    loft([(0, 0, .002, .33, .80, 16), (0, 0, -.03, .315, .77, 9), (0, 0, -.25, .28, .72, 6), (0, 0, -.41, .23, .64, 5)], 'ceramic', ((e + x1) / 2 + .003, (f + y1) / 2, z - .004), cap=(False, False)); box(e + .1, x1 - .1, f + .15, y1 - .15, z - .42, z - .4, 'ceramic', 0)
    box(e + .02, e + .028, y1 - .85, y1, z, 2.0, glass(), 0); box(e + .015, e + .033, y1 - .86, y1 - .85, z, 2.0, 'brass', 0); rain_shower(N, 1.1, 'brass', 2.1, .22)
    wb(E, f, .75, 0, .14, 1.3, 1.33, 'oaky'); bottles(x1 - .07, .35, 1.33, turn=True); vase(x1 - .07, .02, 1.33, 'clay', .5, 'olive')
    vanity(W, .05, 1.35, 1, 'fronts low', 'worktop', .44, .4, .5, 'brass', drawers=2); lit_mirror(W, circle(.7, 1.68, .42), True); vase(x0 + .2, 1.18, .865, 'ceramic', .7, 'olive'); towels(x0 + .26, .22, .865, 3, ('white cloth', 'rust cloth', 'white cloth'), w=.3)
    [wall_lamp(W, u, 1.75, 'brass') for u in (.12, 1.28)]
    toilet_hung(W, -.5, 'brass'); art(W, -.5, 1.65, .5, .65, 4)
    lathe([(.17, 0), (.21, .48), (.2, .48), (.15, .03)], 'rattan', (-.95 + .55, y1 - .3, 0)); soft(-.58, -.24, y1 - .46, y1 - .16, .42, .52, 'white cloth', .04); tall_plant(.28, y1 - .3, 0, .85, 'clay')
    soft(-.25, .5, .25, 1.0, 0, .02, 'boucle', .008); drum(.42, -.02, .16, .42, 'oak'); towels(.42, -.02, .42, 2, w=.26, d=.2)
    for k in (0, 1): bar((x1, -.95 + .35 * k, 1.6), (x1 - .07, -.95 + .35 * k, 1.6), .012, 'brass')
    soft(x1 - .1, x1 - .035, -1.08, -.78, .75, 1.61, 'white cloth', .02); soft(x1 - .1, x1 - .035, -.73, -.43, .85, 1.61, 'sand cloth', .02)
    ceiling(x0, x1, y0, y1, h, 0, [(-.7, .9), (.6, .9), (-.7, -.4), (.6, -.6)], 34); day((-.2, -.75, -.5), 4)
    return dict(cam=(-.05, -1.4, 1.52), yaw=.02, pitch=-.14, second='Baignoire', heights=[1.2, 2.1, 2.7])


# ================================================================ kitchens

def cuisine_en_l():
    """An apartment kitchen in sage green: two walls used to the full and a small table."""
    x0, x1, y0, y1, h = -1.6, 1.6, -2.0, 1.55, 2.7
    floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, n=[R(-.55, .55, 1.12, 2.2)], s=[R(.4, 1.26, 0, 2.15)], group=dict(n='mur2', w='mur2'))
    N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1); bay(N, -.55, .55, 1.12, 2.2, 2, 'white lacquer', 70); door(S, .83, m='white lacquer')
    units(N, x0, x1, 5, 'fronts low', top='worktop', drawers=(3,)); units(W, -1.15, y1 - .6, 3, 'fronts low', top='worktop', drawers=(1,))
    uppers(W, -1.15, -.42, 2, 'fronts high', 1.5, 2.3); uppers(W, .2, y1, 3, 'fronts high', 1.5, 2.3); uppers(N, .72, x1, 2, 'fronts high', 1.5, 2.3); hob(x0 + .3, -.11, .89, .46, .56); wb(W, -.41, .19, 0, .3, 1.62, 1.68, 'steel'); wb(W, -.25, .03, 0, .24, 1.68, h, 'steel')
    sink(N, 0, .89, .7, 'ceramic', 'brass'); oven(W, -.40, .18, .22, .6, .56)
    lathe([(.1, 0), (.115, .02), (.115, .12), (.11, .125), (.02, .135), (.02, .16), (.001, .16)], 'rust cloth', (x0 + .3, -.02, .9)); board(1.05, y1 - .3, .89, .2); bottles(-1.35, y1 - .16, .89, ('olive', 'clay', 'ceramic')); vase(.72, y1 - .2, .89, 'glaze green', .7, 'olive'); fruit_bowl(x0 + .3, .62, .89, 'ceramic', 'orange', .15)
    # Pots of herbs in the window
    for k in range(3): pot(-.35 + k * .35 + (.0), y1 + .05, .05, .09, 'clay', 1.12); bush(-.35 + k * .35, y1 + .05, 1.2, .07, .15, 120, 'leaf', .04, k)
    tall(E, .1, .8, 1, 'fronts high', 2.3, .62); round_table(.95, -.72, .42, .74, 'oakh', 'oak'); chair(.42, -.62, pi / 2 + .15, 'sand cloth'); chair(.98, -1.36, pi, 'sand cloth'); vase(1.05, -.62, .74, 'ceramic', .6, 'olive', 3); pendant(.95, -.72, 1.62, h, 'rattan', 'oak', .85)
    wb(E, -1.35, -.15, 0, .2, 1.6, 1.63, 'oaky'); dishes(E, -1.3, -.2, .1, 1.63, 5)
    ceiling(x0, x1, y0, y1, h, 0, [(-.7, .7), (.3, .7), (-.7, -.5), (-.7, -1.5)], 34); day((-.25, -.72, -.5), 4)
    return dict(cam=(.25, -1.35, 1.55), yaw=-.22, second='Crédence', heights=[1.5, 2.2, 2.7])


def cuisine_jardin():
    """Open to the garden: plaster hood, soft arches, clay-coloured fronts."""
    x0, x1, y0, y1, h = -2.3, 2.3, -2.3, 2.0, 2.95
    floor(x0, x1, y0, y1); nich = [arch_points(c, .34, 1.98, .34, 1.35) for c in (-1.65, 1.65)]
    shell(x0, x1, y0, y1, h, n=nich, e=[R(-1.5, 1.1, 0, 2.4)], s=[R(-1.3, -.4, 0, 2.2)], group=dict(n='mur2')); N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    bay(E, -1.5, 1.1, 0, 2.4, 3, 'white lacquer', 150); garden_view(E, -1.5, 1.1, 9, 9); door(S, -.85, .45, 2.2)
    for k, c in enumerate((-1.65, 1.65)):
        box(c - .4, c + .4, y1 + .17, y1 + .2, 1.3, 2.4, 'paint', 0)
        for z in (1.35, 1.72, 2.03): box(c - .34, c + .34, y1 + .01, y1 + .17, z - .025, z, 'oakh', .002)
        for z in (1.35, 1.72): dishes(N, c - .33, c + .33, -.08, z, 3 + k + int(z * 9))
    for k in range(6): box(x0, x1, y0 + .35 + k * .72, y0 + .47 + k * .72, h - .14, h, 'oakh', .004)
    ceiling(x0, x1, y0, y1, h, 0, [], 52)
    units(N, x0, -.45, 3, 'fronts low', top='worktop', drawers=(2,)); units(N, .45, x1, 3, 'fronts low', top='worktop', drawers=(0,)); units(W, -.9, y1 - .6, 4, 'fronts low', top='worktop')
    # Cooker between the cupboards, under a rounded hood
    box(-.445, .445, y1 - .63, y1, .08, .9, 'white lacquer', .008); oven(N, -.41, .41, .2, .63, .52); hob(0, y1 - .3, .9, .86, .52); [cylw(('y', y1 - .63, -1), -.3 + k * .15, .82, .02, .035, 'brass') for k in range(5)]
    loft([(0, 0, 1.68, .58, .29, 10), (0, 0, 1.9, .58, .29, 10), (0, .03, 2.15, .46, .25, 7), (0, .05, h, .36, .22, 6)], 'paint', (0, y1 - .29, 0)); area((0, y1 - .3, 1.66), (0, y1 - .3, .9), .5, .2, 5, (1, .84, .64))
    sink(W, .35, .89, .7, 'ceramic', 'brass'); wb(W, -.8, 1.2, 0, .22, 1.55, 1.59, 'oaky'); dishes(W, -.75, 1.15, .11, 1.59, 12)
    lathe([(.09, 0), (.125, .03), (.13, .1), (.1, .16), (.105, .165), (.13, .25), (.135, .28), (.125, .285), (.09, .32), (.012, .35), (.014, .38), (.001, .385)], 'steel', (.2, y1 - .25, .906)); board(-.85, y1 - .3, .89, .1); fruit_bowl(1.05, y1 - .3, .89, 'ceramic'); vase(-2.0, y1 - .3, .89, 'ceramic', .9, 'olive'); bottles(.62, y1 - .14, .89, ('olive', 'clay'))
    # Family table towards the garden
    box(.35, 1.75, -.75, .15, .71, .75, 'oakh', .008); [box(x - .035, x + .035, y - .035, y + .035, 0, .71, 'oak') for x in (.45, 1.65) for y in (-.65, .05)]
    for x in (.72, 1.38): chair(x, .35, 0, 'boucle'); chair(x, -.95, pi, 'boucle')
    vase(1.25, -.3, .75, 'clay', .8, 'olive', 4); lathe([(.1, 0), (.17, .04), (.2, .08), (.19, .08), (.001, .02)], 'glaze green', (.8, -.3, .75)); pendant(1.05, -.3, 1.6, h, 'rattan', 'oak', 1.25); tall_plant(-1.9, -1.3, 0, 1.15, 'clay')
    day((-.70, .05, -.55), 5)
    return dict(cam=(-.55, -1.75, 1.58), yaw=.16, second='Crédence', heights=[1.6, 2.2, 2.95], exposure=0.86)


def plaster_hood(x, y1, top, h, w=1.16):
    loft([(0, 0, top, w / 2, .29, 10), (0, 0, top + .22, w / 2, .29, 10), (0, .03, top + .47, w * .4, .25, 7), (0, .05, h, w * .31, .22, 6)], 'paint', (x, y1 - .29, 0)); area((x, y1 - .3, top - .02), (x, y1 - .3, .9), .5, .2, 5, (1, .84, .64))


def cooker(x, y1, w=.445):
    N = ('y', y1, -1); box(x - w, x + w, y1 - .63, y1, .08, .9, 'white lacquer', .008); oven(N, x - w + .035, x + w - .035, .2, .63, .52); hob(x, y1 - .3, .9, w * 1.93, .52); [cylw(('y', y1 - .63, -1), x - .3 + k * .15, .82, .02, .035, 'brass') for k in range(5)]


def couscous_pot(x, y, z):
    lathe([(.09, 0), (.125, .03), (.13, .1), (.1, .16), (.105, .165), (.13, .25), (.135, .28), (.125, .285), (.09, .32), (.012, .35), (.014, .38), (.001, .385)], 'steel', (x, y, z))


def cuisine_en_u():
    """An apartment kitchen in warm sand, worktops on three sides around a window."""
    x0, x1, y0, y1, h = -1.55, 1.55, -2.1, 1.6, 2.7
    floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, n=[R(-.65, .65, 1.12, 2.2)], s=[R(-.43, .43, 0, 2.15)], group=dict(n='mur2', w='mur2', e='mur2')); N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    bay(N, -.65, .65, 1.12, 2.2, 2, 'white lacquer', 80); door(S, 0, m='white lacquer')
    units(N, x0, x1, 5, 'fronts low', top='worktop', drawers=(3,)); units(W, -.95, y1 - .6, 3, 'fronts low', top='worktop', drawers=(0,)); units(E, -.95, y1 - .6, 3, 'fronts low', top='worktop', drawers=(2,)); sink(N, 0, .89, .7, 'ceramic', 'brass')
    hob(x0 + .3, .07, .89, .46, .58); oven(W, -.25, .35, .22, .6, .56); wb(W, -.25, .37, 0, .3, 1.62, 1.68, 'steel'); wb(W, -.08, .2, 0, .24, 1.68, h, 'steel'); uppers(W, -.95, -.26, 2, 'fronts high', 1.5, 2.3); uppers(W, .38, y1, 3, 'fronts high', 1.5, 2.3)
    [wb(E, -.9, 1.5, 0, .22, z, z + .035, 'oaky') for z in (1.5, 1.92)]; wb(E, -.85, 1.45, .08, .095, 1.49, 1.5, 'led', 0); dishes(E, -.85, .3, .11, 1.535, 21); dishes(E, .5, 1.45, .11, 1.535, 22); dishes(E, -.4, 1.2, .11, 1.955, 23); vase(x1 - .11, -.7, 1.955, 'clay', .55, 'olive')
    lathe([(.1, 0), (.115, .02), (.115, .12), (.11, .125), (.02, .135), (.02, .16), (.001, .16)], 'glaze green', (x0 + .3, .2, .9)); board(x1 - .3, .15, .89, 1.4); fruit_bowl(x1 - .3, -.55, .89, 'ceramic'); vase(1.15, y1 - .2, .89, 'ceramic', .75, 'olive'); bottles(-1.3, y1 - .16, .89, ('olive', 'clay', 'ceramic'))
    for k in range(3): pot(-.4 + k * .4, y1 + .05, .05, .09, 'clay', 1.12); bush(-.4 + k * .4, y1 + .05, 1.2, .07, .15, 120, 'leaf', .04, k)
    rug(-.42, .42, -.9, .75, 'lines'); pendant(0, .2, 1.95, h, 'rattan', 'oak', .95); tall_plant(-1.2, -1.6, 0, .9, 'clay')
    ceiling(x0, x1, y0, y1, h, 0, [(-.6, .9), (.6, .9), (-.6, -.7), (.6, -.7)], 34); day((-.25, -.72, -.5), 4)
    return dict(cam=(0, -1.55, 1.56), yaw=0., pitch=-.16, second='Crédence', heights=[1.5, 2.2, 2.7])


def cuisine_bleue():
    """Soft blue, a plaster hood, open oak shelves and a round table."""
    x0, x1, y0, y1, h, c = -2.1, 2.1, -2.2, 1.7, 2.85, -.35
    floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, w=[R(-.55, .75, 1.12, 2.3)], s=[R(-1.4, -.5, 0, 2.2)], group=dict(n='mur2', w='mur2')); N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    bay(W, -.55, .75, 1.12, 2.3, 2, 'white lacquer', 95); garden_view(W, -.55, .75, 8, 5); door(S, -.95, .45, 2.2)
    units(N, x0, c - .45, 2, 'fronts low', top='worktop', drawers=(1,)); units(N, c + .45, 1.2, 2, 'fronts low', top='worktop', drawers=(0,)); units(W, -1.2, y1 - .6, 4, 'fronts low', top='worktop', drawers=(1,)); tall(N, 1.2, x1, 2, 'fronts high', 2.35, .62)
    cooker(c, y1); plaster_hood(c, y1, 1.7, h); couscous_pot(c + .2, y1 - .25, .906); sink(W, .1, .89, .7, 'ceramic', 'brass')
    for u0, u1 in ((x0 + .05, c - .68), (c + .68, 1.15)): [wb(N, u0, u1, 0, .22, z, z + .035, 'oakh') for z in (1.5, 1.92)]
    dishes(N, x0 + .1, c - .7, .11, 1.535, 31); dishes(N, x0 + .3, c - .7, .11, 1.955, 32); dishes(N, c + .7, 1.1, .11, 1.535, 33); vase(.95, y1 - .11, 1.955, 'clay', .55, 'olive'); books(N, c + .72, .11, 1.955, 7, 4)
    board(-1.2, y1 - .3, .89, .1); fruit_bowl(.75, y1 - .32, .89, 'ceramic'); bottles(.2, y1 - .14, .89, ('olive', 'clay')); vase(x0 + .3, 1.35, .89, 'ceramic', .75, 'olive')
    for k in range(3): pot(x0 - .05, -.3 + k * .4, .05, .09, 'clay', 1.12); bush(x0 - .05, -.3 + k * .4, 1.2, .07, .15, 120, 'leaf', .04, k)
    tx, ty = 1.1, -.45; round_table(tx, ty, .52); [chair(tx + .78 * math.cos(a), ty + .78 * math.sin(a), a - pi / 2, 'boucle') for a in (pi * .55, pi * 1.08, -.25)]; vase(tx + .05, ty + .05, .74, 'clay', .7, 'olive', 4); pendant(tx, ty, 1.62, h, 'rattan', 'oak', 1.15); art(E, -.45, 1.65, .7, .9, 6)
    ceiling(x0, x1, y0, y1, h, 0, [(-1.4, .8), (-.3, .8), (.7, .8), (-1.2, -.8)], 48); day((.70, .08, -.52), 4.5)
    return dict(cam=(-.3, -1.65, 1.57), yaw=.06, pitch=-.1, second='Crédence', heights=[1.5, 2.2, 2.85], exposure=.92)


def cuisine_banquette():
    """Cream and oak along one wall, a bench to eat on and an arched window."""
    x0, x1, y0, y1, h = -2.3, 2.3, -2.3, 1.8, 2.9
    aw = arch_points(-.15, .75, 1.6, .75, 0); floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, e=[aw], s=[R(-1.7, -.8, 0, 2.2)], group=dict(n='mur2')); N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    stand(plate(aw, [arch_points(-.15 + s * .36, .3, 1.95, .3, .06) for s in (-1, 1)], .05, M('white lacquer')), 'x', x1 + .12, -1, .05); wb(E, -.9, .6, -.17, -.165, 0, 2.4, glass(), 0); area((x1 + .6, -.15, 1.35), (0, -.15, .5), 1.4, 2.2, 120, (.93, .97, 1)); garden_view(E, -.9, .6, 9, 8)
    door(S, -1.25, .45, 2.2); [box(x0, x1, y0 + .4 + k * .9, y0 + .52 + k * .9, h - .14, h, 'oakh', .004) for k in range(5)]; ceiling(x0, x1, y0, y1, h, 0, [], 54)
    tall(N, x0, -1.5, 2, 'oak', 2.3, .62); units(N, -1.5, .15, 3, 'fronts low', top='worktop', drawers=(1,)); units(N, 1.05, x1, 2, 'fronts low', top='worktop', drawers=(1,)); cooker(.6, y1); plaster_hood(.6, y1, 1.7, h, 1.1)
    wb(N, -1.45, -.05, 0, .22, 1.52, 1.555, 'oakh'); wb(N, -1.4, -.1, .08, .095, 1.51, 1.52, 'led', 0); wb(N, 1.25, x1 - .05, 0, .22, 1.52, 1.555, 'oakh'); dishes(N, -1.4, -.35, .11, 1.555, 41); vase(-.2, y1 - .11, 1.555, 'clay', .5, 'olive'); dishes(N, 1.3, 2.2, .11, 1.555, 42)
    sink(N, -.72, .89, .7, 'ceramic', 'brass'); couscous_pot(.8, y1 - .25, .906); board(-1.25, y1 - .3, .89, .1); fruit_bowl(1.45, y1 - .32, .89, 'glaze green'); bottles(1.9, y1 - .15, .89, ('olive', 'clay', 'ceramic')); [bar((-1.5 + .55 * k + .47, y1 - .625, .62), (-1.5 + .55 * k + .47, y1 - .625, .76), .007, 'brass') for k in (0, 2)]
    # Bench with cushions along the left wall, table and two chairs
    box(x0, x0 + .5, -1.35, .75, 0, .4, 'oak', .004); soft(x0 + .02, x0 + .5, -1.33, .73, .4, .47, 'sand cloth', .03); [cushion((x0 + .12, y, .69), .43, .43, .14, c, (-.2, 0, pi / 2)) for y, c in ((-1.05, 'rust cloth'), (-.55, 'boucle'), (.0, 'green cloth'), (.48, 'boucle'))]
    box(x0 + .55, x0 + 1.3, -1.0, .45, .71, .75, 'oaky', .008); [box(x - .03, x + .03, y - .03, y + .03, 0, .71, 'oak') for x in (x0 + .63, x0 + 1.22) for y in (-.9, .35)]; [chair(x0 + 1.55, y, -pi / 2, 'boucle') for y in (-.62, .1)]
    vase(x0 + .9, -.05, .75, 'ceramic', .75, 'olive', 4); lathe([(.1, 0), (.17, .04), (.2, .08), (.19, .08), (.001, .02)], 'clay', (x0 + .92, -.55, .75)); pendant(x0 + .92, -.27, 1.6, h, 'rattan', 'oak', 1.2); art(W, -.3, 1.7, 1.0, .7, 7); tall_plant(1.85, -1.3, 0, 1.1, 'clay')
    day((-.70, .06, -.55), 5)
    return dict(cam=(.75, -1.8, 1.58), yaw=-.36, pitch=-.1, second='Crédence', heights=[1.5, 2.2, 2.9], exposure=.88)


# ================================================================ living rooms

def salon_villa():
    """A villa's reception room: stone wall between light oak battens, garden and pool behind glass."""
    x0, x1, y0, y1, h = -3.3, 3.3, -2.9, 2.9, 3.1
    floor(x0, x1, y0, y1); a = 1.45
    wall('y', y1, -1, x0, -a, h, edge='paint'); wall('y', y1, -1, a, x1, h, edge='paint'); wall('y', y1 - .06, -1, -a, a, h, thick=.26, group='mur2', edge='paint')
    shell(x0, x1, y0, y1, h, w=[R(-2.2, 2.1, 0, 2.7)], s=[R(1.0, 2.2, 0, 2.5)], skip='n'); N, W, E, S = ('y', y1 - .06, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    bay(W, -2.2, 2.1, 0, 2.7, 3, light=230); garden_view(W, -2.2, 2.1, 11, 3, True); curtain(W, 2.1, 2.8, .02, 3.0, waves=8); curtain(W, -2.8, -2.2, .02, 3.0, waves=8); door(S, 1.6, .6, 2.5, 'oak')
    slats(('y', y1, -1), -a - .85, -a, 0, h, 'oak'); slats(('y', y1, -1), a, a + .85, 0, h, 'oak'); ceiling(x0, x1, y0, y1, h, .6, [(-2.7, 2.6), (-.9, 2.6), (0, 2.6), (.9, 2.6), (2.7, 2.6)], 75)
    tv(N, 0, 1.45, 1.75); wb(N, -a - .3, a + .3, 0, .42, .28, .62, 'white lacquer'); wb(N, -a - .32, a + .32, 0, .44, .62, .65, 'oakh'); wb(N, -a - .2, a + .2, .06, .08, .262, .276, 'led', 0); books(N, -1.55, .2, .65, 9, 3); vase(1.45, y1 - .3, .65, 'clay', .9, 'pampas'); lathe([(.1, 0), (.16, .04), (.15, .04), (.001, .02)], 'clay', (-1.0, y1 - .27, .65))
    rug(-.75, .95, -.05, 1.35, 'plain')
    with at(2.75, .75, -pi / 2): sofa(2.9, 1.0, 'boucle', 3, pillows=('sand cloth', 'rust cloth'))
    with at(-1.75, .95, pi / 2 + .25): lounge_chair('sage cloth', 'oak')
    with at(-1.7, -.35, pi / 2 - .15): lounge_chair('sage cloth', 'oak')
    drum(.35, .75, .5, .32, 'travertine'); drum(-.3, .3, .32, .42, 'oak'); fruit_bowl(.45, .85, .32, 'ceramic', 'orange', .16); box(.1, .38, .45, .65, .32, .345, 'clay'); box(.12, .36, .47, .64, .345, .365, 'boucle'); tea_tray(-.3, .3, .42, .15)
    floor_lamp(2.7, 2.35, 1.65); tree(-2.75, 2.45, .3, .62, n=2600, trunk=1.5); round_pot(-2.75, 2.45, .24, .42, 'clay'); pendant(0, .6, 2.35, h, 'rattan', 'oak', 1.9); art(E, .75, 1.75, 1.5, 1.0, 11, 'oak')
    day((.70, .10, -.5), 5)
    return dict(cam=(.1, -1.9, 1.55), yaw=-.02, pitch=-.1, second='Mur TV', heights=[1.0, 1.4, 3.1], exposure=0.86)


def salon_claire():
    """The villa's sister: a tiled television wall beside one oak panel, the garden on the right."""
    x0, x1, y0, y1, h = -2.9, 2.9, -2.7, 2.6, 2.95; a, b = -1.15, 1.75
    floor(x0, x1, y0, y1); wall('y', y1, -1, x0, a, h, edge='paint'); wall('y', y1, -1, b, x1, h, edge='paint'); wall('y', y1 - .06, -1, a, b, h, thick=.26, group='mur2', edge='paint')
    shell(x0, x1, y0, y1, h, e=[R(-1.6, 1.5, 0, 2.5)], s=[R(-1.9, -.9, 0, 2.3)], skip='n'); N, W, E, S = ('y', y1 - .06, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1); B = ('y', y1, -1)
    bay(E, -1.6, 1.5, 0, 2.5, 3, 'white lacquer', 190); garden_view(E, -1.6, 1.5, 10, 17); curtain(E, -2.2, -1.6, .02, 2.86, waves=7); curtain(E, 1.5, 2.15, .02, 2.86, waves=7); door(S, -1.4, .5, 2.3)
    slats(B, x0 + .45, a, 0, h, 'oak'); c = (a + b) / 2; tv(N, c, 1.4, 1.6)
    wb(N, a - .5, b + .1, 0, .42, .26, .56, 'oak'); wb(N, a - .52, b + .12, 0, .44, .56, .59, 'travertine'); wb(N, a - .4, b, .06, .08, .242, .256, 'led', 0); [wb(N, a - .5 + k * .8 - .002, a - .5 + k * .8 + .002, .419, .421, .27, .55, 'black metal', 0) for k in (1, 2, 3)]
    books(N, -1.45, .2, .59, 8, 5); vase(-.85, y1 - .3, .59, 'ceramic', .8, 'olive'); lathe([(.1, 0), (.17, .04), (.16, .04), (.001, .02)], 'clay', (1.45, y1 - .28, .59))
    for z in (.95, 1.4, 1.85): wb(B, b + .12, x1 - .1, 0, .26, z, z + .035, 'oakh')
    dishes(B, b + .2, x1 - .35, .13, .985, 51); books(B, b + .2, .13, 1.435, 9, 6); vase(2.6, y1 - .13, 1.435, 'clay', .5, 'olive'); dishes(B, b + .25, x1 - .2, .13, 1.885, 52)
    rug(-.75, .95, -.15, 1.15, 'plain')
    with at(-2.35, .45, pi / 2): sofa(2.7, 1.0, 'sand cloth', 3, legs='oak', pillows=('boucle', 'sage cloth', 'boucle'))
    for y, r in ((.95, -pi / 2 - .3), (-.35, -pi / 2 + .2)):
        with at(1.65, y, r): lounge_chair('boucle', 'oak')
    drum(-.1, .55, .46, .32, 'oak'); cyl((-.1, .55, .33), .48, .025, 'oakh', n=80); drum(.5, .15, .3, .42, 'travertine'); tea_tray(.5, .15, .42, .15); vase(-.2, .65, .343, 'clay', .65, 'olive', 4); box(-.02, .24, .34, .52, .343, .37, 'sage')
    floor_lamp(-2.5, -1.25, 1.6, 'brass'); tall_plant(2.4, -2.2, 0, 1.25, 'clay'); pendant(.1, .5, 2.2, h, 'rattan', 'oak', 1.7); art(W, .45, 1.75, 1.3, .9, 6, 'oak')
    ceiling(x0, x1, y0, y1, h, .55, [(-2.2, 2.2), (-.8, 2.2), (.3, 2.2), (1.4, 2.2), (2.4, 2.2)], 66); day((-.70, .10, -.5), 4.5)
    return dict(cam=(.0, -1.85, 1.55), yaw=0., pitch=-.1, second='Mur TV', heights=[1.0, 1.4, 2.95], exposure=.87)


# ================================================================ halls

def hall_couloir():
    """An apartment corridor: panelled white doors, light along both sides of the ceiling, one wall to dress."""
    x0, x1, y0, y1, h = -.95, .95, -2.7, 2.4, 2.75; N, W, E, S = ('y', y1, -1), ('x', x0, 1), ('x', x1, -1), ('y', y0, 1)
    a, b, c = -.35, -1.1, 1.75                          # doors: left, right near, right far
    floor(x0, x1, y0, y1); shell(x0, x1, y0, y1, h, n=[R(-.45, .45, 0, 2.15)], s=[R(-.45, .45, 0, 2.15)], w=[R(a - .45, a + .45, 0, 2.15)], e=[R(b - .45, b + .45, 0, 2.15), R(c - .4, c + .4, 0, 2.15)], group=dict(e='mur2'))
    panel_door(N, 0, side=-1); panel_door(S, 0); panel_door(E, b, side=1); panel_door(E, c, .4, side=-1); panel_door(W, a, m='graphite', back=.2, side=1)
    for u in (a - .45, a + .43): wb(W, u, u + .02, -.2, 0, 0, 2.15, 'white lacquer', 0)
    wb(W, a - .45, a + .45, -.2, 0, 2.13, 2.15, 'white lacquer', 0); wb(N, -.03, .03, -.06, -.055, 1.52, 1.56, 'black metal', 0)
    # Skirting between the casings
    for w, runs in ((W, ((y0, a - .55), (a + .55, y1))), (E, ((y0, b - .55), (b + .55, c - .5), (c + .5, y1))), (N, ((x0, -.55), (.55, x1))), (S, ((x0, -.55), (.55, x1)))):
        for u0, u1 in runs: wb(w, u0, u1, 0, .016, 0, .12, 'white lacquer', .003); wb(w, u0, u1, .0, .01, .12, .135, 'white lacquer', .003)
    # Lowered ceiling with a strip of light along both walls
    z = 2.62; box(x0 - .2, x1 + .2, y0 - .2, y1 + .2, h, h + .1, 'paint', 0); box(x0 + .1, x1 - .1, y0, y1, z, z + .06, 'paint', .002)
    for s in (-1, 1): box(*sorted((s * .95, s * .86)), y0, y1, z + .075, z + .085, 'led soft', 0); area((s * .9, -.15, z + .05), (s * .9, -.15, 0), .07, 5, 7, (1, .92, .80))
    for y in (-1.9, -.75, .4, 1.55): cyl((0, y, z - .002), .075, .008, 'black metal'); cyl((0, y, z - .006), .058, .006, 'spot'); area((0, y, z - .03), (0, y, 0), .12, .12, 4.5, (1, .96, .90))
    # Radiator with a vase, switch and thermostat
    r0, r1 = 1.1, 1.9; wb(W, r0, r1, .04, .17, .14, .92, 'graphite', .012); [wb(W, r0 + .03 + k * .05, r0 + .055 + k * .05, .035, .175, .915, .925, 'black metal', 0) for k in range(15)]; [wb(W, r0 + .02 + k * .066, r0 + .062 + k * .066, .17, .178, .18, .88, 'graphite', .004) for k in range(12)]
    cylw(W, r0 + .06, .1, .012, .1, 'steel'); vase(x0 + .11, 1.6, .92, 'sage', 1.0, 'olive'); wb(W, .5, .58, 0, .02, 1.42, 1.54, 'white lacquer', .004); wb(W, .515, .565, .02, .022, 1.48, 1.525, 'screen', 0); wb(W, .5, .58, 0, .012, 1.02, 1.12, 'white lacquer', .004)
    return dict(cam=(0, -1.95, 1.5), yaw=0., pitch=-.06, second='Mur décor', heights=[1.1, 1.5, 2.75], exposure=1.35)


# ================================================================ gardens

def interior_glow(x0, x1, y, h, depth=3.4, side=1):
    """The lit room behind a large window; `side` is the direction in which it lies along y."""
    Y = lambda a, b: sorted((y + side * a, y + side * b)); u0, u1, top, m = x0 - .6, x1 + .6, h + .3, (x0 + x1) / 2
    box(u0, u1, *Y(depth, depth + .1), -.1, top, 'paint', 0); box(u0, u1, *Y(.2, depth), -.12, 0, 'oakh', 0); box(u0, u1, *Y(.2, depth), top, top + .08, 'paint', 0)
    for u in (u0 - .1, u1): box(u, u + .1, *Y(.2, depth), -.1, top, 'paint', 0)
    area((m, y + side * depth / 2, top - .05), (m, y + side * depth / 2, 0), 2, 1.5, 70, (1, .83, .62))
    with at(m, y + side * (depth - .1), 0 if side > 0 else pi): sofa(min(2.4, x1 - x0), .9, 'sand cloth', 3)
    pendant(m, y + side * depth * .5, 1.9, top, 'globe', s=1.4); art(('y', y + side * depth, -side), m, 1.7, 1.2, .8, 9)


def jardin_simple():
    """A small family garden: a lawn, a tiled terrace by the house and a low wall behind."""
    x0, x1, y0, y1, t, h = -2.9, 2.9, -2.6, 3.9, 1.0, 1.9
    floor(x0, x1, y0, t); lawn(x0, x1, t, y1, 0, 2600, 1); box(x0, x1, t - .02, t + .04, -.05, .012, 'travertine', .003)
    wall('y', y1, -1, x0, x1, h, group='mur2', edge='facade'); wall('x', x0, 1, y0, y1, h, edge='facade'); wall('x', x1, -1, y0, y1, h, edge='facade')
    for q in ((x0 - .22, x0 + .03, y0, y1), (x1 - .03, x1 + .22, y0, y1), (x0 - .22, x1 + .22, y1 - .03, y1 + .22)): box(*q, h, h + .06, 'travertine', .005)
    # The house behind the visitor
    S = ('y', y0, 1); wall('y', y0, 1, x0, x1, 3.0, [R(-1.2, 1.2, 0, 2.3)], thick=.25, edge='facade'); bay(S, -1.2, 1.2, 0, 2.3, 2, 'white lacquer'); interior_glow(-1.2, 1.2, y0, 2.3, side=-1); box(x0 - .1, x1 + .1, y0 - 5, y0 + .5, 3.0, 3.2, 'facade', .01); [wall_lamp(S, u, 1.95, 'brass') for u in (-1.6, 1.6)]
    # Low planting along the wall, one small olive tree
    for k in range(9): bush(x0 + .5 + .6 * k, y1 - .28, 0, .24, .42 + .1 * (k % 3), 520, 'leaf' if k % 2 else 'olive leaf', .055, k, 'jasmine' if k % 3 == 1 else None)
    tree(1.75, 2.7, 0, .8, n=4200, seed=6, trunk=1.35); cyl((1.75, 2.7, .01), .32, .03, 'gravel')
    round_pot(-2.5, .55, .22, .42, 'clay'); bush(-2.5, .55, .36, .3, .55, 700, 'leaf', .06, 3, 'jasmine'); round_pot(-2.05, .7, .15, .28, 'clay'); blades(-2.05, .7, .24, .14, .5, 40, 'leaf', .04, 5, .4)
    # Two chairs and a small table
    with at(-1.35, .25, pi / 2 - .35): lounge_chair('boucle', 'teak')
    with at(1.5, .3, -pi / 2 + .35): lounge_chair('sage cloth', 'teak')
    drum(-.45, .5, .24, .4, 'teak'); tea_tray(-.45, .5, .4, .13)
    sky(); sun((.42, .42, -.80), 2.9)
    return dict(cam=(.1, -1.95, 1.58), yaw=0., pitch=-.16, second='Mur du fond', heights=[1.0, 1.4, 1.9], exposure=.85)


# ================================================================ balconies

def balcon_simple():
    """A plain apartment balcony: a tiled parapet with a rail, two chairs and a few plants."""
    x0, x1, y0, y1, h, p = -2.0, 2.0, -1.35, 1.15, 2.7, .7
    floor(x0, x1, y0, y1); wall('y', y0, 1, x0, x1, h, [R(-1.1, 1.1, 0, 2.3)], edge='facade'); wall('x', x0, 1, y0, y1, h, edge='facade'); wall('x', x1, -1, y0, y1, h, edge='facade'); wall('y', y1, -1, x0, x1, p, thick=.14, group='mur2', edge='facade')
    box(x0, x1, y1 - .03, y1 + .17, p, p + .035, 'travertine', .004); box(x0 - .2, x1 + .2, y0 - .2, y1 + .2, h, h + .2, 'facade', 0); S = ('y', y0, 1); bay(S, -1.1, 1.1, 0, 2.3, 2, 'white lacquer'); interior_glow(-1.1, 1.1, y0, 2.3, side=-1); [wall_lamp(S, u, 1.95, 'brass') for u in (-1.5, 1.5)]
    bar((x0, y1 + .07, 1.02), (x1, y1 + .07, 1.02), .022, 'teak'); [bar((x, y1 + .07, p + .03), (x, y1 + .07, 1.02), .009, 'white lacquer') for x in (-1.98, -1, 0, 1, 1.98)]
    with at(1.4, .5, -pi / 2 + .3): lounge_chair('boucle', 'teak')
    with at(1.4, -.72, -pi / 2 - .2): lounge_chair('sage cloth', 'teak')
    drum(1.5, -.1, .19, .4, 'teak'); tea_tray(1.5, -.1, .4, .11)
    round_pot(-1.72, .85, .18, .34, 'clay'); big_leaf(-1.72, .85, .0, .75, 'clay'); round_pot(.72, .93, .13, .26, 'clay'); bush(.72, .93, .23, .17, .4, 450, 'leaf', .05, 4, 'jasmine'); [(round_pot(x, y1 + .07, .07, .12, 'clay', p + .035), blades(x, y1 + .07, p + .14, .08, .24, 40, 'leaf', .014, int(x * 9 + 20), .9)) for x in (-.5, -.2)]
    city(-13, 16, 90, 75, 3, 46); sky(); sun((.42, -.50, -.62), 2.7)
    return dict(cam=(-1.35, -1.0, 1.55), yaw=.72, pitch=-.32, second='Muret', heights=[1.1, 1.8, 2.7], exposure=.84)


ROOMS = [salle_de_bain_compacte, salle_de_bain_douche, salle_de_bain_familiale, cuisine_en_l, cuisine_jardin, cuisine_en_u, cuisine_bleue, cuisine_banquette,
         salon_villa, salon_claire, hall_couloir, jardin_simple, balcon_simple]
