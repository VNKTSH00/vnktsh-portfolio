# -*- coding: utf-8 -*-
"""
Draws the full moon for vnktsh.com's moonlight theme: assets/images/moon.webp

Nothing here traces a photograph. The moon is built from scratch: the dark
maria placed where they sit on the real near side (north up), thousands of
craters with brighter rims, the bright rays around Tycho and Copernicus, then
a touch of limb darkening so it reads as a ball and not a disc. The random
seed is fixed, so it draws the same moon every time.

Needs numpy and Pillow:  python3 -m venv v && v/bin/pip install numpy pillow
Run from the site root:  v/bin/python tools/gen_moon.py
"""
import numpy as np
from PIL import Image

SIZE = 1024          # drawn at 1024, shrunk to OUT for clean edges
OUT = 384            # shown at 104px (2x = 208) and up to 3x on phones
rng = np.random.default_rng(7)

yy, xx = np.mgrid[0:SIZE, 0:SIZE]
x = (xx - SIZE / 2 + 0.5) / (SIZE / 2)      # -1 .. 1, left to right
y = (yy - SIZE / 2 + 0.5) / (SIZE / 2)      # -1 .. 1, top to bottom (north up)
r2 = x * x + y * y
disc = r2 < 1.0
z = np.sqrt(np.clip(1 - r2, 0, 1))


def fbm(octaves, base, seed):
    """Smooth value noise: random grids, upsampled and summed."""
    g = np.random.default_rng(seed)
    total = np.zeros((SIZE, SIZE))
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        n = base * 2 ** o
        grid = g.random((n + 1, n + 1)).astype(np.float32)
        img = Image.fromarray(grid).resize((SIZE, SIZE), Image.BICUBIC)
        total += amp * np.asarray(img)
        norm += amp
        amp *= 0.55
    return total / norm


# ------------------------------------------------------------ highlands
highland = fbm(7, 3, 11)
albedo = 0.80 + (highland - 0.5) * 0.34
albedo += (fbm(6, 14, 12) - 0.5) * 0.10    # fine mottling

# ---------------------------------------------------------------- maria
# (x, y, rx, ry, depth): positions as seen with north up, east on the right.
MARIA = [
    (-0.30, -0.42, 0.22, 0.17, 1.00),   # Imbrium
    (-0.62, -0.10, 0.20, 0.38, 0.80),   # Oceanus Procellarum
    (0.10, -0.36, 0.11, 0.11, 0.95),    # Serenitatis
    (0.32, -0.08, 0.18, 0.15, 1.00),    # Tranquillitatis
    (0.64, -0.27, 0.085, 0.07, 1.00),   # Crisium
    (0.50, 0.16, 0.13, 0.13, 0.80),     # Fecunditatis
    (0.12, 0.00, 0.07, 0.06, 0.75),     # Vaporum / Medii
    (-0.18, 0.34, 0.14, 0.11, 0.85),    # Nubium
    (-0.48, 0.38, 0.09, 0.09, 0.95),    # Humorum
    (-0.02, -0.76, 0.28, 0.045, 0.55),  # Frigoris
    (0.38, -0.60, 0.07, 0.05, 0.70),    # Lacus Somniorum
    (0.30, 0.42, 0.10, 0.06, 0.50),     # Nectaris-ish
]
warp = (fbm(7, 5, 21) - 0.5) * 0.30
warp2 = (fbm(7, 5, 22) - 0.5) * 0.30
mare = np.zeros((SIZE, SIZE))
for (cx, cy, rx, ry, d) in MARIA:
    q = ((x + warp - cx) / rx) ** 2 + ((y + warp2 - cy) / ry) ** 2
    mare = np.maximum(mare, d * np.exp(-q * 1.5))
mare = np.clip((mare + (fbm(7, 10, 25) - 0.5) * 0.22 - 0.14) / 0.42, 0, 1)
mare = mare * mare * (3 - 2 * mare)           # soft, uneven shores
mare *= 0.80 + 0.20 * fbm(6, 8, 23)          # the seas aren't one flat tone
albedo = albedo * (1 - mare) + (0.50 + (fbm(5, 10, 24) - 0.5) * 0.10) * mare

# -------------------------------------------------------------- craters
# Kept apart from the base tone so the smooth seas can show fewer of them.
cr = np.zeros((SIZE, SIZE))


