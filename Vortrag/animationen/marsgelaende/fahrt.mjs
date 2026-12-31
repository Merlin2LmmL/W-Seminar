// Fahrt des Rovers über das Gelände mit EKF-SLAM: node fahrt.mjs [--pruefen]
//
// Rover, Räder und Federn rechnet physics.js aus dem Mars-Terrain-Generator, der Schlupf entsteht also durch das Gelände.
// Das Filter kennt nur Radwinkel, Drehraten und die Punktwolke des LiDAR.
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { execFile } from 'node:child_process';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';

const HERE = fileURLToPath(new URL('.', import.meta.url));
const PHYSICS = HERE + '../../../mars-terrain-generator/src/marsterrain/web/physics.js';

const SPEED = 0.4, AHEAD = 0.4;              // m/s, Vorausblick der Steuerung in m
const TURN = 0.6, BEND = 0.45;                // größte Drehrate in rad/s, ab diesem Winkel in rad dreht er auf der Stelle
const SOFT = [0.4, 1.2];                     // größte Beschleunigung in m/s² und rad/s²
const STOPS = 6;
const BELLY = 0.035, WHEELS = 0.07;          // so hohe Hindernisse passen nicht unter den Boden, nicht unter die Räder
const LIDAR = { rays: 200000, seconds: 2, from: -52, to: 7, noise: 0.02, near: 0.25, reach: 5 };   // Mid-360, kopfüber
const GYRO = { noise: 0.0045, bias: 0.02, scale: 0.005 };        // °/√s, °/s, relativ
const TILT = 0.2;                            // ° Fehler der Neigung im Stand
const CHI2 = 5.991;                          // 95 % bei zwei Freiheitsgraden
const CELL = 0.05, STEP_LIMIT = 0.07;        // Karte: Zellgröße, ab dieser Höhe über dem Boden Hindernis

// aus node fahrt.mjs --kalibrieren, siehe README
const MODEL = JSON.parse(readFileSync(HERE + 'modell.json'));

const DEG = Math.PI / 180;
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

function generator(seed) {
  let s = seed >>> 0;
  const uniform = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const normal = sd => sd * Math.sqrt(-2 * Math.log(1 - uniform())) * Math.cos(2 * Math.PI * uniform());
  return { uniform, normal };
}

function openTerrain(folder) {
  const head = JSON.parse(readFileSync(folder + '/gelaende.json'));
  const raw = readFileSync(folder + '/hoehe.bin'), bits = readFileSync(folder + '/weich.bin');
  const n = head.n, res = head.raster, half = (n - 1) * res / 2;
  const z = new Float32Array(raw.buffer, raw.byteOffset, n * n);
  const last = i => i < 0 ? 0 : i > n - 1 ? n - 1 : i;
  const height = (x, y) => {
    const u = (x + half) / res, v = (y + half) / res, j = Math.floor(u), i = Math.floor(v), a = u - j, b = v - i;
    const i0 = last(i) * n, i1 = last(i + 1) * n, j0 = last(j), j1 = last(j + 1);
    return (z[i0 + j0] * (1 - a) + z[i0 + j1] * a) * (1 - b) + (z[i1 + j0] * (1 - a) + z[i1 + j1] * a) * b;
  };
  const soft = (x, y) => { const k = last(Math.round((y + half) / res)) * n + last(Math.round((x + half) / res)); return (bits[k >> 3] >> 7 - (k & 7) & 1) === 1; };

  // highest point of each 16 cm block and its neighbours: rays above it can take a long step
  const size = Math.round(0.16 / res), m = Math.ceil(n / size), top = new Float32Array(m * m).fill(-1e9), roof = new Float32Array(m * m).fill(-1e9);
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const k = (i / size | 0) * m + (j / size | 0); if (z[i * n + j] > top[k]) top[k] = z[i * n + j]; }
  for (let i = 0; i < m; i++) for (let j = 0; j < m; j++) for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) {
    const p = i + a, q = j + b;
    if (p >= 0 && q >= 0 && p < m && q < m) roof[i * m + j] = Math.max(roof[i * m + j], top[p * m + q]);
  }
  const block = size * res;
  // distance to the ground along a ray, Infinity without a hit
  function cast(x, y, h, dx, dy, dz, reach) {
    const flat = Math.hypot(dx, dy) || 1e-9, fine = res / flat, long = block / flat;
    let d = 0, gap = h - height(x, y);
    while (d < reach) {
      const px = x + dx * d, py = y + dy * d, pz = h + dz * d;
      const p = (py + half) / block | 0, q = (px + half) / block | 0;
      if (p < 0 || q < 0 || p >= m || q >= m) return Infinity;
      if (pz + Math.min(0, dz * long) > roof[p * m + q]) { d += long; gap = 1; continue; }
      const next = pz + dz * fine - height(px + dx * fine, py + dy * fine);
      if (next <= 0) { const now = pz - height(px, py); return d + fine * (now <= 0 ? 0 : now / (now - next)); }
      gap = next; d += fine;
    }
    return Infinity;
  }
  return { ...head, z, half, height, soft, cast };
}

// ---- Rover ----
const { createRover, ROVER } = new Function(readFileSync(PHYSICS, 'utf8').replaceAll('-0.038]', '-0.0408]') +       // Unterkante des Rahmens laut CAD
  '\nreturn { createRover, ROVER }')();
const car = JSON.parse(readFileSync(HERE + 'rover/fahrwerk.json'));
{
  const load = car.gefedert * 9.81 / 6;
  Object.assign(ROVER, {
    mass: car.masse, body: car.gefedert, wheelMass: car.rad, centre: car.schwerpunkt, radius: car.radius, width: car.breite, track: car.spur, axles: car.achsen,
    spring: car.federrate, free: -load / car.federrate,          // Vorspannung so, dass der Rover steht wie im CAD-Modell
    damping: 2 * 0.35 * Math.sqrt(car.federrate * car.gefedert / 6), droop: car.weg[0], bump: car.weg[1],
  });
}
const mul = (m, [x, y, z]) => [x * m[0] + y * m[3] + z * m[6], x * m[1] + y * m[4] + z * m[7], x * m[2] + y * m[5] + z * m[8]];      // m: axes as rows

