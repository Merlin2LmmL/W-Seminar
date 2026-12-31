"""Renders the planet discs and the glow of the Sun for szene.html.

Every disc shows the planet from the north of the ecliptic (x to the right, y up) with its axis
in the real direction. It is stored fully lit, the scene adds the day and night side.

Mars uses the TES albedo map bundled with the terrain generator.
Earth uses NASA's Blue Marble Next Generation (January 2004), saved as texturen/earth.jpg:
https://assets.science.nasa.gov/dynamicimage/assets/science/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x5400x2700.jpg
"""
import zlib
from pathlib import Path

import numpy as np
from PIL import Image

here = Path(__file__).resolve().parent
globe = here.parents[2] / "mars-terrain-generator/src/marsterrain/web/globe"
SIZE = 384
OVERSAMPLE = 3
OBLIQUITY = np.radians(23.4392911)

# right ascension and declination of the north pole, Archinal et al. 2011
POLES = {"earth": (0, 90), "mars": (317.68143, 52.88650)}


def pole_vector(name):
    ra, dec = np.radians(POLES[name])
    x, y, z = np.cos(dec) * np.cos(ra), np.cos(dec) * np.sin(ra), np.sin(dec)
    c, s = np.cos(OBLIQUITY), np.sin(OBLIQUITY)
    return np.array([x, c * y + s * z, c * z - s * y])     # equatorial to ecliptic


def sphere():
    n = SIZE * OVERSAMPLE
    y, x = np.mgrid[1:-1:n * 1j, -1:1:n * 1j]
    r2 = x * x + y * y
    return np.stack([x, y, np.sqrt(np.clip(1 - r2, 0, 1))], -1), r2 <= 1


def lookup(texture, name, facing):
    """Texture values on the disc, facing is the longitude turned towards the viewer."""
    normal, _ = sphere()
    pole = pole_vector(name)
    front = np.array([0, 0, 1]) - pole[2] * pole
    front /= np.linalg.norm(front)
    lat = np.arcsin(np.clip(normal @ pole, -1, 1))
    lon = np.arctan2(normal @ np.cross(pole, front), normal @ front) + np.radians(facing)
    rows, cols = texture.shape[:2]
    row = np.clip((np.pi / 2 - lat) / np.pi * rows, 0, rows - 1).astype(int)
    col = ((lon + np.pi) % (2 * np.pi) / (2 * np.pi) * cols).astype(int) % cols   # column 0 is 180 degrees west
    return texture[row, col], lat


def save(name, rgb, haze):
    normal, inside = sphere()
    rim = 0.7 * (1 - normal[..., 2:]) ** 3
    rgb = rgb * (1 - rim) + np.array(haze) * rim
    rgba = np.dstack([np.clip(rgb, 0, 255) * inside[..., None], inside * 255.0])
    small = rgba.reshape(SIZE, OVERSAMPLE, SIZE, OVERSAMPLE, 4).mean((1, 3))
    small[..., :3] /= np.maximum(small[..., 3:] / 255, 1e-6)
    Image.fromarray(np.clip(small, 0, 255).astype(np.uint8)).save(here / f"{name}.png")


def earth():
    texture = np.asarray(Image.open(here / "texturen/earth.jpg").convert("RGB"), float)
    rgb, _ = lookup(texture, "earth", 0)
    save("earth", 255 * (rgb / 255) ** 0.8, haze=(150, 195, 255))


def mars():
    steps = np.frombuffer(zlib.decompress((globe / "albedo.z").read_bytes()), np.uint8).reshape(1440, 2880)
    albedo = np.cumsum(steps, axis=1, dtype=np.uint8) * 0.002
    albedo = np.where(albedo > 0, albedo, np.median(albedo[albedo > 0]))
    albedo = np.roll(albedo, 1440, axis=1)                 # map starts at 0 degrees east
    value, lat = lookup(albedo, "mars", 330)
    t = np.clip((value - 0.09) / 0.2, 0, 1)[..., None]
    rgb = np.array([112, 66, 48]) * (1 - t) + np.array([226, 148, 98]) * t
    ice = np.clip((np.degrees(lat) - 79) / 4, 0, 1)[..., None]
    save("mars", rgb * (1 - ice) + np.array([236, 228, 220]) * ice, haze=(225, 175, 140))


def sun():
    """Overexposed Sun: the disc itself would be under 3 px wide, the rest is glare."""
    n = 1200
    y, x = np.mgrid[-1:1:n * 1j, -1:1:n * 1j]
    r = np.hypot(x, y)
    light = 4 * np.exp(-(r / 0.022) ** 2) + 1.5 * np.exp(-r / 0.032) + 0.2 * np.exp(-r / 0.15)
    light *= np.clip((1 - r) / 0.4, 0, 1) ** 2
    rgb = 1 - np.exp(-light[..., None] * np.array([1.35, 1.15, 0.92]))
    noise = np.random.default_rng(0).random((n, n, 1)) - 0.5      # hides the steps between grey levels
    glow = np.where(rgb > 0.002, rgb * 255 + noise, 0)
    Image.fromarray(np.clip(glow + 0.5, 0, 255).astype(np.uint8)).save(here / "sun.png")


earth()
mars()
sun()
