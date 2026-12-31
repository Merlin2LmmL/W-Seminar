"""Rovermodell mit beweglichem Fahrwerk aus dem neuesten Release des LuemmelBot-Repos: python3 fahrwerk.py

Zerlegt das CAD-Modell in Rahmen, Querlenker, Radträger, Räder und Dämpfer. Die Maße, Massen und die Federrate
landen in rover/fahrwerk.json, die Fahrt und das Bild rechnen beide damit.
"""
import json
import re
import sys
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / 'unsicherheit'))
from rover import update                                         # noqa: E402

SPRING = 80 * 9.81                                               # N/m, 80 g/mm, zwei Dämpfer je Rad
PARTS = dict(                                                    # was sich an einer Radaufhängung wohin bewegt
    unten='^(Querlenker unten|Hexagon Regular Nut ISO 4032 - M3|Hexagon Socket Head Cap Screw ISO 4762 - M3|Bushing Insert)',
    oben='^Querlenker oben', zylinder='^(Housing|Bushing Housing)', kolben='^(rod|Rod Bushing|Spring Cup|Body 1)', feder='^Spring(?! Cup)')


def build(model):
    import gazebo
    from bilder import bbox, centre, linkage

    inner, low, up, length, state, droop = linkage(model.parts)
    low, up = low - model.mid[2], up - model.mid[2]
    ratio = lambda phi: (state(phi + .01)[2] - state(phi - .01)[2]) / (state(phi + .01)[0][1] - state(phi - .01)[0][1])
    groups = model.split()
    body, meshes = [], []

    def add(kind, corner, parts, origin, faces):
        label = '_'.join((kind, *corner))
        for name, colour in model.meshes(label, parts, np.asarray(origin), faces):
            meshes.append(dict(datei=name + '.stl', farbe=colour, teil=kind, rad=list(corner)))

    arms = {corner: {k: [] for k in PARTS} for corner in gazebo.CORNERS}
    for part in groups['body']:
        c = centre([part])
        near = next((k for k, w in model.wheel_at.items() if c[0] * w[0] > 0 and abs(c[1] - w[1]) < 45), None)
        kind = next((k for k, p in PARTS.items() if re.search(p, part[0])), None)
        if near and kind and inner < abs(c[0]) < 65 and low - 15 < c[2] - model.mid[2] < up + 15:
            arms[near][kind].append(part)
        else:
            body.append(part)
    for corner, a in arms.items():
        if (len(a['oben']), len(a['zylinder']), len(a['kolben']), len(a['feder'])) != (1, 6, 6, 2):
            sys.exit(f'Aufhängung {corner} unvollständig: { {k: [p[0] for p in v] for k, v in a.items()} }')

    add('rahmen', (), body, np.zeros(3), 80000)
    for corner in gazebo.CORNERS:
        x, y, _ = model.ros(model.wheel_at[corner])
        side = np.sign(y)
        pivot = lambda z: (x, side * inner / 1000, z / 1000)
        for kind, parts in arms[corner].items():
            add(kind, corner, parts, pivot(low if kind == 'unten' else up), 5000)
        add('traeger', corner, groups[tuple(corner), 'carrier'], (x, y, 0), 4000)
        add('rad', corner, groups[corner, 'wheel'], (x, y, 0), 8000)

    sprung = model.mass_of(groups['body'])
    for _, g, c, size in gazebo.MASS['ohne_step'][model.key]:
        sprung += gazebo.Mass.box(g / 1000, model.ros(c), np.abs(model.ros(np.add(c, size)) - model.ros(c)))
    lidar = gazebo.find(model.parts, gazebo.SIM['lidar_gehaeuse'])
    lo, hi = bbox(lidar)
    sprung += gazebo.Mass.box(gazebo.SIM['lidar_g'] / 1000, model.ros((lo + hi) / 2), np.abs(model.ros(hi) - model.ros(lo)))
    wheel = model.mass_of(groups[('middle', 'left'), 'carrier'] + groups[('middle', 'left'), 'wheel'])
    total = sprung
    for corner in gazebo.CORNERS:
        total += gazebo.Mass(wheel.m, model.ros(model.wheel_at[corner]))

    x, y, _ = model.ros(model.wheel_at['front', 'left'])
    eye = state(0)[1]
    bolt = np.median([np.abs(centre([p])) for a in arms.values() for p in a['unten'] if p[0].startswith('Hexagon Socket')], axis=0)
    data = dict(
        radius=model.radius, breite=model.width, achsen=[x, 0, -x], spur=y,
        lenker=dict(innen=inner, unten=low, oben=up, laenge=length), auge=eye.tolist(), daempfer=state(0)[2], schraube=[bolt[0] - inner, bolt[2] - model.mid[2] - low],
        weg=model.travel, federrate=2 * SPRING * ratio(0) ** 2, uebersetzung=abs(ratio(0)),
        masse=total.m, gefedert=sprung.m, rad=wheel.m, schwerpunkt=total.c.tolist(), lidar=model.sensors()['lidar'][0].tolist(), netze=meshes)
    (model.dir / 'fahrwerk.json').write_text(json.dumps(data, indent=1, default=float))
    print({k: v for k, v in data.items() if k != 'netze'})


if __name__ == '__main__':
    update(HERE, build)
