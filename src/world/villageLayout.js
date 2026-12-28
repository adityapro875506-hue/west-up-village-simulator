// The village as plain data (metres; x = east, z = south). No rendering imports, so
// placement rules can be unit tested.
import { createRandom } from '../core/mathUtils.js';
import { POND } from './terrainHeight.js';

export const WORLD = Object.freeze({ halfSize: 72 });
export const SPAWN = Object.freeze({ x: 0, z: 26 });
export const COURTYARD_DEPTH = 3;

export const ROADS = [
  { id: 'main-road', surface: 'concrete', minX: -2.5, maxX: 2.5, minZ: -72, maxZ: 72 },
  { id: 'north-lane', surface: 'paving', minX: -36, maxX: 36, minZ: -19.75, maxZ: -16.25 },
  { id: 'south-lane', surface: 'paving', minX: -36, maxX: 36, minZ: 10.25, maxZ: 13.75 },
];

/** frontLine is the courtyard wall beside the lane; the house sits behind it. */
function house(x, frontLine, facing, width, depth, storeys, finish, color, extras = {}) {
  const direction = facing === 'south' ? 1 : -1;
  const courtyard = extras.courtyard ?? false;
  const front = courtyard ? COURTYARD_DEPTH : 0;
  return {
    id: `house-${x}-${frontLine}`,
    x,
    z: frontLine - direction * (COURTYARD_DEPTH + depth / 2),
    yaw: facing === 'south' ? 0 : Math.PI,
    width,
    depth,
    storeys,
    finish,
    color,
    courtyard,
    front,
    tank: extras.tank ?? false,
    charpai: extras.charpai ?? false,
  };
}

export const HOUSES = [
  // North of the north lane, facing south.
  house(-30, -20.5, 'south', 7, 6.4, 2, 'brick', 0xffffff, { courtyard: true, tank: true }),
  house(-21, -20.5, 'south', 6.6, 5.8, 1, 'mud', 0xe9d6b4, { courtyard: true, charpai: true }),
  house(-11, -20.5, 'south', 7.2, 6.8, 2, 'plaster', 0xbcd3cf, { tank: true }),
  house(11, -20.5, 'south', 6.4, 5.6, 1, 'brick', 0xf1ddd0, { courtyard: true }),
  house(21, -20.5, 'south', 7.4, 6.2, 2, 'plaster', 0xd9a07a, { courtyard: true, tank: true }),
  house(30, -20.5, 'south', 6.2, 6, 1, 'plaster', 0xc9c3b5),
  // South of the north lane, facing north.
  house(-30, -15.5, 'north', 7, 6, 1, 'mud', 0xfff0d8, { courtyard: true, charpai: true }),
  house(-20, -15.5, 'north', 6.8, 5.6, 2, 'brick', 0xffffff, { tank: true }),
  house(-10, -15.5, 'north', 6.4, 6.2, 1, 'plaster', 0xd8b9c4, { courtyard: true }),
  house(15, -15.5, 'north', 6.6, 5.8, 1, 'brick', 0xe9d3c2),
  house(31, -15.5, 'north', 7, 6.4, 2, 'plaster', 0xbfd0a6, { courtyard: true, tank: true }),
  // North of the south lane, facing south.
  house(-30, 9.5, 'south', 6.6, 6, 2, 'plaster', 0xaebfd6, { courtyard: true, tank: true }),
  house(-20, 9.5, 'south', 7, 5.8, 1, 'brick', 0xffffff, { courtyard: true, charpai: true }),
  house(-10, 9.5, 'south', 6.2, 5.6, 1, 'mud', 0xe9d6b4),
  house(13.5, 9.5, 'south', 6.8, 6, 1, 'plaster', 0xc9c3b5, { courtyard: true }),
  house(31, 9.5, 'south', 7, 6.2, 2, 'brick', 0xf1ddd0, { tank: true }),
  // South of the south lane, facing north.
  house(-30, 14.5, 'north', 6.8, 6, 1, 'brick', 0xffffff, { courtyard: true }),
  house(-21, 14.5, 'north', 7.2, 6.4, 2, 'plaster', 0xd9a07a, { courtyard: true, tank: true }),
  house(-13, 14.5, 'north', 6.6, 5.6, 1, 'plaster', 0xe4ddc8, { courtyard: true }),
];

/** `front` is the extra depth in front of a building (verandah, benches). */
export const PLACES = {
  shop: { x: 7.5, z: 20, yaw: -Math.PI / 2, width: 5, depth: 4 },
  teaStall: { x: -6.5, z: 20, yaw: Math.PI / 2, width: 4, depth: 3 },
  temple: { x: 22, z: -2, yaw: -Math.PI / 2, width: 8, depth: 8 },
  school: { x: 23, z: 23, yaw: Math.PI, width: 14, depth: 6, front: 2 },
  busStop: { x: 5.2, z: 44, yaw: -Math.PI / 2, width: 4, depth: 1.8 },
  chabutra: { x: 7, z: -4, radius: 2 },
  waterTower: { x: 22, z: -11 },
  handpump: { x: -4.8, z: -2 },
};

