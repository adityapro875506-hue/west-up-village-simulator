import assert from 'node:assert/strict';
import test from 'node:test';
import { detectQuality, PHYSICS, PLAYER, QUALITY_PRESETS } from '../src/core/Config.js';
import { GameLoop } from '../src/core/GameLoop.js';
import { createRandom, damp, lerpAngle } from '../src/core/mathUtils.js';
import { InputManager, joystickVector } from '../src/input/InputManager.js';
import { cameraRelative, PlayerMotion } from '../src/player/playerMotion.js';
import { DEFAULT_SETTINGS, loadSettings, saveSettings } from '../src/save/SettingsStore.js';

const close = (actual, expected, tolerance = 1e-6) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} is not close to ${expected}`);

function loopHarness() {
  const counts = { updates: 0, renders: 0, alpha: 0 };
  const loop = new GameLoop({
    fixedStep: PHYSICS.fixedStep,
    maxSubSteps: PHYSICS.maxSubSteps,
    update: () => (counts.updates += 1),
    render: (_delta, alpha) => {
      counts.renders += 1;
      counts.alpha = alpha;
    },
    requestFrame: () => 1,
    cancelFrame: () => {},
  });
  return { loop, counts };
}

test('one second of frames gives 60 fixed steps at 30, 60 and 144 fps', () => {
  for (const fps of [30, 60, 144]) {
    const { loop, counts } = loopHarness();
    for (let frame = 0; frame <= fps; frame += 1) loop.tick((frame * 1000) / fps);
    assert.ok(Math.abs(counts.updates - 60) <= 1, `${fps} fps gave ${counts.updates} steps`);
    assert.ok(counts.alpha >= 0 && counts.alpha <= 1);
  }
});

test('a long stall is capped instead of replayed', () => {
  const { loop, counts } = loopHarness();
  loop.tick(0);
  loop.tick(10_000);
  assert.equal(counts.updates, PHYSICS.maxSubSteps);
  assert.ok(loop.accumulator < PHYSICS.fixedStep);
});

test('damping reaches the same value whatever the frame rate', () => {
  const run = (fps) => {
    let value = 0;
    for (let i = 0; i < fps; i += 1) value = damp(value, 10, 5, 1 / fps);
    return value;
  };
  close(run(30), run(144));
});

test('angles interpolate along the short way round', () => {
  close(Math.abs(lerpAngle(3.1, -3.1, 0.5)), Math.PI, 1e-3);
});

test('seeded random is repeatable and in range', () => {
  const a = createRandom(5);
  const b = createRandom(5);
  for (let i = 0; i < 100; i += 1) {
    const value = a(2, 3);
    assert.equal(value, b(2, 3));
    assert.ok(value >= 2 && value < 3);
  }
});

test('joystick has a radial deadzone, full range and screen-up is forward', () => {
  assert.deepEqual(joystickVector(0, 0, 56), { x: 0, y: 0 });
  assert.deepEqual(joystickVector(4, -4, 56), { x: 0, y: 0 });
  close(joystickVector(0, -200, 56).y, 1);
  const diagonal = joystickVector(100, -100, 56);
  close(Math.hypot(diagonal.x, diagonal.y), 1);
});

test('combined inputs never exceed length 1; disabling clears them', () => {
  const input = new InputManager();
  input.setMove('keyboard', 1, 1);
  input.setMove('touch', 0, 1);
  const move = input.getMove();
  close(Math.hypot(move.x, move.y), 1);
  input.pressJump();
  assert.equal(input.consumeJump(), true);
  assert.equal(input.consumeJump(), false);
  input.setRun('touch', true);
  input.setEnabled(false);
  input.setMove('keyboard', 1, 0);
  input.pressJump();
  assert.deepEqual(input.getMove(), { x: 0, y: 0 });
  assert.equal(input.running, false);
  assert.equal(input.consumeJump(), false);
});

test('movement follows the camera direction', () => {
  const north = cameraRelative(0, 1, 0);
  close(north.x, 0);
  close(north.z, -1);
  const turned = cameraRelative(0, 1, Math.PI / 2); // camera east of the player, looking west
  close(turned.x, -1);
  close(turned.z, 0);
  close(cameraRelative(1, 0, 0).x, 1);
});

const idle = { moveX: 0, moveY: 0, running: false, jumpPressed: false, cameraYaw: 0, grounded: true };
const step = (motion, change, seconds) => {
  for (let i = 0; i < Math.round(seconds * 60); i += 1) motion.step(1 / 60, { ...idle, ...change });
};

test('player accelerates to walk and run speed, then stops', () => {
  const motion = new PlayerMotion(PLAYER, PHYSICS.gravity);
  motion.step(1 / 60, { ...idle, moveY: 1 });
  assert.ok(-motion.velocity.z < PLAYER.walkSpeed / 2, 'does not jump to full speed');
  step(motion, { moveY: 1 }, 1);
  close(-motion.velocity.z, PLAYER.walkSpeed, 1e-3);
  step(motion, { moveY: 1, running: true }, 1);
  close(-motion.velocity.z, PLAYER.runSpeed, 1e-3);
  step(motion, {}, 1);
  close(Math.hypot(motion.velocity.x, motion.velocity.z), 0, 1e-3);
});

test('jump works on the ground and in coyote time, but not twice in the air', () => {
  const motion = new PlayerMotion(PLAYER, PHYSICS.gravity);
  assert.equal(motion.step(1 / 60, { ...idle, jumpPressed: true }), true);
  assert.equal(motion.step(1 / 60, { ...idle, grounded: false, jumpPressed: true }), false);

  const ledge = new PlayerMotion(PLAYER, PHYSICS.gravity);
  ledge.step(1 / 60, idle);
  ledge.step(1 / 60, { ...idle, grounded: false });
  assert.equal(ledge.step(1 / 60, { ...idle, grounded: false, jumpPressed: true }), true);
});

test('settings survive a round trip and bad data falls back to defaults', () => {
  const data = new Map();
  const storage = { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
  saveSettings(storage, { quality: 'low', sensitivity: 1.5, showStats: true });
  assert.deepEqual(loadSettings(storage), { version: 1, quality: 'low', sensitivity: 1.5, showStats: true, timeMode: 'cycle' });

  const broken = { getItem: () => '{not json', setItem: () => { throw new Error('full'); } };
  assert.deepEqual(loadSettings(broken), { ...DEFAULT_SETTINGS });
  assert.equal(saveSettings(broken, DEFAULT_SETTINGS), false);
  assert.deepEqual(loadSettings(null), { ...DEFAULT_SETTINGS });
});

test('quality detection gives phones a lighter preset', () => {
  assert.equal(detectQuality({ coarsePointer: false }), 'high');
  assert.equal(detectQuality({ coarsePointer: true, deviceMemory: 2, hardwareConcurrency: 8 }), 'low');
  assert.equal(detectQuality({ coarsePointer: true, deviceMemory: 8, hardwareConcurrency: 8 }), 'medium');
  for (const name of ['low', 'medium', 'high', 'ultra']) assert.ok(QUALITY_PRESETS[name]);
});

test('daylight: sun up by day, moon and lamps by night, no jumps between minutes', async () => {
  const { daylightAt, sunDirection } = await import('../src/rendering/daylight.js');
  assert.ok(sunDirection(12)[1] > 0.6);
  assert.ok(sunDirection(0)[1] < 0);
  assert.equal(daylightAt(12).night, 0);
  assert.equal(daylightAt(12).byMoon, false);
  assert.equal(daylightAt(22).night, 1);
  assert.equal(daylightAt(22).byMoon, true);
  assert.deepEqual(daylightAt(24.5), daylightAt(0.5));
  for (let h = 0; h < 24; h += 1 / 60) {
    assert.ok(Math.abs(daylightAt(h + 1 / 60).sunIntensity - daylightAt(h).sunIntensity) < 0.1, `hour ${h}`);
  }
});