// rotation vector in the body frame that turns the axes a into b
function turned(a, b) {
  const r = (i, j) => a[3 * i] * b[3 * j] + a[3 * i + 1] * b[3 * j + 1] + a[3 * i + 2] * b[3 * j + 2];
  return [(r(2, 1) - r(1, 2)) / 2, (r(0, 2) - r(2, 0)) / 2, (r(1, 0) - r(0, 1)) / 2];
}
function turn(m, v) {
  const a = Math.hypot(...v);
  if (a < 1e-12) return m;
  const [x, y, z] = v.map(c => c / a), c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  const cols = [[c + x * x * t, x * y * t + z * s, x * z * t - y * s], [x * y * t - z * s, c + y * y * t, y * z * t + x * s], [x * z * t + y * s, y * z * t - x * s, c + z * z * t]];
  return cols.flatMap(col => mul(m, col));
}
// axes from heading and from the direction of gravity seen by the rover
function upright(up, yaw) {
  const [a, b, c] = up, k = Math.hypot(a, c) || 1e-9;            // forward axis without its vertical part
  const x = [c / k, 0, -a / k], y = [b * x[2] - c * x[1], c * x[0] - a * x[2], a * x[1] - b * x[0]];   // in the body frame, y = up × x
  const s = Math.sin(yaw), d = Math.cos(yaw);
  return [0, 1, 2].flatMap(i => [x[i] * d - y[i] * s, x[i] * s + y[i] * d, up[i]]);
}

// ---- LiDAR ----
// points of a scan in the levelled frame of the rover, heading not removed: x forward, z above base_link
function scanPoints(t, rover, level, rng) {
  const { p, m } = rover.state, at = mul(m, car.lidar).map((v, i) => v + p[i]);
  const lo = Math.sin(LIDAR.from * DEG), hi = Math.sin(LIDAR.to * DEG), pts = [];
  for (let i = 0; i < LIDAR.rays * LIDAR.seconds; i++) {
    const s = Math.sin((LIDAR.from + (LIDAR.to - LIDAR.from) * rng.uniform()) * DEG), a = 2 * Math.PI * rng.uniform(), c = Math.sqrt(1 - s * s);
    const ray = [c * Math.cos(a), c * Math.sin(a), s], d = t.cast(...at, ...mul(m, ray), LIDAR.reach * 1.2);
    if (d === Infinity || d < LIDAR.near) continue;
    const r = d + rng.normal(LIDAR.noise);
    pts.push(mul(level, [car.lidar[0] + ray[0] * r, car.lidar[1] + ray[1] * r, car.lidar[2] + ray[2] * r]));
  }
  return pts;
}

// Height above the ground: lowest points, opened with a window wider than any stone
const GRID = { cell: 0.04, n: 251, window: 6 };
function relief(points) {
  const { cell, n, window: w } = GRID, half = n >> 1, low = new Float32Array(n * n).fill(Infinity), high = new Float32Array(n * n).fill(-Infinity);
  const index = ([x, y]) => { const j = Math.round(x / cell) + half, i = Math.round(y / cell) + half; return i < 0 || j < 0 || i >= n || j >= n ? -1 : i * n + j; };
  for (const p of points) {
    const k = index(p), down = p[2] - car.lidar[2], sure = 2 * LIDAR.noise * Math.abs(down) / Math.hypot(p[0], p[1], down);       // steep beams turn the noise of the distance into height
    if (k >= 0) { low[k] = Math.min(low[k], p[2] + sure); high[k] = Math.max(high[k], p[2] - sure); }
  }
  const pass = (src, step, best, none) => {
    const out = new Float32Array(n * n).fill(none);
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
      const at = step === 1 ? j : i, k = i * n + j;
      let v = none;
      for (let d = Math.max(-w, -at); d <= Math.min(w, n - 1 - at); d++) { const s = src[k + d * step]; if (s !== none) v = v === none ? s : best(v, s); }
      out[k] = v;
    }
    return out;
  };
  const eroded = pass(pass(low, 1, Math.min, Infinity), n, Math.min, Infinity);
  for (let k = 0; k < n * n; k++) if (eroded[k] === Infinity) eroded[k] = -Infinity;
  const ground = pass(pass(eroded, 1, Math.max, -Infinity), n, Math.max, -Infinity);
  return { index, high, ground };
}