export const FIELDS = [
  { id: 'mustard-road', crop: 'mustard', minX: -22, maxX: -9.5, minZ: 24.5, maxZ: 29.5 },
  { id: 'mustard-south', crop: 'mustard', minX: 10, maxX: 40, minZ: 31, maxZ: 52 },
  { id: 'wheat-south', crop: 'wheat', minX: -40, maxX: -8, minZ: 31, maxZ: 52 },
  { id: 'sugarcane-west', crop: 'sugarcane', minX: -56, maxX: -40, minZ: -12, maxZ: 22 },
  { id: 'wheat-east', crop: 'wheat', minX: 40, maxX: 56, minZ: -10, maxZ: 24 },
  { id: 'mustard-north', crop: 'mustard', minX: -40, maxX: -8, minZ: -54, maxZ: -34 },
  { id: 'sugarcane-north', crop: 'sugarcane', minX: 8, maxX: 28, minZ: -54, maxZ: -34 },
];

export const POLE_X = 3.2;
export const POLES = [-62, -48, -34, -24, -8, 4, 22, 36, 50, 64].map((z) => ({ x: POLE_X, z }));

/** Loose objects the player can push. */
export const LOOSE_PROPS = [
  { type: 'matka', x: -4.2, z: 22.8 },
  { type: 'matka', x: -4.7, z: 23.5 },
  { type: 'matka', x: -3.6, z: -0.6 },
  { type: 'matka', x: -3.5, z: 0.2 },
  { type: 'crate', x: -8.6, z: 16.5 },
  { type: 'crate', x: 5, z: 23.8 },
  { type: 'crate', x: 5.2, z: 24.7 },
  { type: 'drum', x: 10.4, z: 16.4 },
];

/** Axis-aligned ground rectangle of a building (yaw is a multiple of 90 degrees). */
export function footprint({ x, z, yaw, width, depth, front = 0 }) {
  const sin = Math.sin(yaw);
  const cos = Math.cos(yaw);
  const corners = [
    [-width / 2, -depth / 2],
    [width / 2, -depth / 2],
    [-width / 2, depth / 2 + front],
    [width / 2, depth / 2 + front],
  ].map(([lx, lz]) => [x + cos * lx + sin * lz, z - sin * lx + cos * lz]);
  const xs = corners.map((c) => c[0]);
  const zs = corners.map((c) => c[1]);
  return {
    minX: Math.min(...xs),
    maxX: Math.max(...xs),
    minZ: Math.min(...zs),
    maxZ: Math.max(...zs),
  };
}

export const rectsOverlap = (a, b, margin = 0) =>
  a.minX < b.maxX + margin &&
  a.maxX > b.minX - margin &&
  a.minZ < b.maxZ + margin &&
  a.maxZ > b.minZ - margin;

export function buildingFootprints() {
  const { shop, teaStall, temple, school, busStop, chabutra, handpump, waterTower } = PLACES;
  const around = (x, z, r) => ({ minX: x - r, maxX: x + r, minZ: z - r, maxZ: z + r });
  return [
    ...HOUSES.map((h) => ({ id: h.id, ...footprint(h) })),
    { id: 'shop', ...footprint(shop) },
    { id: 'tea-stall', ...footprint(teaStall) },
    { id: 'temple', ...footprint(temple) },
    { id: 'school', ...footprint(school) },
    { id: 'bus-stop', ...footprint(busStop) },
    { id: 'chabutra', ...around(chabutra.x, chabutra.z, chabutra.radius) },
    { id: 'handpump', ...around(handpump.x, handpump.z, 1) },
    { id: 'water-tower', ...around(waterTower.x, waterTower.z, 2.2) },
    { id: 'cattle', minX: 5, maxX: 9, minZ: 2, maxZ: 8 },
  ];
}

/** Named trees first, then a repeatable scatter that avoids everything built. */
export function createTrees(seed = 7) {
  const random = createRandom(seed);
  const trees = [
    { x: PLACES.chabutra.x, z: PLACES.chabutra.z, scale: 1.55, solid: true },
    { x: 14, z: 29, scale: 1.1, solid: true },
    { x: -8.5, z: 26, scale: 1.25, solid: true },
    { x: 37.5, z: 4, scale: 1, solid: true },
    { x: -37, z: -8, scale: 1.15, solid: true },
  ];

  const blocked = [
    ...buildingFootprints(),
    ...ROADS,
    ...FIELDS,
    {
      minX: POND.x - POND.radius,
      maxX: POND.x + POND.radius,
      minZ: POND.z - POND.radius,
      maxZ: POND.z + POND.radius,
    },
  ];

  const tryPlace = (x, z, scale, solid) => {
    const canopy = { minX: x - 1.6, maxX: x + 1.6, minZ: z - 1.6, maxZ: z + 1.6 };
    if (blocked.some((rect) => rectsOverlap(canopy, rect))) return false;
    if (Math.hypot(x - SPAWN.x, z - SPAWN.z) < 8) return false;
    if (trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4)) return false;
    trees.push({ x, z, scale, solid });
    return true;
  };

  let placed = 0;
  for (let i = 0; i < 1500 && placed < 55; i += 1) {
    const limit = WORLD.halfSize - 2;
    if (tryPlace(random(-limit, limit), random(-limit, limit), random(0.7, 1.25), true)) {
      placed += 1;
    }
  }

  // A tree line beyond the boundary so the horizon is not empty.
  for (let i = 0; i < 70; i += 1) {
    const angle = (i / 70) * Math.PI * 2;
    const radius = random(76, 86);
    const x = Math.cos(angle) * radius;
    const z = Math.sin(angle) * radius;
    if (Math.abs(x) > 6) trees.push({ x, z, scale: random(0.9, 1.5), solid: false });
  }
  return trees;
}
