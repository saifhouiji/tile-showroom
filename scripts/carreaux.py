"""Draws the invented patterned tiles used as examples. Run with: python carreaux.py <output folder>"""
import math, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

S, OUT = 1536, 512
BLUE, NIGHT, GREEN, OCHRE, WHITE, TURQ, RED = '#1d4f91', '#16305c', '#2f7a4b', '#d9992b', '#f3eee0', '#3f9aa6', '#a63a2a'
rng = np.random.default_rng(5)


def star(d, c, r, points, inner, fill, turn=0.):
    d.polygon([(c[0] + (r if k % 2 == 0 else r * inner) * math.cos(math.pi * k / points + turn), c[1] + (r if k % 2 == 0 else r * inner) * math.sin(math.pi * k / points + turn)) for k in range(points * 2)], fill=fill)


def disc(d, c, r, fill): d.ellipse([c[0] - r, c[1] - r, c[0] + r, c[1] + r], fill=fill)


def petal(d, c, a, r0, r1, w, fill):
    pts = []
    for s in (1, -1):
        for t in np.linspace(0, 1, 30)[::s]:
            r = r0 + (r1 - r0) * t; q = s * w * math.sin(math.pi * t ** .8)
            pts.append((c[0] + r * math.cos(a) - q * math.sin(a), c[1] + r * math.sin(a) + q * math.cos(a)))
    d.polygon(pts, fill=fill)


def noise(cells, seed):
    g = np.random.default_rng(seed).random((cells, cells)).astype(np.float32)
    return np.asarray(Image.fromarray((g * 255).astype(np.uint8)).resize((OUT, OUT), Image.BICUBIC), np.float32) / 255 - .5


def glaze(im, seed, amount=.07, hand=True):
    """Hand-made look: softened outlines, uneven glaze, darker rim."""
    a = np.asarray(im.resize((OUT, OUT), Image.LANCZOS).filter(ImageFilter.GaussianBlur(.7)), np.float32) / 255
    y, x = np.mgrid[:OUT, :OUT] / (OUT - 1); e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    k = 1 + amount * (noise(5, seed) + .6 * noise(14, seed + 1) + .4 * noise(60, seed + 2))
    if hand: k = k * (1 - .10 * np.exp(-e / .008))
    return Image.fromarray((np.clip(a * k[..., None], 0, 1) * 255).astype(np.uint8))


def etoile():
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im); c = (S / 2, S / 2)
    for q in [(0, 0), (S, 0), (0, S), (S, S)]:
        star(d, q, S * .30, 8, .72, GREEN); star(d, q, S * .235, 8, .72, WHITE); star(d, q, S * .17, 8, .72, OCHRE); disc(d, q, S * .06, NIGHT)
    star(d, c, S * .47, 8, .72, NIGHT); star(d, c, S * .435, 8, .72, WHITE); star(d, c, S * .39, 8, .72, BLUE)
    for k in range(8): petal(d, c, k * math.pi / 4 + math.pi / 8, S * .09, S * .30, S * .045, WHITE)
    for k in range(8): petal(d, c, k * math.pi / 4, S * .08, S * .26, S * .032, OCHRE)
    disc(d, c, S * .085, NIGHT); disc(d, c, S * .05, OCHRE)
    for a in range(4):
        m = (S / 2 + S / 2 * math.cos(a * math.pi / 2), S / 2 + S / 2 * math.sin(a * math.pi / 2)); star(d, m, S * .075, 4, .5, TURQ)
    return glaze(im, 1)