// Way along a piece of the route over ground the rover can cross, found in the scan alone. Local metres, from [0, 0].
function plan(points, route) {
  const { cell, n } = GRID, half = n >> 1, { index, high, ground } = relief(points), sum = new Float32Array(n * n), count = new Float32Array(n * n);
  for (const p of points) { const k = index(p); if (k >= 0) { sum[k] += p[2] - ground[k]; count[k]++; } }
  const bumps = sum.map((s, k) => count[k] ? Math.max(s / count[k], high[k] - ground[k]) : 0);
  const widest = w => { let a = bumps; for (const step of [1, n]) { const b = a.slice(); for (let k = w * step; k < n * n - w * step; k++) for (let d = -w; d <= w; d++) b[k] = Math.max(b[k], a[k + d * step]); a = b; } return a; };
  const belly = widest(1), wheels = widest(4), price = new Float32Array(n * n).fill(Infinity);
  for (let i = 2; i < n - 2; i++) for (let j = 2; j < n - 2; j++) {
    const k = i * n + j, dx = ground[k + 2] - ground[k - 2], dy = ground[k + 2 * n] - ground[k - 2 * n], slope = Math.hypot(dx, dy) / (4 * cell);
    price[k] = 1 + (belly[k] / 0.012) ** 2 + (wheels[k] / 0.03) ** 2 + (Number.isFinite(slope) ? (slope / 0.12) ** 2 : 2) + (count[k] ? 0 : 0.5)
      + (belly[k] > BELLY ? 60 : 0) + (wheels[k] > WHEELS ? 60 : 0);
  }
  // the route goes around sand and slopes, so stay close to it
  for (let i = 2; i < n - 2; i++) for (let j = 2; j < n - 2; j++) {
    let away = Infinity;
    for (let r = 0; r < route.length; r += 4) away = Math.min(away, (route[r][0] - (j - half) * cell) ** 2 + (route[r][1] - (i - half) * cell) ** 2);
    price[i * n + j] += away / 0.2 ** 2;
  }
  const goal = route.at(-1), at = p => (Math.round(p[1] / cell) + half) * n + Math.round(p[0] / cell) + half;
  let end = at(goal), best = Infinity;
  for (let a = -6; a <= 6; a++) for (let b = -6; b <= 6; b++) { const k = at(goal) + a * n + b, c = price[k] + Math.hypot(a, b) / 2; if (c < best) { best = c; end = k; } }
  const cost = new Float64Array(n * n).fill(Infinity), from = new Int32Array(n * n).fill(-1), heap = [[0, at([0, 0])]];
  cost[heap[0][1]] = 0;
  while (heap.length) {
    const [c, k] = heap[0], last = heap.pop();
    if (heap.length) { let i = 0; for (;;) { let j = 2 * i + 1; if (j >= heap.length) break; if (j + 1 < heap.length && heap[j + 1][0] < heap[j][0]) j++; if (heap[j][0] >= last[0]) break; heap[i] = heap[j]; i = j; } heap[i] = last; }
    if (k === end) break;
    if (c > cost[k]) continue;
    for (const [d, l] of [[1, 1], [-1, 1], [n, 1], [-n, 1], [n + 1, 1.414], [n - 1, 1.414], [1 - n, 1.414], [-n - 1, 1.414]]) {
      const q = k + d, e = c + l * price[q];
      if (!(e < cost[q])) continue;
      cost[q] = e; from[q] = k;
      let i = heap.push(null) - 1;
      while (i && heap[i - 1 >> 1][0] > e) { heap[i] = heap[i - 1 >> 1]; i = i - 1 >> 1; }
      heap[i] = [e, q];
    }
  }
  let way = [];
  for (let k = end; k >= 0; k = from[k]) way.unshift([(k % n - half) * cell, ((k / n | 0) - half) * cell]);
  for (let pass = 0; pass < 50; pass++) way = way.map((p, i) => i && i < way.length - 1 ? [0, 1].map(a => (way[i - 1][a] + 2 * p[a] + way[i + 1][a]) / 4) : p);
  const fine = [];
  for (let i = 1; i < way.length; i++) for (let u = 0; u < 1; u += 0.5) fine.push([0, 1].map(a => way[i - 1][a] + (way[i][a] - way[i - 1][a]) * u));
  return [...fine, way.at(-1) ?? [0, 0]];
}

// Stones: connected cells that stand out of the ground. Seen only from the front, so the middle lies half a width behind it.
function findStones(points) {
  const { n } = GRID, { index, high, ground } = relief(points);
  const stands = Uint8Array.from(high, (h, k) => h - ground[k] > 0.05 ? 1 : 0), label = new Int32Array(n * n), groups = [[]];
  for (let k = 0; k < n * n; k++) {
    if (!stands[k] || label[k]) continue;
    const id = groups.length, todo = [k];
    label[k] = id; groups.push([]);
    while (todo.length) {
      const c = todo.pop();
      for (const d of [-n - 1, -n, -n + 1, -1, 1, n - 1, n, n + 1]) if (stands[c + d] && !label[c + d]) { label[c + d] = id; todo.push(c + d); }
    }
  }
  for (const p of points) { const k = index(p); if (k >= 0 && label[k] && p[2] - ground[k] > 0.04) groups[label[k]].push([p[0], p[1], p[2] - ground[k]]); }
  const stones = [];
  for (const g of groups) {
    if (g.length < 15) continue;
    const tall = g.map(p => p[2]).sort((a, b) => a - b)[Math.floor(g.length * 0.95)];
    const mid = Math.atan2(g.reduce((s, p) => s + p[1], 0), g.reduce((s, p) => s + p[0], 0));
    const angles = g.map(p => wrap(Math.atan2(p[1], p[0]) - mid)).sort((a, b) => a - b), dist = g.map(p => Math.hypot(p[0], p[1])).sort((a, b) => a - b);
    const q = f => Math.floor(f * (g.length - 1)), from = angles[q(0.02)], to = angles[q(0.98)], front = dist[q(0.05)];
    const width = 2 * front * Math.tan((to - from) / 2);
    if (tall < 0.075 || width < 0.07 || width > 0.45 || front + width > LIDAR.reach || dist[q(0.98)] - front > 0.45) continue;
    stones.push({ r: front + width / 2, a: wrap(mid + (from + to) / 2), width, tall, points: g.length });
  }
  return stones;
}

// ---- Filter ----
const zeros = (r, c) => Array.from({ length: r }, () => new Float64Array(c));
class Filter {
  constructor(x, y, a) { this.x = [x, y, a]; this.P = zeros(3, 3); this.stones = 0; }

