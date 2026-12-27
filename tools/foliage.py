"""Astkarten aus fotografierten Zweigen und Blättern (Poly Haven, CC0) zusammensetzen.

Aufruf: python3 tools/foliage.py <Ordner mit <modell>_diff_2k.png und <modell>_alpha_2k.png> textures
spruce: zwei Fichtenäste übereinander, Stamm links, Spitze rechts. beech, birch: runde Laubbüschel.
"""
import math
import random
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage


def cut(src, name, lo, hi, solid=0.0, keep=None):
    """Einzelne Zweige oder Blätter freistellen; solid: Mindestfüllung ihres Rahmens."""
    rgb = np.asarray(Image.open(f'{src}/{name}_diff_2k.png').convert('RGB'))
    a = np.asarray(Image.open(f'{src}/{name}_alpha_2k.png').convert('L'))
    lab, _ = ndimage.label(ndimage.binary_dilation(a > 90, iterations=3))
    out = []
    for i, s in enumerate(ndimage.find_objects(lab), 1):
        m = lab[s] == i
        n = int((m & (a[s] > 90)).sum())
        box = (s[1].start / a.shape[1], s[0].start / a.shape[0])
        if lo < n < hi and n / m.size > solid and (not keep or keep(*box)):
            c = rgb[s]
            pale = c.min(-1, keepdims=True) > 120  # überbelichtete Stiele
            c = np.where(pale, np.array([96, 104, 52], 'uint8'), c)
            out.append(Image.fromarray(np.dstack([c, np.where(m, a[s], 0).astype('uint8')])))
    return out


def tint(im, v):
    r = np.asarray(im).astype(np.float32)
    r[..., :3] = (r[..., :3] * v).clip(0, 255)
    return Image.fromarray(r.astype('uint8'))


def put(cv, im, x, y, ang, size, v, squash=1.0):
    """Unterkante Mitte des Bildes auf (x, y) setzen; ang: Wachstumsrichtung, 0 = rechts, im Bogenmaß."""
    k = size / im.height
    im = im.resize((max(2, int(im.width * k * squash)), max(2, int(size))), Image.LANCZOS)
    pad = Image.new('RGBA', (2 * max(im.size),) * 2)
    c = pad.width // 2
    pad.paste(im, (c - im.width // 2, c - im.height))
    pad = tint(pad.rotate(-math.degrees(ang) - 90, Image.BICUBIC), v)
    cv.alpha_composite(pad, (int(x) - c + 600, int(y) - c + 600))


def branch(twigs, r, w=1536, h=1380):
    cv = Image.new('RGBA', (w + 1200, h + 1200))
    d = ImageDraw.Draw(cv)
    twigs = [im.resize((im.width * 360 // im.height, 360), Image.LANCZOS) for im in twigs]
    y0, L = h / 2, w * .9
    d.line([(600, 600 + y0), (600 + L * .9, 600 + y0)], fill=(74, 56, 40, 255), width=14)
    arms = []
    for i in range(10):  # wenige Seitenzweige: die Lücken machen den Umriss fransig, auch aus der Ferne
        t = .04 + i / 10 * .88
        for s in (-1, 1):
            arms.append((t + r.random() * .06, s, h * .5 * (1.02 - t * .86) * min(1, .5 + t * 4) * (.7 + r.random() * .4)))
    for t, s, l in arms:  # Seitenzweige mit eigenen Zweiglein
        a = s * (.75 + r.random() * .3)
        x, y = L * t, y0
        d.line([(600 + x, 600 + y), (600 + x + math.cos(a) * l * .8, 600 + y + math.sin(a) * l * .8)], fill=(82, 62, 42, 255), width=7)
        n = max(2, int(l / 74))
        for k in range(n):
            q = (k + .4) / n
            for m in (-1, 1):
                put(cv, r.choice(twigs), x + math.cos(a) * l * q * .82, y + math.sin(a) * l * q * .82, a + m * (.5 + r.random() * .25), 122 * (1.1 - q * .4) * (.85 + r.random() * .3), .62 + .3 * q + r.random() * .22)
        put(cv, r.choice(twigs), x + math.cos(a) * l * .74, y + math.sin(a) * l * .74, a, 165, 1 + r.random() * .15)
    for k in range(9):
        q = k / 8
        put(cv, r.choice(twigs), L * (.1 + q * .82), y0, (r.random() - .5) * .7, 130, .85 + .25 * q)
    return cv.crop((600, 600, 600 + w, 600 + h)).resize((1024, 512), Image.LANCZOS)


def cluster(leaves, r, n, size, w=1536):
    cv = Image.new('RGBA', (w + 1200,) * 2)
    leaves = [im.resize((max(2, im.width * 2 * size // im.height), 2 * size), Image.LANCZOS) for im in leaves]
    d = ImageDraw.Draw(cv)
    tips = []
    for i in range(10):
        x, y, a = w / 2, w * .58, i / 10 * 6.283 + r.random() * .5
        for k in range(9):
            X, Y = x + math.cos(a) * w * .046, y + math.sin(a) * w * .046
            d.line([(600 + x, 600 + y), (600 + X, 600 + Y)], fill=(78, 62, 46, 255), width=max(3, 12 - k))
            x, y = X, Y
            a += (r.random() - .5) * .7
            tips.append((x, y, a))
    for i in range(n):
        f = i / n
        tx, ty, ta = r.choice(tips)
        x, y = tx + (r.random() - .5) * w * .17, ty + (r.random() - .5) * w * .17
        if math.hypot(x - w / 2, y - w / 2) > w * .43:
            continue
        put(cv, r.choice(leaves), x, y, ta + (r.random() - .5) * 2.6, size * (.7 + r.random() * .6), (.5 + .55 * f) * (.85 + r.random() * .3), .5 + r.random() * .5)
    return cv.crop((600, 600, 600 + w, 600 + w)).resize((1024, 1024), Image.LANCZOS)


def save(im, mean, path):
    """Mittlere Farbe einstellen und die Farbe unter den leeren Bildpunkten auffüllen, sonst entstehen dunkle Säume."""
    a = np.asarray(im).astype(np.float32)
    m = a[..., 3] > 128
    a[..., :3] *= np.array(mean) / a[m][:, :3].mean(0)
    idx = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True)
    fill = a[idx[0], idx[1], :3]
    a[..., :3] = np.where(m[..., None], a[..., :3], fill * .6 + np.array(mean) * .4)
    a[..., 3] = (a[..., 3] * 1.3)
    Image.fromarray(a.clip(0, 255).astype('uint8')).save(path, quality=80, method=6, exact=True, alpha_quality=70)
    print(path, 'gefüllt', m.mean().round(2))


def main(src, dst):
    r = random.Random(7)
    fir = cut(src, 'fir_tree_01', 9000, 200000, keep=lambda x, y: x > .28 and y < .6)
    only = sys.argv[3:]
    two = Image.new('RGBA', (1024, 1024))
    for k in range(2):
        two.paste(branch(fir, r), (0, k * 512))
    save(two, (52, 72, 40), f'{dst}/spruce.webp')
    big = cut(src, 'island_tree_01', 20000, 200000, .4)
    small = cut(src, 'searsia_lucida', 6000, 90000, .35, lambda x, y: x < .58 and y < .4)
    print('Zweige', len(fir), 'Blätter', len(big), len(small))
    if only:
        return
    save(cluster(big, r, 3000, 70), (82, 108, 44), f'{dst}/beech.webp')
    save(cluster(small, r, 3000, 50), (108, 126, 54), f'{dst}/birch.webp')


if __name__ == '__main__':
    main(*sys.argv[1:3])
