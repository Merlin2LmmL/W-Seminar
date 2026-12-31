"""EKF-SLAM für die Animation: python3 rechnung.py [Lauf] schreibt daten.json, mit --pruefen folgt die Statistik."""
import base64
import json
import sys
from pathlib import Path

import numpy as np

# Annahmen, nicht am Rover gemessen
SLIP_D = 0.05                  # m je Wurzel(m), Streuung der gefahrenen Strecke
SLIP_T = np.radians(4.0)       # rad je Wurzel(m), Streuung der Richtung
PATCH = 0.25                   # m, auf dieser Strecke bleibt der Schlupf gleich
RANGE_SD = 0.03                # m, Abstand zur Mitte eines Steins
BEARING_SD = np.radians(1.5)
BEAM_SD = 0.02                 # m, einzelner Laserstrahl
REACH = 2.3                    # m, bis hierhin wird ausgewertet

STEP = 0.01                    # m
CELL = 0.05                    # m
GRID = (-2.6, -2.6, 172, 142)  # linke untere Ecke in m, Zellen in x und y
CHI2_95 = 5.991                # 95 %, zwei Freiheitsgrade

ROUTE = [(0, 0), (1.0, -0.22), (2.1, -0.05), (2.95, 0.62), (2.95, 1.55), (2.15, 2.1), (1.1, 1.9), (0.2, 2.1),
         (-0.62, 1.6), (-0.72, 0.6)]
STOPS = 5                      # Messungen nach der ersten
# Mitte x, y und Radius in m
ROCKS = np.array([
    (0.62, 0.72, 0.13), (-0.62, -0.62, 0.10), (1.15, -0.98, 0.17), (1.72, 0.80, 0.10), (2.75, -0.75, 0.12),
    (3.78, 0.38, 0.16), (2.18, 1.30, 0.14), (3.72, 1.95, 0.11), (2.62, 2.85, 0.18), (1.40, 2.72, 0.11),
    (0.72, 1.36, 0.09), (0.02, 2.88, 0.14), (-1.42, 2.05, 0.12), (-1.55, 0.72, 0.17), (-0.02, 1.02, 0.08),
])


def wrap(a):
    return (a + np.pi) % (2 * np.pi) - np.pi


def route():
    """Geschlossener Catmull-Rom-Spline, alle STEP Meter ein Punkt."""
    p = np.array(ROUTE, float)
    fine = []
    for i in range(len(p)):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % len(p)], p[(i + 2) % len(p)]
        for u in np.linspace(0, 1, 400, endpoint=False):
            fine.append(0.5 * (2 * b + (c - a) * u + (2 * a - 5 * b + 4 * c - d) * u**2 + (3 * b - a - 3 * c + d) * u**3))
    fine = np.array(fine + [fine[0]])
    s = np.r_[0, np.cumsum(np.hypot(*np.diff(fine, axis=0).T))]
    even = np.linspace(0, s[-1], round(s[-1] / STEP) + 1)
    return np.c_[np.interp(even, s, fine[:, 0]), np.interp(even, s, fine[:, 1])]


PATH = route()
HEADING = np.arctan2(*(PATH[1] - PATH[0])[::-1])


def steer(pose, i, ahead=30):
    """Krümmung aus Pure Pursuit, gerechnet mit der geschätzten Lage."""
    goal = PATH[(i + ahead) % (len(PATH) - 1)] - pose[:2]
    return 2 * np.sin(np.arctan2(goal[1], goal[0]) - pose[2]) / np.hypot(*goal)


def move(pose, d, turn):
    mid = pose[2] + turn / 2
    return pose + [d * np.cos(mid), d * np.sin(mid), turn]


def visible(pose):
    """Steine in Reichweite, die kein näherer Stein verdeckt."""
    off = ROCKS[:, :2] - pose[:2]
    dist, angle = np.hypot(*off.T), np.arctan2(off[:, 1], off[:, 0])
    seen = []
    for j in np.argsort(dist):
        if dist[j] < REACH and all(abs(wrap(angle[j] - angle[k])) > np.arcsin(ROCKS[k, 2] / dist[k]) for k in seen):
            seen.append(int(j))
    return seen


def beams(pose, rng, n=1440):
    """Entfernungen zu den Steinen in einem Rundumscan, inf ohne Treffer."""
    angle = np.linspace(-np.pi, np.pi, n, endpoint=False)
    ray = np.c_[np.cos(angle + pose[2]), np.sin(angle + pose[2])]
    hit = np.full(n, np.inf)
    for x, y, r in ROCKS:
        rel = np.array([x, y]) - pose[:2]
        along = ray @ rel
        gap = r**2 - (rel @ rel - along**2)
        ok = (gap > 0) & (along > 0)
        hit[ok] = np.minimum(hit[ok], along[ok] - np.sqrt(gap[ok]))
    hit[hit > REACH] = np.inf
    return angle, hit + rng.normal(0, BEAM_SD, n)