  // step: Weg vor und zur Seite, turn: Drehung in der Ebene, l: mittlerer Rollweg der Räder, auch beim Drehen, slope: Neigung
  move(step, turn, l, slope) {
    const c = Math.cos(this.x[2]), s = Math.sin(this.x[2]), dx = step[0] * c - step[1] * s, dy = step[0] * s + step[1] * c, { P } = this, n = this.x.length;
    this.x[0] += dx; this.x[1] += dy; this.x[2] = wrap(this.x[2] + turn);
    for (let j = 0; j < n; j++) { P[0][j] -= dy * P[2][j]; P[1][j] += dx * P[2][j]; }
    for (let i = 0; i < n; i++) { P[i][0] -= dy * P[i][2]; P[i][1] += dx * P[i][2]; }
    const slip = (MODEL.rutschen * slope) ** 2, along = (MODEL.laengs ** 2 + slip) * l, across = (MODEL.quer ** 2 + slip) * l;
    P[0][0] += along * c * c + across * s * s; P[1][1] += along * s * s + across * c * c;
    P[0][1] += (along - across) * c * s; P[1][0] = P[0][1];
    P[2][2] += MODEL.drehung ** 2 * l;
  }

  expected(j, z) {
    const k = 3 + 2 * j, dx = this.x[k] - this.x[0], dy = this.x[k + 1] - this.x[1], q = dx * dx + dy * dy, r = Math.sqrt(q), { P } = this;
    const H = [[[0, -dx / r], [1, -dy / r], [k, dx / r], [k + 1, dy / r]], [[0, dy / q], [1, -dx / q], [2, -1], [k, -dy / q], [k + 1, dx / q]]];
    const PH = zeros(P.length, 2);
    for (let i = 0; i < P.length; i++) for (let b = 0; b < 2; b++) for (const [c, h] of H[b]) PH[i][b] += P[i][c] * h;
    const S = [[0, 0], [0, 0]];
    for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) for (const [c, h] of H[a]) S[a][b] += h * PH[c][b];
    S[0][0] += noiseR(z) ** 2; S[1][1] += noiseA(z) ** 2;
    const v = [z.r - r, wrap(z.a - Math.atan2(dy, dx) + this.x[2])], det = S[0][0] * S[1][1] - S[0][1] * S[1][0];
    const I = [[S[1][1] / det, -S[0][1] / det], [-S[1][0] / det, S[0][0] / det]];
    return { PH, I, v, d2: v[0] * (I[0][0] * v[0] + I[0][1] * v[1]) + v[1] * (I[1][0] * v[0] + I[1][1] * v[1]) };
  }

  correct({ PH, I, v }) {
    const n = this.x.length, K = PH.map(([a, b]) => [a * I[0][0] + b * I[1][0], a * I[0][1] + b * I[1][1]]);
    for (let i = 0; i < n; i++) {
      this.x[i] += K[i][0] * v[0] + K[i][1] * v[1];
      for (let j = 0; j < n; j++) this.P[i][j] -= K[i][0] * PH[j][0] + K[i][1] * PH[j][1];
    }
    this.x[2] = wrap(this.x[2]);
    for (let i = 0; i < n; i++) for (let j = 0; j < i; j++) this.P[i][j] = this.P[j][i] = (this.P[i][j] + this.P[j][i]) / 2;
  }

  add(z) {
    const a = this.x[2] + z.a, c = Math.cos(a), s = Math.sin(a), n = this.x.length, P = zeros(n + 2, n + 2), old = this.P;
    const G = [[1, 0, -z.r * s], [0, 1, z.r * c]], sr = noiseR(z) ** 2, sa = noiseA(z) ** 2;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P[i][j] = old[i][j];
    for (let b = 0; b < 2; b++) for (let j = 0; j < n; j++) P[n + b][j] = P[j][n + b] = G[b].reduce((t, g, k) => t + g * old[k][j], 0);
    for (let b = 0; b < 2; b++) for (let d = 0; d < 2; d++) P[n + b][n + d] = G[d].reduce((t, g, k) => t + g * P[n + b][k], 0);
    P[n][n] += c * c * sr + z.r ** 2 * s * s * sa; P[n + 1][n + 1] += s * s * sr + z.r ** 2 * c * c * sa;
    P[n][n + 1] += c * s * (sr - z.r ** 2 * sa); P[n + 1][n] = P[n][n + 1];
    this.x.push(this.x[0] + z.r * c, this.x[1] + z.r * s);
    this.P = P;
    return this.stones++;
  }

  // Welche Steine sind schon bekannt? Der Kurs ist gut bekannt, gesucht ist die Verschiebung, bei der möglichst viele
  // gefundene Steine auf Landmarken fallen. Erlaubt sind nur Verschiebungen, die zur Unsicherheit der Schätzung passen.
  match(found) {
    const [a, b, c] = this.cov, d = (a + 1e-3) * (c + 1e-3) - b * b, spots = found.map(z => [this.x[0] + z.r * Math.cos(this.x[2] + z.a), this.x[1] + z.r * Math.sin(this.x[2] + z.a)]);
    const marks = Array.from({ length: this.stones }, (_, j) => [this.x[3 + 2 * j], this.x[4 + 2 * j]]);
    const all = [];
    for (const s of spots) for (const m of marks) {
      const dx = m[0] - s[0], dy = m[1] - s[1];
      if (((c + 1e-3) * dx * dx - 2 * b * dx * dy + (a + 1e-3) * dy * dy) / d > 36) continue;
      const pairs = [], taken = new Set();
      let off = 0;
      spots.forEach((p, i) => {
        let near = -1, gap = 0.12 + 0.02 * found[i].r;
        marks.forEach((q, j) => { const g = Math.hypot(q[0] - p[0] - dx, q[1] - p[1] - dy); if (g < gap && !taken.has(j)) { gap = g; near = j; } });
        if (near >= 0) { pairs.push([i, near]); taken.add(near); off += gap; }
      });
      all.push({ pairs, off, dx, dy });
    }
    all.sort((p, q) => q.pairs.length - p.pairs.length || p.off - q.off);
    // at least three stones, and no other shift that fits as many
    const [best] = all, other = all.find(o => Math.hypot(o.dx - best.dx, o.dy - best.dy) > 0.25);
    return best && best.pairs.length >= 3 && (!other || other.pairs.length < best.pairs.length) ? best.pairs : [];
  }

  observe(found) {
    const known = [], fresh = [];
    for (const [i, stone] of this.match(found)) {
      const e = this.expected(stone, found[i]);
      if (e.d2 < 36) { this.correct(e); known.push({ stone, i }); }
    }
    if (this.stones && !known.length) return { known, fresh };
    found.forEach((z, i) => {
      if (known.some(k => k.i === i)) return;
      const x = this.x[0] + z.r * Math.cos(this.x[2] + z.a), y = this.x[1] + z.r * Math.sin(this.x[2] + z.a);
      for (let j = 0; j < this.stones; j++) if (Math.hypot(this.x[3 + 2 * j] - x, this.x[4 + 2 * j] - y) < 0.35) return;
      fresh.push({ stone: this.add(z), i });
    });
    return { known, fresh };
  }
  get cov() { return [this.P[0][0], this.P[0][1], this.P[1][1]]; }
}
const noiseR = z => Math.hypot(MODEL.abstand[0], MODEL.abstand[1] * z.r), noiseA = z => Math.hypot(MODEL.seite[0] / z.r, MODEL.seite[1]);

