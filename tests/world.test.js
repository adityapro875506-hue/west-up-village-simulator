import assert from 'node:assert/strict';
import test from 'node:test';
import { POND, TERRAIN, terrainHeight } from '../src/world/terrainHeight.js';
import {
  buildingFootprints,
  createTrees,
  FIELDS,
  LOOSE_PROPS,
  POLES,
  rectsOverlap,
  ROADS,
  SPAWN,
  WORLD,
} from '../src/world/villageLayout.js';

const buildings = buildingFootprints();
const pond = {
  id: 'pond',
  minX: POND.x - POND.radius,
  maxX: POND.x + POND.radius,
  minZ: POND.z - POND.radius,
  maxZ: POND.z + POND.radius,
};
const around = (x, z, r) => ({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });

function assertNoOverlap(first, second) {
  const bad = [];
  for (const a of first) {
    for (const b of second) {
      if (rectsOverlap(a, b)) bad.push(`${a.id} overlaps ${b.id}`);
    }
  }
  assert.deepEqual(bad, []);
}

test('no building stands on a road', () => assertNoOverlap(buildings, ROADS));

test('no two buildings overlap', () => {
  const bad = [];
  buildings.forEach((a, i) => {
    buildings.slice(i + 1).forEach((b) => {
      if (rectsOverlap(a, b)) bad.push(`${a.id} overlaps ${b.id}`);
    });
  });
  assert.deepEqual(bad, []);
});

test('fields and pond are clear of roads, buildings and each other', () => {
  assertNoOverlap(FIELDS, [...ROADS, ...buildings, pond]);
  assertNoOverlap([pond], [...ROADS, ...buildings]);
  FIELDS.forEach((a, i) => assertNoOverlap([a], FIELDS.slice(i + 1)));
});

test('spawn point, poles and loose objects are in free space', () => {
  const spawn = { id: 'spawn', ...around(SPAWN.x, SPAWN.z, 1) };
  assertNoOverlap([spawn], buildings);
  const poles = POLES.map((p, i) => ({ id: `pole-${i}`, ...around(p.x, p.z, 0.2) }));
  assertNoOverlap(poles, [...buildings, ...ROADS.filter((r) => r.surface === 'paving')]);
  const props = LOOSE_PROPS.map((p, i) => ({ id: `${p.type}-${i}`, ...around(p.x, p.z, 0.3) }));
  assertNoOverlap(props, [...ROADS, ...buildings.filter((b) => b.id.startsWith('house'))]);
});

test('trees are repeatable and solid ones avoid roads, buildings and fields', () => {
  const trees = createTrees();
  assert.deepEqual(trees, createTrees());
  assert.ok(trees.length > 80, `only ${trees.length} trees`);
  const solid = trees
    .filter((t) => t.solid)
    .slice(1) // the first tree is meant to stand on the chabutra platform
    .map((t, i) => ({ id: `tree-${i}`, ...around(t.x, t.z, 0.4) }));
  assertNoOverlap(solid, [...ROADS, ...buildings, ...FIELDS, pond]);
  for (const t of trees.filter((tree) => !tree.solid)) {
    assert.ok(Math.hypot(t.x, t.z) > WORLD.halfSize, 'non-solid trees stay outside the boundary');
  }
});

test('ground is flat under every building and terrain covers the world', () => {
  for (const b of buildings) {
    for (const [x, z] of [[b.minX, b.minZ], [b.maxX, b.minZ], [b.minX, b.maxZ], [b.maxX, b.maxZ]]) {
      assert.ok(Math.abs(terrainHeight(x, z)) < 1e-9, `${b.id} is on a slope`);
    }
  }
  assert.ok(TERRAIN.size / 2 > WORLD.halfSize);
});

test('the pond is a hollow that holds its water', () => {
  assert.ok(terrainHeight(POND.x, POND.z) < POND.waterLevel - 0.5);
  for (let i = 0; i < 24; i += 1) {
    const angle = (i / 24) * Math.PI * 2;
    const x = POND.x + Math.cos(angle) * POND.radius;
    const z = POND.z + Math.sin(angle) * POND.radius;
    assert.ok(terrainHeight(x, z) > POND.waterLevel, 'water would spill over the rim');
  }
});
