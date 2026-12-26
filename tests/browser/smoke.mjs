// End-to-end check of the built game in headless Chrome, with the real Three.js and
// Rapier. CI runs it against `vite preview`. It says nothing about frame rate: CI
// machines have no GPU.
import { appendFileSync, mkdirSync } from 'node:fs';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://127.0.0.1:4173/';
const SHOTS = 'smoke-shots';
mkdirSync(SHOTS, { recursive: true });

const results = [];
const facts = [];
const errors = [];
const check = (name, passed, detail = '') => results.push({ name, passed: Boolean(passed), detail });
const annotate = (text) => text.replaceAll('%', '%25').replaceAll('\r', '%0D').replaceAll('\n', '%0A');

async function open(browser, options) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  page.on('pageerror', (error) => errors.push(String(error.stack ?? error).slice(0, 500)));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 300));
  });
  await page.goto(url);
  await page.waitForSelector('.start-card', { timeout: 120000 });
  return { context, page };
}

const until = async (page, predicate, argument, timeout = 30000) => {
  try {
    await page.waitForFunction(predicate, argument, { timeout, polling: 100 });
    return true;
  } catch {
    return false;
  }
};

const state = (page) =>
  page.evaluate(() => {
    const { player, paused } = window.westUp;
    const c = player.controller;
    return {
      x: c.position.x,
      y: c.position.y,
      z: c.position.z,
      speed: c.speed,
      grounded: c.grounded,
      paused,
    };
  });

const frames = (page, count = 3) =>
  page.evaluate(
    (n) =>
      new Promise((resolve) => {
        const next = (left) => (left ? requestAnimationFrame(() => next(left - 1)) : resolve());
        next(n);
      }),
    count,
  );

/** Puts the player on flat ground at (x, z), facing north, and waits until landed. */
async function teleport(page, x, z) {
  await page.evaluate(
    ([toX, toZ]) => {
      const { player, playerCamera } = window.westUp;
      const c = player.controller;
      c.respawn();
      const target = { x: toX, y: c.spawn.y, z: toZ };
      c.body.setTranslation(target, true);
      c.body.setNextKinematicTranslation(target);
      c.position.set(toX, c.position.y, toZ);
      c.previousPosition.copy(c.position);
      playerCamera.reset();
    },
    [x, z],
  );
  await frames(page, 4);
  await until(page, () => window.westUp.player.controller.grounded);
}