// ---- Karte ----
function addScan(map, points, pose) {
  const { index, high, ground } = relief(points), c = Math.cos(pose[2]), s = Math.sin(pose[2]), votes = new Map();
  for (const p of points) {
    const g = index(p), d = Math.hypot(p[0], p[1]);
    if (g < 0 || d > LIDAR.reach) continue;
    const j = Math.floor((pose[0] + c * p[0] - s * p[1] - map.x) / CELL), i = Math.floor((pose[1] + s * p[0] + c * p[1] - map.y) / CELL);
    if (i < 0 || j < 0 || i >= map.n || j >= map.n) continue;
    const k = i * map.n + j;
    votes.set(k, Math.max(votes.get(k) || 0, high[g] - ground[g]));
  }
  for (const [k, h] of votes) map.odds[k] = Math.max(-4, Math.min(4, map.odds[k] + (h > STEP_LIMIT ? 2.2 : -0.9)));
}

// ---- Fahrt ----
export function drive(t, seed, { record = false, truthful = false, detect = !truthful } = {}) {
  const rng = generator(seed), beams = generator(seed * 7919 + 1), path = t.weg, n = path.length;
  const rover = createRover({ step: t.raster, height: t.height, soft: t.soft, grip: t.reibung }), s = rover.state;
  rover.put(...path[0], Math.atan2(path[8][1] - path[0][1], path[8][0] - path[0][0]));
  rover.run(2, 0, 0);
  const yaw = m => Math.atan2(m[1], m[0]);
  const bias = [0, 0, 0].map(() => rng.normal(GYRO.bias * DEG)), scale = 1 + rng.normal(GYRO.scale);
  const f = new Filter(s.p[0], s.p[1], yaw(s.m));
  const level = () => { const e = TILT * DEG, up = [s.m[2] + rng.normal(e), s.m[5] + rng.normal(e), s.m[8]], k = Math.hypot(...up); return upright(up.map(v => v / k), 0); };
  const map = { x: -t.half, y: -t.half, n: Math.ceil(2 * t.half / CELL), odds: new Float32Array(Math.ceil(2 * t.half / CELL) ** 2) };
  let axes = level(), wheels = [...f.x], clock = 0, points;          // axes: Lage aus den Sensoren, ohne Kurs
  const scans = [], legs = [];
  const truth = () => [s.p[0], s.p[1], yaw(s.m)];

  function measure() {
    axes = level();
    points = scanPoints(t, rover, axes, beams);
    if (!detect) return;
    const found = findStones(points);
    const before = { x: f.x.slice(0, 3), P: f.cov, all: f.P.slice(0, 3).map(r => [...r.slice(0, 3)]) };
    const seen = truthful ? { known: [], fresh: [] } : f.observe(found);
    if (record) addScan(map, points, f.x);
    scans.push({ truth: truth(), before, after: { x: f.x.slice(0, 3), P: f.cov }, found, ...seen,
      stones: Array.from({ length: f.stones }, (_, j) => f.x.slice(3 + 2 * j, 5 + 2 * j)), wheels: [...wheels],
      map: record ? Uint8Array.from(map.odds, o => Math.round(255 / (1 + Math.exp(-o)))) : null, cloud: record ? cloud(points, truth()) : null });
  }

  // part of the points for the picture, where the scan really hit
  const cloud = (points, [x, y, a]) => points.filter((_, i) => i % 12 === 0).map(p => [x + p[0] * Math.cos(a) - p[1] * Math.sin(a), y + p[0] * Math.sin(a) + p[1] * Math.cos(a), p[2] + s.p[2]]);
  const DT = 1 / 60;
  measure();
  for (let k = 1; k <= STOPS; k++) {
    const piece = path.slice(Math.round((k - 1) * (n - 1) / STOPS), Math.round(k * (n - 1) / STOPS) + 1), rows = [], out = [];
    let halt = 0, way = 0, at = 0, stuck = false;
    const trail = [], slide = [0, 0, 0];
    const local = (() => { const [x, y, a] = truthful ? truth() : f.x, c = Math.cos(a), e = Math.sin(a); return {
      in: p => [(p[0] - x) * c + (p[1] - y) * e, (p[1] - y) * c - (p[0] - x) * e], out: p => [x + p[0] * c - p[1] * e, y + p[0] * e + p[1] * c] }; })();
    const track = plan(points, piece.map(local.in)).map(local.out), end = track.length - 1;
    const begin = truth(), start = [...f.x.slice(0, 3)];
    let v = 0, w = 0;
    while (halt < 0.7 && !stuck) {
      let fast = 0, swerve = 0;                  // wanted speed and turning rate
      if (at < end) {
        const pose = truthful ? truth() : f.x;
        while (at < end && Math.hypot(track[at][0] - pose[0], track[at][1] - pose[1]) > Math.hypot(track[at + 1][0] - pose[0], track[at + 1][1] - pose[1]) - 0.004) at++;
        const next = Math.min(end, at + Math.round(AHEAD / 0.022)), dx = track[next][0] - pose[0], dy = track[next][1] - pose[1], a = wrap(Math.atan2(dy, dx) - pose[2]);
        // six wheels without steering scrub in tight bends: the more it has to turn, the slower it drives
        fast = Math.min(SPEED * Math.max(0, 1 - Math.abs(a) / BEND), 0.12 + 0.8 * Math.hypot(track[end][0] - pose[0], track[end][1] - pose[1]));
        swerve = Math.max(-TURN, Math.min(TURN, 1.8 * a));
      } else if (v < 0.01 && Math.abs(w) < 0.01) halt += DT;
      v += Math.max(-SOFT[0] * DT, Math.min(SOFT[0] * DT, fast - v));
      w += Math.max(-SOFT[1] * DT, Math.min(SOFT[1] * DT, swerve - w));
      const m = s.m.slice(), angles = s.wheels.map(q => q.angle);
      rover.run(DT, v, w);
      clock += DT;
      // sensors
      const roll = s.wheels.reduce((sum, q, i) => sum + q.angle - angles[i], 0) / 6 * car.radius * MODEL.radweg;
      const effort = s.wheels.reduce((sum, q, i) => sum + Math.abs(q.angle - angles[i]), 0) / 6 * car.radius;
      const spin = turned(m, s.m).map((r, i) => r * scale + bias[i] * DT + rng.normal(GYRO.noise * DEG * Math.sqrt(DT)));
      const old = yaw(axes), next = turn(axes, spin), da = wrap(yaw(next) - old), dir = [next[0], next[1]], c = Math.cos(old), e = Math.sin(old);
      // on a slope the rover also slides downhill, where its upper side leans
      const down = [axes[6] * c + axes[7] * e, axes[7] * c - axes[6] * e], slope = Math.hypot(...down);
      const step = [roll * (dir[0] * c + dir[1] * e) + MODEL.hang * effort * down[0], roll * (dir[1] * c - dir[0] * e) + MODEL.hang * effort * down[1]];
      const h = f.x[2] - start[2];
      slide[0] += effort * (down[0] * Math.cos(h) - down[1] * Math.sin(h)); slide[1] += effort * (down[0] * Math.sin(h) + down[1] * Math.cos(h)); slide[2] += effort * slope ** 2;
      f.move(step, da, effort, slope);
      const cw = Math.cos(wheels[2]), sw = Math.sin(wheels[2]);
      wheels = [wheels[0] + step[0] * cw - step[1] * sw, wheels[1] + step[0] * sw + step[1] * cw, wrap(wheels[2] + da)];
      axes = next;
      way += effort;
      // like the slip check of the Mars rovers: wheels turn for 1.5 s, but the ground hardly moves
      trail.push([s.p[0], s.p[1], yaw(s.m), effort]);
      if (trail.length > 90) trail.shift();
      const rolled = trail.reduce((sum, r) => sum + r[3], 0), moved = Math.hypot(trail[0][0] - s.p[0], trail[0][1] - s.p[1]), swing = Math.abs(wrap(trail[0][2] - yaw(s.m)));
      stuck = rows.length > 2400 || rolled > 0.2 && moved < 0.4 * rolled && swing < 0.15;
      if (record) rows.push({ p: [...s.p], m: s.m.slice(), q: s.wheels.map(q => q.q), angle: s.wheels.map(q => q.angle), touching: s.wheels.map(q => q.touching), x: f.x.slice(0, 3), P: f.cov, wheels: [...wheels] });
      else rows.push(0);
      if (rows.length % 6 === 0) out.push(inside(s.p, f.x, f.cov) ? 0 : 1);
    }
    legs.push({ track, rows, out, way, slide, begin, start, stop: f.x.slice(0, 3), end: truth(), seconds: rows.length * DT, stuck });
    measure();
    if (stuck) break;
  }
  return { scans, legs, filter: f, seconds: clock, map: { x: map.x, y: map.y, n: map.n } };
}


