// Closest and farthest Earth-Mars distance, computed with the functions of the animation: node extreme.mjs
import { readFileSync } from 'node:fs';

const html = readFileSync(`${import.meta.dirname}/erde-mars/szene.html`, 'utf8');
const source = html.slice(html.indexOf('const AU ='), html.indexOf('// closest and farthest day'));
const { distance, DAY } = new Function(source + 'return { distance, DAY };')();

for (const [from, to] of [[2027, 2050], [1850, 2050]]) {
  const days = [];
  for (let t = Date.UTC(from, 0, 1); t <= Date.UTC(to, 0, 1); t += DAY) days.push([t, distance(t)]);
  for (const [name, sign] of [['closest', 1], ['farthest', -1]]) {
    const [t, d] = days.reduce((a, b) => sign * b[1] < sign * a[1] ? b : a);
    console.log(from, to, name, new Date(t).toISOString().slice(0, 10),
      (d / 1e6).toFixed(1), 'Mio. km', (d / 299792.458 / 60).toFixed(2), 'min');
  }
}