def add_scan(logodds, pose, angle, hit):
    """Belegungsgitter mit logarithmischen Chancen, eingetragen von der geschätzten Lage aus."""
    x0, y0, nx, ny = GRID
    cx, cy = np.meshgrid(x0 + (np.arange(nx) + 0.5) * CELL, y0 + (np.arange(ny) + 0.5) * CELL)
    dx, dy = cx - pose[0], cy - pose[1]
    dist = np.hypot(dx, dy)
    beam = np.round((wrap(np.arctan2(dy, dx) - pose[2]) + np.pi) / (2 * np.pi) * len(angle)).astype(int) % len(angle)
    free = dist < np.minimum(hit[beam], REACH) - CELL / 2
    logodds[free] -= 0.9
    ends = np.isfinite(hit)
    ex = pose[0] + hit[ends] * np.cos(angle[ends] + pose[2])
    ey = pose[1] + hit[ends] * np.sin(angle[ends] + pose[2])
    cells = np.unique(np.c_[(ey - y0) // CELL, (ex - x0) // CELL].astype(int), axis=0)
    logodds[cells[:, 0], cells[:, 1]] += 2.2
    np.clip(logodds, -4, 4, out=logodds)


class Filter:
    def __init__(self):
        self.x = np.array([*PATH[0], HEADING])
        self.P = np.zeros((3, 3))
        self.index = {}

    def measure(self, rock, z):
        R = np.diag([RANGE_SD**2, BEARING_SD**2])
        if rock not in self.index:
            self.add(rock, z, R)
            return
        j = self.index[rock]
        dx, dy = self.x[j:j + 2] - self.x[:2]
        q = dx * dx + dy * dy
        r = np.sqrt(q)
        H = np.zeros((2, len(self.x)))
        H[:, :3] = [[-dx / r, -dy / r, 0], [dy / q, -dx / q, -1]]
        H[:, j:j + 2] = [[dx / r, dy / r], [-dy / q, dx / q]]
        v = z - [r, np.arctan2(dy, dx) - self.x[2]]
        v[1] = wrap(v[1])
        K = np.linalg.solve(H @ self.P @ H.T + R, H @ self.P).T
        self.x = self.x + K @ v
        A = np.eye(len(self.x)) - K @ H
        self.P = A @ self.P @ A.T + K @ R @ K.T

    def add(self, rock, z, R):
        n, a = len(self.x), self.x[2] + z[1]
        c, s = np.cos(a), np.sin(a)
        Gx, Gz = np.array([[1, 0, -z[0] * s], [0, 1, z[0] * c]]), np.array([[c, -z[0] * s], [s, z[0] * c]])
        P = np.zeros((n + 2, n + 2))
        P[:n, :n] = self.P
        P[n:, :n] = Gx @ self.P[:3]
        P[:n, n:] = P[n:, :n].T
        P[n:, n:] = Gx @ self.P[:3, :3] @ Gx.T + Gz @ R @ Gz.T
        self.x = np.r_[self.x, self.x[0] + z[0] * c, self.x[1] + z[0] * s]
        self.P = P
        self.index[rock] = n


def run(seed, mapping=False):
    rng, beam_rng = np.random.default_rng(seed), np.random.default_rng([seed, 1])
    f = Filter()
    truth = f.x.copy()
    wheels = truth.copy()                      # nur Radumdrehungen, nie korrigiert
    logodds = np.zeros(GRID[:1:-1])
    legs, scans = [], []

    def scan():
        before = f.x[:3].copy(), f.P[:2, :2].copy()
        seen = visible(truth)
        known = [j for j in seen if j in f.index]
        for j in known + [j for j in seen if j not in known]:
            dx, dy = ROCKS[j, :2] - truth[:2]
            z = np.array([np.hypot(dx, dy) + rng.normal(0, RANGE_SD),
                          wrap(np.arctan2(dy, dx) - truth[2] + rng.normal(0, BEARING_SD))])
            f.measure(j, z)
        if mapping:
            add_scan(logodds, f.x[:3], *beams(truth, beam_rng))
        scans.append(dict(truth=truth.copy(), before=before, after=(f.x[:3].copy(), f.P[:2, :2].copy()), seen=seen,
                          known=known, grid=1 / (1 + np.exp(-logodds)) if mapping else None))

    scan()
    marks = np.round(np.linspace(0, len(PATH) - 1, STOPS + 1)).astype(int)
    for a, b in zip(marks, marks[1:]):
        rows, i = [], a
        rows.append((truth.copy(), f.x[:3].copy(), f.P[:2, :2].copy(), wheels.copy()))
        while i < b:
            steps = min(round(PATCH / STEP), b - i)
            length = steps * STEP
            Q = np.diag([SLIP_D**2, SLIP_T**2]) / length         # Streuung der Schlupfrate
            slip = rng.normal(0, np.sqrt(np.diag(Q)))
            P0, F, J = f.P.copy(), np.eye(len(f.x)), np.zeros((len(f.x), 2))
            for _ in range(steps):
                turn = steer(f.x, i) * STEP
                mid = f.x[2] + turn / 2
                Fi = np.eye(len(f.x))
                Fi[0, 2], Fi[1, 2] = -STEP * np.sin(mid), STEP * np.cos(mid)
                G = np.zeros((len(f.x), 2))
                G[:3] = [[STEP * np.cos(mid), -STEP * STEP / 2 * np.sin(mid)],
                         [STEP * np.sin(mid), STEP * STEP / 2 * np.cos(mid)], [0, STEP]]
                F, J = Fi @ F, Fi @ J + G
                f.x[:3] = move(f.x[:3], STEP, turn)
                f.P = F @ P0 @ F.T + J @ Q @ J.T
                truth = move(truth, STEP * (1 + slip[0]), turn + STEP * slip[1])
                wheels = move(wheels, STEP, turn)
                i += 1
                rows.append((truth.copy(), f.x[:3].copy(), f.P[:2, :2].copy(), wheels.copy()))
        legs.append(rows)
        scan()
    return dict(legs=legs, scans=scans)


def nees(truth, est, P):
    e = (truth - est)[:2]
    return e @ np.linalg.solve(P, e)


def major(P):
    return np.sqrt(CHI2_95 * np.linalg.eigvalsh(P)[-1])


def summary(result):
    return [dict(vor=major(s['before'][1]), nach=major(s['after'][1]),
                 fehler_vor=np.hypot(*(s['truth'] - s['before'][0])[:2]), fehler_nach=np.hypot(*(s['truth'] - s['after'][0])[:2]),
                 d2_vor=nees(s['truth'], *s['before']), d2_nach=nees(s['truth'], *s['after']),
                 bekannt=len(s['known']), neu=len(s['seen']) - len(s['known'])) for s in result['scans'][1:]]


def check(runs=2000):
    rows = []
    for seed in range(runs):
        result = run(seed)
        end = result['legs'][-1][-1]
        rows.append([[s['d2_vor'], s['d2_nach'], s['fehler_vor'], s['fehler_nach']] for s in summary(result)]
                    + [[np.hypot(*(end[0] - end[3])[:2])] * 4])
    d = np.array(rows)
    for k in range(STOPS):
        inside = (d[:, k, :2] < CHI2_95).mean(axis=0) * 100
        print(f'Messung {k + 1}: in der 95-%-Ellipse vorher {inside[0]:.1f} %, nachher {inside[1]:.1f} %, '
              f'mittlere Abweichung {d[:, k, 2].mean() * 100:.1f} cm, {d[:, k, 3].mean() * 100:.1f} cm')
    print(f'nur Radumdrehungen am Ende: Mittel {d[:, -1, 0].mean() * 100:.0f} cm, Median {np.median(d[:, -1, 0]) * 100:.0f} cm')


def export(seed):
    result = run(seed, mapping=True)
    num = lambda v, n=4: [round(float(x), n) for x in np.ravel(v)]
    flat = lambda P: num([P[0, 0], P[0, 1], P[1, 1]], 7)
    data = dict(
        lauf=seed, zelle=CELL, gitter=GRID, reichweite=REACH, chi2=CHI2_95, steine=ROCKS.tolist(),
        fahrten=[dict(wahr=[num(r[0]) for r in leg], schaetzung=[num(r[1]) for r in leg], kov=[flat(r[2]) for r in leg],
                      raeder=[num(r[3]) for r in leg]) for leg in result['legs']],
        messungen=[dict(wahr=num(s['truth']), vorher=num(s['before'][0]), kovVorher=flat(s['before'][1]),
                        nachher=num(s['after'][0]), kovNachher=flat(s['after'][1]), bekannt=s['known'], gesehen=s['seen'],
                        karte=base64.b64encode((s['grid'] * 255).round().astype(np.uint8).tobytes()).decode())
                   for s in result['scans']])
    Path(__file__).with_name('daten.json').write_text(json.dumps(data, separators=(',', ':')))
    for k, s in enumerate(summary(result)):
        print(k + 1, ' '.join(f'{n}={v:.3f}' if isinstance(v, float) else f'{n}={v}' for n, v in s.items()))
    end = result['legs'][-1][-1]
    print(f'Strecke {(len(PATH) - 1) * STEP:.2f} m, nur Radumdrehungen {np.hypot(*(end[0] - end[3])[:2]) * 100:.0f} cm daneben')


if __name__ == '__main__':
    numbers = [int(a) for a in sys.argv[1:] if a.isdigit()]
    export(numbers[0] if numbers else 132)
    if '--pruefen' in sys.argv:
        check()