// ---- Ausgabe und Prüfung ----
const terrains = () => readdirSync(HERE + 'pruefung').map(Number).sort((a, b) => a - b);
const quantile = (v, q) => [...v].sort((a, b) => a - b)[Math.floor(q * (v.length - 1))];
const mean = v => v.reduce((a, b) => a + b, 0) / v.length;
const rms = v => Math.sqrt(mean(v.map(x => x * x)));
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

// one process per core, each prints a line of JSON per drive
async function spread(mode, jobs) {
  const run = part => new Promise((done, fail) => execFile(process.execPath, [HERE + 'fahrt.mjs', mode, ...part], { maxBuffer: 1 << 28 },
    (error, out) => error ? fail(error) : done(out.trim().split('\n').filter(Boolean).map(l => JSON.parse(l)))));
  const cores = Math.max(1, availableParallelism() - 2), parts = Array.from({ length: cores }, (_, k) => jobs.filter((_, i) => i % cores === k)).filter(p => p.length);
  return (await Promise.all(parts.map(run))).flat();
}

// Fehler der Räder und der Steinerkennung an Fahrten, deren Steuerung die wahre Lage kennt
function probe(name) {
  const t = openTerrain(HERE + 'pruefung/' + name), r = drive(t, 1000 + +name, { truthful: true, detect: true }), legs = [], stones = [];
  for (const l of r.legs) {
    if (l.stuck) break;
    const own = (from, to) => { const c = Math.cos(from[2]), s = Math.sin(from[2]), x = to[0] - from[0], y = to[1] - from[1]; return [x * c + y * s, y * c - x * s, wrap(to[2] - from[2])]; };
    const a = own(l.begin, l.end), b = own(l.start, l.stop);
    legs.push({ way: l.way, true: a, guess: b, slide: l.slide });
  }
  for (const s of r.scans.slice(0, legs.length + 1)) for (const z of s.found) {
    const x = s.truth[0] + z.r * Math.cos(s.truth[2] + z.a), y = s.truth[1] + z.r * Math.sin(s.truth[2] + z.a);
    const near = t.steine.map(q => ({ q, d: Math.hypot(q.x - x, q.y - y) })).sort((a, b) => a.d - b.d)[0];
    const r = Math.hypot(near.q.x - s.truth[0], near.q.y - s.truth[1]), a = wrap(Math.atan2(near.q.y - s.truth[1], near.q.x - s.truth[0]) - s.truth[2]);
    stones.push([z.r, z.r - r, wrap(z.a - a) * r, near.d]);
  }
  return { legs, stones, through: legs.length === STOPS };
}

