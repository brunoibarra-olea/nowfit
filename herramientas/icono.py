"""Genera icon-512.png e icon-180.png. Uso, desde gimnasio-app/:  python herramientas/icono.py"""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np

S = 2048
RAYO = [(60, 6), (25, 56), (46, 56), (38, 94), (76, 41), (54, 41), (68, 6)]
CORTE = [(58.5, 0), (18, 61), (39, 61), (29, 101), (84, 36), (61, 36), (76, 0)]
esc = lambda p: [(((x - 50) * .84 + 50) * S / 100, ((y - 50) * .84 + 50) * S / 100) for x, y in p]

m = Image.new('L', (S, S), 0); d = ImageDraw.Draw(m)
d.ellipse(esc([(13, 13), (87, 87)]), fill=255)
d.ellipse(esc([(27, 27), (73, 73)]), fill=0)
d.polygon(esc(CORTE), fill=0)
d.polygon(esc(RAYO), fill=255)

y, x = np.mgrid[0:S, 0:S] / (S - 1)
k = np.clip(1 - np.sqrt((x - .5) ** 2 + (y - .42) ** 2) / .75, 0, 1)[..., None]
img = Image.fromarray((np.array([6, 20, 48]) + k * np.array([14, 34, 78])).astype(np.uint8), 'RGB')
t = (x + y) / 2
cols = [(217, 255, 92), (198, 244, 50), (168, 230, 26)]
grad = Image.fromarray(np.stack([np.interp(t, [0, .5, 1], [c[i] for c in cols]) for i in range(3)], -1).astype(np.uint8), 'RGB')
img.paste(grad, (0, 0), m.filter(ImageFilter.GaussianBlur(S * .045)).point(lambda v: int(v * .8)))
img.paste(grad, (0, 0), m)
for lado in (512, 180):
    img.resize((lado, lado), Image.LANCZOS).save(f'icon-{lado}.png')
