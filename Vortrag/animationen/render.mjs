// Renders an animation folder to an MP4: node render.mjs erde-mars [seconds ...]
// With seconds given, only still images of those moments are written.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { writeFileSync } from 'node:fs';

const [name, ...stills] = process.argv.slice(2);
const dir = resolve(import.meta.dirname, name);
const fps = 60;

const browser = await chromium.launch({ channel: 'chrome', args: ['--allow-file-access-from-files', '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
page.on('pageerror', e => { console.error(e); process.exit(1); });
page.on('console', m => m.type() === 'error' && console.error(m.text()));
await page.goto(`file://${dir}/szene.html`);
await page.waitForFunction(() => window.draw, null, { timeout: 300000 });
await page.evaluate(() => window.ready);

const frame = async t => Buffer.from((await page.evaluate(t => {
  window.draw(t);
  return document.querySelector('canvas').toDataURL('image/png');
}, t)).split(',')[1], 'base64');

if (stills.length) {
  for (const t of stills) writeFileSync(`${dir}/still-${t}.png`, await frame(Number(t)));
} else {
  const duration = await page.evaluate(() => window.DURATION);
  const ffmpeg = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-',
    '-vf', 'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p',
    '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', process.env.CRF ?? '15', '-x264-params', 'aq-mode=3',
    '-movflags', '+faststart', `${dir}/${name}.mp4`],
    { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let i = 0; i < Math.round(duration * fps); i++) {
    if (!ffmpeg.stdin.write(await frame(i / fps))) await once(ffmpeg.stdin, 'drain');
  }
  ffmpeg.stdin.end();
  const [code] = await once(ffmpeg, 'close');
  if (code) process.exit(code);
}
await browser.close();