async function phone(browser) {
  const { context, page } = await open(browser, {
    viewport: { width: 800, height: 360 },
    hasTouch: true,
    isMobile: true,
  });
  check('boots and builds the village', true);
  await page.screenshot({ path: `${SHOTS}/1-start.png` });

  await page.tap('[data-action="start"]');
  await until(page, () => !window.westUp.paused && window.westUp.player.controller.grounded);
  const spawn = await state(page);
  check('player stands on the ground', spawn.grounded && Math.abs(spawn.y) < 0.15, `feet y ${spawn.y.toFixed(3)}`);

  const drawn = await page.evaluate(() => {
    const { renderer } = window.westUp;
    renderer.render();
    const gl = renderer.renderer.getContext();
    const width = gl.drawingBufferWidth;
    const height = gl.drawingBufferHeight;
    const data = new Uint8Array(width * height * 4);
    gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, data);
    const colours = new Set();
    for (let i = 0; i < data.length; i += 4 * 97) {
      colours.add(((data[i] >> 3) << 10) | ((data[i + 1] >> 3) << 5) | (data[i + 2] >> 3));
    }
    return colours.size;
  });
  check('the scene is drawn', drawn > 40, `${drawn} distinct colours`);

  // Touch: left thumb walks.
  const cdp = await context.newCDPSession(page);
  const touch = (type, points) =>
    cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([x, y]) => ({ x, y, id: 1 })),
    });
  await touch('touchStart', [[120, 250]]);
  await touch('touchMove', [[120, 170]]);
  const walked = await until(page, (z) => window.westUp.player.controller.position.z < z - 1.5, spawn.z);
  await touch('touchEnd', []);
  check('touch joystick walks', walked, `moved ${(spawn.z - (await state(page)).z).toFixed(2)} m`);

  await teleport(page, 0, 26);
  await page.evaluate(() => {
    window.peak = 0;
    const sample = () => {
      window.peak = Math.max(window.peak, window.westUp.player.controller.position.y);
      requestAnimationFrame(sample);
    };
    sample();
  });
  await page.tap('.touch-button.jump');
  const rose = await until(page, () => window.peak > 0.4);
  const landed = await until(page, () => {
    const c = window.westUp.player.controller;
    return c.grounded && c.position.y < 0.15;
  });
  check('jump rises and lands', rose && landed, `peak ${(await page.evaluate(() => window.peak)).toFixed(2)} m`);

  // A house wall at z = -23.5 (plinth at -23.4) must stop the player.
  await teleport(page, -8.7, -21.3);
  await page.keyboard.down('w');
  await until(page, () => window.westUp.player.controller.position.z < -22.4, undefined, 20000);
  await page.waitForTimeout(2500);
  await page.keyboard.up('w');
  const atWall = await state(page);
  check('walls block the player', atWall.z > -23.45 && atWall.z < -22.4, `stopped at z ${atWall.z.toFixed(2)}`);

  // Swing the camera behind the wall: it has to pull in rather than pass through.
  await page.evaluate(() => {
    window.westUp.playerCamera.yaw = Math.PI;
  });
  const pulled = await until(page, () => window.westUp.playerCamera.distance < 1.5);
  const lensZ = await page.evaluate(() => window.westUp.renderer.camera.position.z);
  check('camera does not pass through walls', pulled && lensZ > -23.55, `camera z ${lensZ.toFixed(2)}`);

  const before = await page.evaluate(() => {
    const item = window.westUp.physics.loose[0];
    return { x: item.position.x, z: item.position.z };
  });
  await teleport(page, before.x, before.z + 1.5);
  await page.keyboard.down('w');
  const pushed = await until(
    page,
    (start) => {
      const { x, z } = window.westUp.physics.loose[0].position;
      return Math.hypot(x - start.x, z - start.z) > 0.2;
    },
    before,
    20000,
  );
  await page.keyboard.up('w');
  check('loose objects can be pushed', pushed);

  const lowest = await page.evaluate(() =>
    Math.min(...window.westUp.physics.loose.map((item) => item.position.y)),
  );
  check('loose objects stay above the ground', lowest > -0.3, `lowest y ${lowest.toFixed(2)}`);

  // The pond bed is part of the triangle-mesh terrain collider.
  await teleport(page, 40, -28);
  await page.keyboard.down('w');
  const waded = await until(page, () => window.westUp.player.controller.position.y < -0.4, undefined, 30000);
  await page.keyboard.up('w');
  const wet = await state(page);
  check('terrain collision follows the pond bed', waded && wet.y > -1.6, `feet y ${wet.y.toFixed(2)}`);

  await teleport(page, 0, 26);
  for (const quality of ['low', 'medium', 'high']) {
    await page.evaluate((q) => window.westUp.changeSettings({ quality: q }), quality);
    await frames(page, 4);
    const stats = await page.evaluate(() => {
      window.westUp.renderer.render();
      return window.westUp.renderer.stats();
    });
    facts.push(
      `${quality} at spawn: ${stats.calls} draw calls, ${stats.triangles} triangles, ` +
        `${stats.geometries} geometries, ${stats.textures} textures`,
    );
    await page.screenshot({ path: `${SHOTS}/2-${quality}.png` });
  }
  const physics = await page.evaluate(() => window.westUp.physics.stats());
  facts.push(`${physics.bodies} physics bodies, ${physics.colliders} colliders`);

  await page.tap('.hud-pause');
  check('pause menu pauses', await until(page, () => window.westUp.paused));
  await context.close();
}

async function desktop(browser) {
  const { context, page } = await open(browser, { viewport: { width: 1280, height: 720 } });
  await page.click('[data-action="start"]');
  await until(page, () => window.westUp.player.controller.grounded);
  const start = await state(page);
  await page.keyboard.down('w');
  const moved = await until(page, (z) => window.westUp.player.controller.position.z < z - 1, start.z);
  await page.keyboard.up('w');
  check('desktop keyboard walks', moved);
  check('desktop shows no touch buttons', !(await page.isVisible('.touch-button.jump')));
  await page.screenshot({ path: `${SHOTS}/3-desktop.png` });
  await context.close();
}

const browser = await chromium.launch({
  channel: 'chrome',
  args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
});
try {
  await phone(browser);
  await desktop(browser);
} catch (error) {
  check('test run completed', false, String(error.message ?? error).slice(0, 400));
} finally {
  await browser.close();
}
check('no console errors', errors.length === 0, errors.slice(0, 3).join(' | '));

const lines = results.map(
  ({ name, passed, detail }) => `${passed ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`,
);
const report = [...lines, ...facts].join('\n');
console.log(report);
console.log(`::notice title=Browser test::${annotate(report)}`);
if (process.env.GITHUB_STEP_SUMMARY) {
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `\`\`\`\n${report}\n\`\`\`\n`);
}
process.exitCode = results.every((result) => result.passed) ? 0 : 1;
