// Fixed-viewpoint screenshots of a built game, for before/after review.
// Usage: node tests/browser/shots.mjs <url> <label>
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright-core';

const [url = 'http://127.0.0.1:4173/', label = 'after'] = process.argv.slice(2);
mkdirSync('shots', { recursive: true });

// name, camera position, look-at, hour (ignored by builds without a clock)
const VIEWS = [
  ['hero', [-2.6, 3.8, 16], [5, 1.3, -3], 11],
  ['square', [1.2, 2.2, 6.5], [7.6, 0.8, -1.5], 11],
  ['street', [0.6, 3.2, 33], [0, 1.2, 12], 10],
  ['village', [-34, 22, 42], [2, 0, -6], 10],
  ['lane', [-15, 2.4, -17], [4, 1.6, -21], 16.3],
  ['fields', [16, 3, 26.5], [27, 0.4, 42], 16.3],
  ['pond', [30, 3.6, -36], [41, -0.6, -39], 10],
  ['temple', [11, 3, -1], [22, 2.8, -2], 10],
  ['character', [1.3, 1.45, 23.6], [0, 1.0, 26], 10],
  ['golden-hour', [0.6, 3.2, 33], [-4, 2.2, 12], 17.6],
  ['night', [0.6, 3.2, 33], [0, 1.6, 12], 20.5],
];

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
await page.goto(url);
await page.waitForSelector('.start-card', { timeout: 180000 });
await page.waitForTimeout(1500);

const engine = await page.evaluate(() => {
  const game = window.westUp;
  game.loop.stop();
  game.changeSettings({ quality: 'high' });
  return game.renderer.renderer.domElement.dataset.engine;
});

const facts = [`engine=${engine}`];
for (const view of VIEWS) {
  const [name] = view;
  const { image, stats } = await page.evaluate(([, position, target, hour]) => {
    const game = window.westUp;
    const { renderer } = game;
    const focus = game.player.position.clone().set(...target); // a Vector3, as builds expect
    renderer.camera.position.set(...position);
    renderer.camera.lookAt(...target);
    renderer.camera.updateMatrixWorld();
    if (game.prepareView) game.prepareView(focus, hour);
    else game.environment.update(focus, renderer.camera);
    renderer.render();
    return { image: renderer.renderer.domElement.toDataURL('image/jpeg', 0.84), stats: renderer.stats() };
  }, view);
  writeFileSync(`shots/${label}-${name}.jpg`, Buffer.from(image.split(',')[1], 'base64'));
  facts.push(`${name}: ${stats.calls} calls ${Math.round(stats.triangles / 1000)}k tris ${stats.textures} tex`);
}
await browser.close();

console.log(`::notice title=Screenshots ${label}::${facts.join(' | ')}`);
if (errors.length) {
  console.log(`::warning title=Console errors ${label}::${errors.slice(0, 5).join(' | ').replaceAll('\n', ' ').slice(0, 1500)}`);
}