def rosace():
    """A quarter motif: four of them, each turned, make the full rose."""
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im); c = (S, S)
    disc(d, c, S * .97, BLUE); disc(d, c, S * .91, WHITE)
    for k in range(17): petal(d, c, math.pi + k * math.pi / 32, S * .70, S * .885, S * .034, BLUE if k % 2 else OCHRE)
    disc(d, c, S * .68, NIGHT); disc(d, c, S * .65, WHITE)
    for k in range(5): petal(d, c, math.pi + k * math.pi / 8, S * .18, S * .62, S * .095, GREEN); petal(d, c, math.pi + k * math.pi / 8, S * .22, S * .54, S * .045, WHITE)
    for k in range(4): petal(d, c, math.pi + (k + .5) * math.pi / 8, S * .36, S * .62, S * .035, BLUE)
    disc(d, c, S * .2, NIGHT); disc(d, c, S * .15, OCHRE)
    disc(d, (0, 0), S * .27, NIGHT); disc(d, (0, 0), S * .23, WHITE)
    for k in range(3): petal(d, (0, 0), k * math.pi / 4, S * .03, S * .21, S * .04, GREEN)
    disc(d, (0, 0), S * .06, OCHRE)
    return glaze(im, 11)


def triangle():
    im = Image.new('RGB', (S, S), WHITE); d = ImageDraw.Draw(im); d.polygon([(0, 0), (S, 0), (0, S)], fill='#2b6f47')
    return glaze(im, 21, .16)


def quadrilobe():
    im = Image.new('RGB', (S, S), BLUE); d = ImageDraw.Draw(im); c = S / 2; r = S * .235
    for k, col in ((1.12, WHITE), (1., '#cfdcec'), (.86, WHITE)):
        for x, y in ((-1, 0), (1, 0), (0, -1), (0, 1)): disc(d, (c + x * r, c + y * r), r * k, col)
        d.rectangle([c - r * k * .9, c - r * k * .9, c + r * k * .9, c + r * k * .9], fill=col)
    for k in range(4): petal(d, (c, c), k * math.pi / 2, S * .1, S * .42, S * .075, BLUE); petal(d, (c, c), k * math.pi / 2 + math.pi / 4, S * .09, S * .27, S * .045, TURQ)
    star(d, (c, c), S * .12, 8, .7, OCHRE); disc(d, (c, c), S * .045, NIGHT)
    for q in [(0, 0), (S, 0), (0, S), (S, S)]: disc(d, q, S * .17, WHITE); star(d, q, S * .14, 8, .6, OCHRE); disc(d, q, S * .05, NIGHT)
    return glaze(im, 31)


def ciment():
    G, C, K, T = '#8f9791', '#e6dfd0', '#3d4648', '#b4694a'
    im = Image.new('RGB', (S, S), C); d = ImageDraw.Draw(im); c = (S / 2, S / 2)
    for q in [(0, 0), (S, 0), (0, S), (S, S)]: star(d, q, S * .42, 4, .42, K, math.pi / 4); star(d, q, S * .16, 8, .7, T)
    star(d, c, S * .44, 8, .5, G); star(d, c, S * .30, 8, .55, C, math.pi / 8); star(d, c, S * .22, 8, .55, K); disc(d, c, S * .06, T)
    return glaze(im, 41, .05, False)


def plain(color, seed, amount=.3):
    a = np.ones((OUT, OUT, 3), np.float32) * np.array([int(color[i:i + 2], 16) for i in (1, 3, 5)], np.float32) / 255
    y, x = np.mgrid[:OUT, :OUT] / (OUT - 1); e = np.minimum(np.minimum(x, 1 - x), np.minimum(y, 1 - y))
    k = 1 + amount * (noise(4, seed) + .7 * noise(11, seed + 1) + .25 * noise(70, seed + 2)); k *= 1 - .25 * np.exp(-e / .012)
    return Image.fromarray((np.clip(a * k[..., None], 0, 1) * 255).astype(np.uint8))


for name, im in dict(etoile=etoile(), rosace=rosace(), triangle=triangle(), quadrilobe=quadrilobe(), ciment=ciment(), zellige=plain('#3f8f78', 51), bleu=plain('#1f5796', 61),
                     ivoire=plain('#ece4d2', 71, .12), miel=plain('#cf8f2c', 81)).items():
    im.save(f'{sys.argv[1]}/{name}.webp', quality=86, method=6)
