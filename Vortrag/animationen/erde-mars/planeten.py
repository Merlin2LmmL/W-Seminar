"""Renders Sun and planet sprites as seen from the north of the ecliptic, lit from the right.

Mars uses the TES albedo and MOLA elevation maps bundled with the terrain generator.
Earth uses NASA's Blue Marble Next Generation (January 2004), saved as texturen/earth.jpg:
https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x5400x2700.jpg
Mercury, Venus and the Sun are procedural, at this size they show no real detail.
"""
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
here = Path(__file__).resolve().parent
globe = here.parents[2] / "mars-terrain-generator/src/marsterrain/web/globe"
SIZE = 256


def grid(name, kind):
    steps = np.frombuffer(zlib.decompress((globe / f"{name}.z").read_bytes()), kind).reshape(1440, 2880)
    return np.cumsum(steps, axis=1, dtype=kind)


def noise(lat, lon, scale, seed):
    rng = np.random.default_rng(seed)
    p = np.stack([np.cos(lat) * np.cos(lon), np.cos(lat) * np.sin(lon), np.sin(lat)], -1)
    total = 0
    for octave in range(5):
        n = scale * 2 ** octave
        cube = rng.random((n + 2,) * 3)
        q = (p + 1) / 2 * n
        i = q.astype(int)
        f = q - i
        f = f * f * (3 - 2 * f)
        value = 0
        for corner in np.ndindex(2, 2, 2):
            weight = np.prod(np.where(corner, f, 1 - f), axis=-1)
            value = value + weight * cube[tuple(np.minimum(i + corner, n + 1).transpose(2, 0, 1))]
        total = total + (value - 0.5) / 2 ** octave
    return total


def sphere(colour_at, pole, rim=(0, 0, 0), lit=True):
    y, x = np.mgrid[1:-1:SIZE * 1j, -1:1:SIZE * 1j]
    r2 = x * x + y * y
    z = np.sqrt(np.clip(1 - r2, 0, 1))
    tilt = np.radians(pole)
    up, out = y * np.cos(tilt) + z * np.sin(tilt), z * np.cos(tilt) - y * np.sin(tilt)
    lat = np.arcsin(np.clip(up, -1, 1))
    lon = np.arctan2(x, out) % (2 * np.pi)
    rgb = colour_at(lat, lon)
    if lit:
        day = np.clip(x * 0.97 + z * 0.1 + 0.08, 0, 1) ** 0.6
        rgb = rgb * (0.16 + 0.95 * day[..., None])
        edge = np.clip(1 - z, 0, 1)[..., None] ** 2.5
        rgb = rgb + np.array(rim) * edge * day[..., None]
    else:
        rgb = rgb * (0.55 + 0.45 * z[..., None])
    alpha = np.clip((1 - np.sqrt(r2)) * SIZE / 2, 0, 1) * 255
    return Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha]).astype(np.uint8))


albedo = grid("albedo", np.uint8) * 0.002
albedo = np.where(albedo > 0, albedo, np.median(albedo[albedo > 0]))
height = grid("elevation", np.int16).astype(float)
shade = np.clip(1 + (np.roll(height, 3, 1) - height) / 3500, 0.75, 1.25)
day_side = np.asarray(Image.open(here / "texturen/earth.jpg").convert("RGB").resize((2048, 1024), Image.LANCZOS), float)


def mars(lat, lon):
    row = ((np.pi / 2 - lat) / np.pi * 1439).astype(int)
    col = (lon / (2 * np.pi) * 2879).astype(int)     # column 0 is 0 degrees east
    t = np.clip((albedo[row, col] - 0.09) / 0.2, 0, 1)[..., None]
    rgb = np.array([120, 70, 52]) * (1 - t) + np.array([240, 150, 94]) * t
    polar = np.clip((np.degrees(lat) - 78) / 5, 0, 1)[..., None]
    return rgb * shade[row, col][..., None] * (1 - polar) + 235 * polar


def earth(lat, lon):
    row = ((np.pi / 2 - lat) / np.pi * 1023).astype(int)
    col = ((lon + np.pi) % (2 * np.pi) / (2 * np.pi) * 2047).astype(int)
    return day_side[row, col] * 1.25


def mercury(lat, lon):
    return (140 + 90 * noise(lat, lon, 8, 1))[..., None] * np.array([1.0, 0.96, 0.9])


def venus(lat, lon):
    return (205 + 45 * noise(lat * 3, lon, 3, 2))[..., None] * np.array([1.05, 0.95, 0.74])


def sun(lat, lon):
    grain = noise(lat, lon, 24, 3)[..., None]
    return np.array([255, 196, 70]) + grain * np.array([60, 120, 80])


sphere(mars, 65, (60, 35, 25)).save(here / "mars.png")
sphere(earth, 67, (60, 120, 200)).save(here / "earth.png")
sphere(mercury, 80).save(here / "mercury.png")
sphere(venus, 80, (40, 35, 20)).save(here / "venus.png")
sphere(sun, 80, lit=False).save(here / "sun.png")
