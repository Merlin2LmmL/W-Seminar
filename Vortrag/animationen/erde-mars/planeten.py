"""Renders the two planets for the animation.

Mars uses the TES albedo and MOLA elevation maps bundled with the terrain generator.
Earth uses earth.jpg (equirectangular) if it lies next to this script, otherwise a plain blue sphere.
"""
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

here = Path(__file__).parent
globe = here.parents[2] / "mars-terrain-generator/src/marsterrain/web/globe"
SIZE = 600


def grid(name, kind):
    steps = np.frombuffer(zlib.decompress((globe / f"{name}.z").read_bytes()), kind).reshape(1440, 2880)
    return np.cumsum(steps, axis=1, dtype=kind)


def sphere(colour_at, lon0, lat0, rim):
    y, x = np.mgrid[1:-1:SIZE * 1j, -1:1:SIZE * 1j]
    r2 = x * x + y * y
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    tilt = np.radians(lat0)
    up, out = y * np.cos(tilt) + z * np.sin(tilt), z * np.cos(tilt) - y * np.sin(tilt)
    lat = np.arcsin(np.clip(up, -1, 1))
    lon = (np.arctan2(x, out) + np.radians(lon0)) % (2 * np.pi)
    light = np.array([-0.55, 0.35, 0.76]) / np.linalg.norm([-0.55, 0.35, 0.76])
    lit = np.clip(x * light[0] + y * light[1] + z * light[2], 0, 1)
    rgb = colour_at(lat, lon) * (0.12 + 0.95 * lit[..., None])
    edge = np.clip(1 - z, 0, 1)[..., None] ** 2.5
    rgb = rgb * (1 - edge) + np.array(rim) * edge * (0.25 + 0.75 * lit[..., None])
    alpha = np.clip((1 - np.sqrt(r2)) * SIZE / 2, 0, 1) * 255
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8))


albedo = grid("albedo", np.uint8) * 0.002
albedo = np.where(albedo > 0, albedo, np.median(albedo[albedo > 0]))
height = grid("elevation", np.int16).astype(float)
shade = np.clip(1 + (np.roll(height, 3, 1) - height) / 3500, 0.75, 1.25)


def mars(lat, lon):
    row = ((np.pi / 2 - lat) / np.pi * 1439).astype(int)
    col = (lon / (2 * np.pi) * 2879).astype(int)     # column 0 is 0 degrees east
    t = np.clip((albedo[row, col] - 0.09) / 0.2, 0, 1)[..., None]
    rgb = np.array([104, 62, 48]) * (1 - t) + np.array([222, 138, 84]) * t
    return rgb * shade[row, col][..., None]


def earth(lat, lon):
    picture = here / "earth.jpg"
    if not picture.exists():
        return np.zeros(lat.shape + (3,)) + [44, 98, 170]
    tex = np.asarray(Image.open(picture).convert("RGB"), float)
    h, w = tex.shape[:2]
    row = ((np.pi / 2 - lat) / np.pi * (h - 1)).astype(int)
    col = ((lon + np.pi) % (2 * np.pi) / (2 * np.pi) * (w - 1)).astype(int)
    return tex[row, col] * 1.1


sphere(mars, 300, -5, (235, 170, 130)).save(here / "mars.png")
sphere(earth, 15, 30, (130, 185, 255)).save(here / "earth.png")
