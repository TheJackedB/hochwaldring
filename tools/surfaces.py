"""Fototexturen (Poly Haven, CC0) für js/pbr.js umrechnen.

Aufruf: python3 tools/surfaces.py <Ordner mit <name>_diff|nor|rough|ao|disp.jpg in 1k> textures
Je Oberfläche entstehen drei Bilder: c = Farbe (Wurzel der Albedo), n = Neigung x, Neigung y, Rauheit, h = Höhe, Verdeckung.
Die mittlere Farbe wird auf den Wert gestellt, mit dem js/pbr.js und die Landschaften rechnen.
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

# Schicht: Quelle, Wiederholungen je 5 m, mittlere Albedo (linear), große Flecken dämpfen 0..1, um 90 Grad drehen, Relief
LAYERS = {
    'rock': ('rock_face_03', 1, (.205, .2, .19), .5, False, 1.3),
    'grass': ('leafy_grass', 2, (.072, .087, .026), .8, False, 1.2),
    'forest': ('forest_leaves_02', 2, (.084, .056, .022), .7, False, 1.2),
    'shore': ('ganges_river_pebbles', 2, (.1, .089, .072), .5, False, 1),
    'concrete': ('concrete_layers_02', 2, (.305, .3, .285), .6, True, 1),
    'wood': ('weathered_brown_planks', 2, (.27, .188, .112), .3, True, 1),
    'bark': ('bark_brown_02', 1, (.102, .089, .066), .8, False, 1),
}
LUM = np.array([.2126, .7152, .0722])


def load(src, name, kind, mode):
    return np.asarray(Image.open(f'{src}/{name}_{kind}.jpg').convert(mode).resize((1024, 1024)), np.float32) / 255


def blur(a, r):
    """Weichzeichnen über den Rand hinweg, damit die Kachel nahtlos bleibt."""
    p = np.pad(a, 512, mode='wrap')
    im = Image.fromarray((p * 255).clip(0, 255).astype('uint8')).resize((256, 256)).filter(ImageFilter.GaussianBlur(r / 8))
    return np.asarray(im.resize((2048, 2048), Image.BICUBIC), np.float32)[512:1536, 512:1536] / 255


def save(a, path, size, rep, q):
    im = Image.fromarray((a * 255 + .5).clip(0, 255).astype('uint8'))
    k = size // rep
    im = im.resize((k, k), Image.LANCZOS)
    out = Image.new('RGB', (size, size))
    for i in range(rep):
        for j in range(rep):
            out.paste(im, (i * k, j * k))
    (im if rep > 1 else out).save(path, quality=q, method=6)


def main(src, dst):
    for layer, (name, rep, mean, flat, turn, relief) in LAYERS.items():
        d, n, r, o, h = (load(src, name, k, m) for k, m in (('diff', 'RGB'), ('nor', 'RGB'), ('rough', 'L'), ('ao', 'L'), ('disp', 'L')))
        lin = d ** 2.2
        lum = lin @ LUM
        low = np.maximum(blur(lum, 90), 1e-3)
        lin *= ((low.mean() / low) ** flat)[..., None]
        lin *= np.array(mean) / lin.mean((0, 1))
        lo, hi = np.percentile(h, (1, 99))
        v = n * 2 - 1
        g = -v[..., :2] / np.maximum(v[..., 2:], .25) * relief
        if turn:  # Drehung gegen den Uhrzeigersinn: aus (x, y) wird (-y, x)
            lin, r, o, h, g = (np.rot90(a) for a in (lin, r, o, h, g))
            g = np.stack([-g[..., 1], g[..., 0]], -1)
        c = np.sqrt(lin.clip(0, 1))
        nr = np.dstack([(g * .25 + .5).clip(0, 1), r])
        ho = np.dstack([((h - lo) / (hi - lo + 1e-6)).clip(0, 1), o, np.zeros_like(o)])
        for size in (1024, 512):
            save(c, f'{dst}/{layer}_c{size}.webp', size, rep, 82)
            save(nr, f'{dst}/{layer}_n{size}.webp', size, rep, 84)
            save(ho, f'{dst}/{layer}_h{size}.webp', size, rep, 72)
        print(layer, name, 'Neigung', g.std().round(3), 'Rauheit', r.mean().round(2), 'Verdeckung', o.mean().round(2), 'über 1:', (lin > 1).mean().round(4))


if __name__ == '__main__':
    main(*sys.argv[1:3])