async function calibrate() {
  const all = await spread('--probe', terrains()), legs = all.flatMap(r => r.legs), stones = all.flatMap(r => r.stones), real = stones.filter(s => s[3] < 0.25);
  // share of the rolled way that arrives and sliding downhill, by least squares over both directions
  let A = 0, B = 0, C = 0, D = 0, E = 0;
  for (const { true: a, guess: b, slide: s } of legs) for (const i of [0, 1]) { const e = a[i] - b[i]; A += b[i] ** 2; B += b[i] * s[i]; C += s[i] ** 2; D += b[i] * e; E += s[i] * e; }
  const more = (D * C - E * B) / (A * C - B * B), hang = (E * A - D * B) / (A * C - B * B), turn = rms(legs.map(l => wrap(l.guess[2] - l.true[2]) / Math.sqrt(l.way)));
  // what is left: a part per metre and one that grows with the slope
  const left = legs.map(({ way, true: a, guess: b, slide: s }) => {
    const [x, y] = [0, 1].map(i => a[i] - b[i] * (1 + more) - s[i] * hang), d = Math.hypot(a[0], a[1]);
    return { way, slope: s[2] / way, along: (x * a[0] + y * a[1]) / d, across: (y * a[0] - x * a[1]) / d, swing: turn ** 2 * way ** 3 / 3 };
  });
  const steep = mean(left.map(l => l.slope)), rest = left.map(l => [l.along ** 2 / l.way, (l.across ** 2 - l.swing) / l.way]), [al, ac] = [0, 1].map(i => mean(rest.map(r => r[i])));
  const slip = Math.max(0, left.reduce((s, l, i) => s + (l.slope - steep) * (rest[i][0] - al + rest[i][1] - ac), 0) / 2 / left.reduce((s, l) => s + (l.slope - steep) ** 2, 0));
  const base = [al, ac].map(v => Math.max(4e-4, v - slip * steep));
  // slip has rare large values: widen everything until 95 % of the legs end inside their ellipse
  const wide = Math.max(1, quantile(left.map(l => l.along ** 2 / (base[0] + slip * l.slope) / l.way + l.across ** 2 / ((base[1] + slip * l.slope) * l.way + l.swing)), 0.95) / CHI2);
  // error of a stone: a fixed part and one that grows with the distance
  const fit = k => { const [near, far] = [real.filter(s => s[0] < 2), real.filter(s => s[0] >= 2.5)], a = rms(near.map(s => s[k])), b = rms(far.map(s => s[k])), x = rms(near.map(s => s[0])), y = rms(far.map(s => s[0]));
    const g = Math.sqrt(Math.max(0, (b * b - a * a) / (y * y - x * x))); return [Math.sqrt(Math.max(1e-6, a * a - g * g * x * x)), g]; };
  const r = fit(1), s = fit(2), round = v => +v.toPrecision(3);
  const model = { radweg: round(MODEL.radweg * (1 + more)), hang: round(MODEL.hang + hang), laengs: round(Math.sqrt(base[0] * wide)), quer: round(Math.sqrt(base[1] * wide)), rutschen: round(Math.sqrt(slip * wide)), drehung: round(turn), abstand: r.map(round), seite: s.map(round) };
  console.log(`${all.length} Gelände, ${all.filter(r => r.through).length} ganz durchfahren, ${legs.length} Etappen`);
  console.log(`${stones.length} Steine erkannt, ${(100 * (1 - real.length / stones.length)).toFixed(1)} % davon ohne wahren Stein im Umkreis von 25 cm`);
  console.log(model);
  writeFileSync(HERE + 'modell.json', JSON.stringify(model, null, 1) + '\n');
}

const inside = (truth, x, [a, b, c]) => { const dx = truth[0] - x[0], dy = truth[1] - x[1]; return (c * dx * dx - 2 * b * dx * dy + a * dy * dy) / (a * c - b * b) < CHI2; };
function trial(job) {
  const [name, seed] = job.split(':'), r = drive(openTerrain(HERE + (name === '0' ? 'gelaende' : 'pruefung/' + name)), +seed), reached = r.legs.filter(l => !l.stuck).length;
  return { job, through: reached === STOPS, wheels: apart(r.scans.at(-1).truth, r.scans.at(-1).wheels),
    outside: mean(r.legs.flatMap(l => l.out)),
    rows: r.scans.slice(1, reached + 1).map(s => [inside(s.truth, s.before.x, s.before.P), inside(s.truth, s.after.x, s.after.P), apart(s.truth, s.before.x), apart(s.truth, s.after.x), s.known.length]) };
}