def crater(cx, cy, rad, bright=1.0):
    x0, x1 = max(int((cx - rad * 3 + 1) * SIZE / 2), 0), min(int((cx + rad * 3 + 1) * SIZE / 2) + 1, SIZE)
    y0, y1 = max(int((cy - rad * 3 + 1) * SIZE / 2), 0), min(int((cy + rad * 3 + 1) * SIZE / 2) + 1, SIZE)
    if x1 <= x0 or y1 <= y0:
        return
    dx, dy = x[y0:y1, x0:x1] - cx, y[y0:y1, x0:x1] - cy
    d = np.sqrt(dx * dx + dy * dy) / rad
    # bright rim, slightly dim floor, faint ejecta blanket outside
    rim = np.exp(-((d - 1.0) / 0.20) ** 2) * 0.022
    floor = np.exp(-(d / 0.8) ** 4) * -0.012
    ejecta = np.exp(-(((d - 1.8) / 0.9) ** 2)) * (d > 1.0) * 0.010
    cr[y0:y1, x0:x1] += (rim + floor + ejecta) * bright

for _ in range(1100):
    rad = 0.008 + 0.070 * rng.random() ** 3.0
    ang, dist = rng.random() * 6.283, np.sqrt(rng.random()) * 0.97
    cx, cy = dist * np.cos(ang), dist * np.sin(ang)
    crater(cx, cy, rad, 0.8 + 0.5 * rng.random())

# The named ones, with their rays. Tycho in the south is the brightest.
def rays(cx, cy, length, count, strength, seed):
    g = np.random.default_rng(seed)
    dx, dy = x - cx, y - cy
    d = np.sqrt(dx * dx + dy * dy) + 1e-6
    th = np.arctan2(dy, dx)
    out = np.zeros_like(d)
    for _ in range(count):
        a = g.random() * 6.283
        w = 0.025 + 0.05 * g.random()
        L = length * (0.35 + 0.65 * g.random())
        da = np.abs(((th - a + np.pi) % 6.283) - np.pi)
        out += np.exp(-(da / w) ** 2) * np.exp(-d / L) * (d > 0.025) * g.random()
    return out * strength

for (cx, cy, rad, ln, n, st, sd) in [
    (-0.12, 0.74, 0.045, 0.75, 34, 0.17, 31),   # Tycho
    (-0.34, -0.06, 0.036, 0.30, 16, 0.12, 32),  # Copernicus
    (-0.50, -0.16, 0.022, 0.20, 10, 0.09, 33),  # Kepler
    (-0.58, -0.30, 0.016, 0.12, 8, 0.12, 34),   # Aristarchus (the brightest spot)
]:
    cr += rays(cx, cy, ln, n, st, sd)
    crater(cx, cy, rad, 3.0)

# The big basins show as soft rings, as Imbrium and Crisium do from here.
for (cx, cy, rad) in [(-0.30, -0.42, 0.34), (0.64, -0.27, 0.16), (0.10, -0.36, 0.17)]:
    d = np.sqrt((x - cx) ** 2 + (y - cy) ** 2) / rad
    cr += np.exp(-((d - 1.0) / 0.10) ** 2) * 0.04

# ------------------------------------------------------------- the ball
# A full moon is nearly flat-lit, but the limb is a little dimmer, and a
# whisper of shading from the upper left keeps it from looking like a coin.
albedo = albedo + cr * (1 - 0.75 * mare)

# Craters pile up, so settle the tones: highlands to a soft grey, seas darker.
m = disc
lo, hi = np.percentile(albedo[m], [1, 99.5])
albedo = (albedo - lo) / (hi - lo)
albedo = 0.34 + 0.56 * np.clip(albedo, 0, 1) ** 1.1
limb = 0.74 + 0.26 * z ** 0.45
light = 0.93 + 0.07 * (-0.35 * x - 0.35 * y + 0.87 * z)
lum = np.clip(albedo * limb * light, 0, 1)
lum = lum ** 0.92
lum = np.clip((lum - 0.04) * 1.10, 0, 1)

# Neutral grey with the faintest cool cast, a touch warmer on the highlands.
warm = np.clip(1 - mare, 0, 1)
rgb = np.stack([lum * (0.97 + 0.03 * warm), lum * (0.98 + 0.01 * warm), lum * 1.0], axis=-1)

# Antialiased edge from the distance to the rim.
edge = np.clip((1.0 - np.sqrt(r2)) * (SIZE / 2), 0, 1)
rgba = np.dstack([rgb * 255, edge * 255]).astype(np.uint8)
img = Image.fromarray(rgba).resize((OUT, OUT), Image.LANCZOS)
img.save("assets/images/moon.webp", quality=90, method=6)
print("wrote assets/images/moon.webp", img.size)
