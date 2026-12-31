"""Schneidet das Gelände der Animation aus dem Mars-Terrain-Generator: python3 gelaende.py [Seed ...]

Ohne Angabe entsteht das gezeigte Gelände in gelaende/, mit Seeds je ein Gelände zum Prüfen in pruefung/<Seed>/.
"""
import json
import sys
from dataclasses import replace
from pathlib import Path

import numpy as np
from marsterrain import hazards, terrain
from marsterrain.params import Settings
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, gaussian_filter1d, label, maximum_filter, minimum_filter
from scipy.sparse.csgraph import dijkstra
from scipy.spatial import cKDTree

HERE = Path(__file__).resolve().parent
PLACE = 'DTEEC_002387_1985_003798_1985_A01,77.392,18.478'      # Jezero-Delta, HiRISE
SIZE, RES = 16, 0.01                                             # m im Modell, 1:5
OBSTACLE, ROOM = 0.03, 0.6                                       # m, diese Stufe schafft der Rover noch, gewünschter Abstand zu höheren
RADII, LONGEST = (1.8, 2.2, 2.6), 18                             # mögliche Radien und größte Länge der Runde in m
MIDDLE = 0.6, -4.5                                               # Mitte der gezeigten Runde, neben dem Krater


def loops(t, s):
    """Geschlossene Runden, die leichteste zuerst. Der Weg meidet Hindernisse, Sand und steile Stellen."""
    k = round(0.05 / t.res)
    n = len(t.z) // k
    blocks = lambda a: a[:n * k, :n * k].reshape(n, k, n, k).max((1, 3))
    grip = np.where(t.soft, s.friction_soft, s.friction)
    slope = np.hypot(*np.gradient(gaussian_filter(t.z, 0.1 / t.res), t.res))
    pull = blocks(slope / grip)                                  # Anteil der Haftung, den die Steigung schon braucht
    # the default limits of the generator belong to a Mars rover, this one has 15 mm of ground clearance
    own = replace(s, step_limit=OBSTACLE, rover_width=0.29, rover_length=0.41, wheel=0.112)
    found = hazards.assess(t.z, t.res, own, t.material, t.soft)
    room = distance_transform_edt(~blocks(found.classes == hazards.IMPASSABLE)) * 0.05
    free = (room > 0.5 * own.rover_width) & (pull < 0.6)
    cost = np.where(free, 1 + np.clip(ROOM - room, 0, None) / 0.05 + 6 * blocks(t.soft) + (pull / 0.2) ** 2, np.inf)
    graph = hazards.grid_graph(cost, 0.05)
    parts, _ = label(free, np.ones((3, 3)))
    cells = np.argwhere(parts == np.bincount(parts.ravel())[1:].argmax() + 1)
    tree, price = cKDTree(cells), cost[tuple(cells.T)]

    def nearby(p):                                               # guter Boden in der Nähe
        near = np.array(tree.query_ball_point(p, 16) or [tree.query(p)[1]])
        return near[(np.hypot(*(cells[near] - p).T) / 4 + price[near]).argmin()]

    a = np.arange(6) * np.pi / 3
    rings = [np.c_[y + r * np.sin(a), x + r * np.cos(a)] / 0.05 for r in RADII
             for y in np.arange(r + 1.5, t.size - r - 1.4, 0.5) for x in np.arange(r + 1.5, t.size - r - 1.4, 0.5)]
    rings = [[nearby(p) for p in ring] for ring in rings]
    rings.sort(key=lambda spots: price[spots].max())
    found = []
    for spots in rings[:60]:
        spots, path = cells[spots], []
        for p, q in zip(spots, np.roll(spots, -1, axis=0)):
            before = dijkstra(graph, directed=False, indices=p[0] * n + p[1], return_predecessors=True)[1]
            node, leg = q[0] * n + q[1], []
            while node >= 0:
                leg.append((node % n, node // n))
                node = before[node]
            path += leg[:0:-1]
        if len(path) < 50:
            continue
        cell = np.array(path)
        p = (np.r_[cell, cell[:1]] + 0.5) * 0.05
        way = np.r_[0, np.cumsum(np.hypot(*np.diff(p, axis=0).T))]
        x, y = p.T
        area = abs(np.sum(x[:-1] * y[1:] - x[1:] * y[:-1])) / 2
        if way[-1] < LONGEST and 4 * np.pi * area > 0.6 * way[-1]**2:      # 1 beim Kreis, wenig bei Hin- und Rückweg
            even = np.arange(0, way[-1], 0.02)
            line = gaussian_filter1d(np.c_[np.interp(even, way, x), np.interp(even, way, y)], 8, axis=0, mode='wrap')
            found.append((cost[cell[:, 1], cell[:, 0]].mean(), line))
    found.sort(key=lambda f: f[0])

    bumps = t.z - gaussian_filter(t.z, 0.3 / t.res)              # Start auf möglichst ebenem, festem Boden
    box = round(0.4 / t.res)
    uneven = maximum_filter(bumps, box) - minimum_filter(bumps, box) + maximum_filter(t.soft, box)
    return [np.roll(p, -uneven[tuple((p[:, ::-1] / t.res).astype(int).T)].argmin(), axis=0) - t.size / 2 for _, p in found]


def write(t, path, folder):
    folder.mkdir(parents=True, exist_ok=True)
    half = t.size / 2
    t.z.astype('<f4').tofile(folder / 'hoehe.bin')
    np.packbits(t.soft).tofile(folder / 'weich.bin')
    stones = [dict(x=round(r.x - half, 4), y=round(r.y - half, 4), d=round(r.d, 4), h=round(float(np.ptp(r.vertices[:, 2])), 4)) for r in t.rocks]
    (folder / 'gelaende.json').write_text(json.dumps(dict(
        n=len(t.z), raster=t.res, groesse=t.size, weg=np.round(path, 3).tolist(), steine=stones,
        reibung=[t.settings.friction, t.settings.friction_soft], info=t.info), default=float, separators=(',', ':')))


def scenery(t, folder):
    """Nur fürs Bild: Boden ohne einzelne Steine, Farben, Steine als Netze."""
    half = t.size / 2
    t.ground.astype('<f4').tofile(folder / 'boden.bin')
    Image.fromarray(t.colours).save(folder / 'farbe.png')
    v, f, n = [], [], 0
    for r in t.rocks:
        p = r.vertices + [r.x - half, r.y - half, 0]
        low = p[:, 2] < p[:, 2].min() + 0.4 * np.ptp(p[:, 2])
        p[low, 2] -= 0.06                                        # keine Überhänge, wie im Höhenraster
        v.append(p)
        f.append(r.faces + n)
        n += len(r.vertices)
    np.concatenate(v).astype('<f4').tofile(folder / 'steine.bin')
    np.concatenate(f).astype('<u4').tofile(folder / 'flaechen.bin')


def main():
    seeds = [int(a) for a in sys.argv[1:]]
    if not seeds:
        s = Settings(seed=3, place=PLACE, size=SIZE, res=RES, east=-2.2, north=-2.2)
        t = terrain.build(s)
        path = next(p for p in loops(t, s) if np.hypot(*(p.mean(0) - MIDDLE)) < 0.4)
        write(t, np.roll(path[::-1], 1, axis=0), HERE / 'gelaende')
        scenery(t, HERE / 'gelaende')
        print(t.info)
    for seed in seeds:                                           # andere Stellen derselben Gegend
        shift = np.random.default_rng(seed).uniform(-150, 150, 2)
        s = Settings(seed=seed, place=PLACE, size=SIZE, res=0.02, east=round(shift[0], 1), north=round(shift[1], 1))
        t = terrain.build(s)
        found = loops(t, s)
        if found:
            write(t, found[0], HERE / 'pruefung' / str(seed))


if __name__ == '__main__':
    main()