async function check(rounds = 4) {
  const all = await spread('--trial', terrains().flatMap(n => Array.from({ length: rounds }, (_, i) => `${n}:${i + 1}`)));
  const share = (rows, i) => (100 * mean(rows.map(r => +r[i]))).toFixed(1), cm = v => (100 * v).toFixed(1);
  const line = (name, rows) => console.log(`${name}: ${rows.length} Messungen, in der 95-%-Ellipse vorher ${share(rows, 0)} %, nachher ${share(rows, 1)} %, mittlere Abweichung ${cm(mean(rows.map(r => r[2])))} cm, ${cm(mean(rows.map(r => r[3])))} cm`);
  for (let k = 0; k < STOPS; k++) line('Halt ' + (k + 1), all.filter(r => r.rows[k]).map(r => r.rows[k]));
  line('alle', all.flatMap(r => r.rows));
  const good = all.filter(r => r.through).map(r => r.wheels);
  console.log(`${all.length} Fahrten auf ${terrains().length} Geländen, ${good.length} ohne Festfahren`);
  console.log(`am Ende der Runde nur mit Rädern und Drehraten: Mittel ${cm(mean(good))} cm, Median ${cm(quantile(good, 0.5))} cm`);
}

// Fahrten auf dem gezeigten Gelände, die ohne Festfahren herumkommen
async function search(count = 60) {
  const all = await spread('--trial', Array.from({ length: count }, (_, i) => '0:' + (i + 1)));
  const at = Array(STOPS + 1).fill(0);
  for (const r of all) at[r.rows.length]++;
  console.log('erreichte Halte', at.join(' '));
  for (const r of all.filter(r => r.through)) console.log(r.job.slice(2), `Räder ${(100 * r.wheels).toFixed(0)} cm, außerhalb ${(100 * r.outside).toFixed(0)} %`, r.rows.map(s => `${(100 * s[2]).toFixed(0)}>${(100 * s[3]).toFixed(0)}(${s[4]})`).join(' '));
}

function quaternion(m) {
  const [a, d, g, b, e, h, c, f, i] = m, w = Math.sqrt(Math.max(0, 1 + a + e + i)) / 2;       // m holds the axes as rows
  const q = [Math.sqrt(Math.max(0, 1 + a - e - i)) / 2 * Math.sign(h - f || 1), Math.sqrt(Math.max(0, 1 - a + e - i)) / 2 * Math.sign(c - g || 1), Math.sqrt(Math.max(0, 1 - a - e + i)) / 2 * Math.sign(d - b || 1), w];
  return q;
}
const pack = (Type, values) => Buffer.from(Type.from(values).buffer).toString('base64');

function save(seed) {
  const t = openTerrain(HERE + 'gelaende'), r = drive(t, seed, { record: true }), num = (v, n = 4) => v.map(x => +x.toFixed(n));
  writeFileSync(HERE + 'daten.json', JSON.stringify({
    lauf: seed, chi2: CHI2, zelle: CELL, reichweite: LIDAR.reach, karte: r.map, takt: 30,
    // je Zeile: Ort, Lage, Federwege, Radwinkel, Schätzung, Kovarianz, nur Räder
    fahrten: r.legs.map(l => ({ zeilen: Math.ceil(l.rows.length / 2), werte: pack(Float32Array, l.rows.filter((_, i) => i % 2 === 0).flatMap(z => [...z.p, ...quaternion(z.m), ...z.q, ...z.angle, ...z.x, ...z.P, z.wheels[0], z.wheels[1]])) })),
    messungen: r.scans.map(s => ({
      wahr: num(s.truth), vorher: num(s.before.x), kovVorher: num(s.before.P, 7), nachher: num(s.after.x), kovNachher: num(s.after.P, 7), landmarken: s.stones.map(p => num(p, 3)),
      bekannt: s.known.map(k => [k.stone, ...num([s.found[k.i].r, s.found[k.i].a, s.found[k.i].tall], 3)]), neu: s.fresh.map(k => [k.stone, ...num([s.found[k.i].r, s.found[k.i].a, s.found[k.i].tall], 3)]),
      punkte: pack(Int16Array, s.cloud.flat().map(v => Math.round(v * 1000))), karte: Buffer.from(s.map).toString('base64') })),
  }));
  r.scans.forEach((s, k) => console.log(k, `erkannt ${s.found.length}, bekannt ${s.known.length}, neu ${s.fresh.length}, Abweichung ${(100 * apart(s.truth, s.before.x)).toFixed(1)} -> ${(100 * apart(s.truth, s.after.x)).toFixed(1)} cm, ± ${(100 * Math.sqrt(CHI2 * s.before.P[0])).toFixed(0)} -> ${(100 * Math.sqrt(CHI2 * s.after.P[0])).toFixed(0)} cm`));
  console.log(`Weg ${r.legs.reduce((a, l) => a + l.way, 0).toFixed(1)} m in ${r.seconds.toFixed(0)} s, nur Räder und Drehraten ${(100 * apart(r.scans.at(-1).truth, r.scans.at(-1).wheels)).toFixed(0)} cm daneben${r.legs.some(l => l.stuck) ? ', HÄNGT' : ''}`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [mode, ...rest] = process.argv.slice(2);
  if (mode === '--probe') for (const n of rest) console.log(JSON.stringify(probe(n)));
  else if (mode === '--trial') for (const j of rest) console.log(JSON.stringify(trial(j)));
  else if (mode === '--kalibrieren') await calibrate();
  else if (mode === '--suchen') await search(+rest[0] || undefined);
  else if (mode === '--pruefen') await check(+rest[0] || undefined);
  else save(+mode || 1);
}

export { ROVER, openTerrain, findStones, wrap, CHI2, MODEL, CELL, HERE };
