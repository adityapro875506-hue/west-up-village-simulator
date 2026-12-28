// Trees, bushes, field crops, grass and roadside pebbles.
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';
import { foliage, weather } from '../rendering/surface.js';
import { CulledInstances, toCells } from './CulledInstances.js';
import { POND, terrainHeight } from './terrainHeight.js';
import { cropTextures, leafTextures } from './vegetation/foliageTextures.js';
import { bushGeometry, clumpGeometry, SPECIES, treeGeometry } from './vegetation/plants.js';
import { buildingFootprints, createTrees, FIELDS, PLACES, ROADS } from './villageLayout.js';

const CROPS = {
  mustard: { spacing: 0.7, width: 0.95, height: 1.0, sway: 0.09 },
  wheat: { spacing: 0.65, width: 0.9, height: 0.62, sway: 0.08 },
  sugarcane: { spacing: 0.95, width: 1.3, height: 2.6, sway: 0.16 },
};

function leafMaterial(map, options, color = 0xffffff) {
  const material = new THREE.MeshLambertMaterial({
    map,
    color,
    vertexColors: true,
    alphaTest: 0.38,
    side: THREE.DoubleSide,
  });
  return foliage(material, options);
}

/** True where nothing may grow: roads, buildings, fields and water. */
function blockedMap(margin) {
  const rects = [...buildingFootprints(), ...ROADS, ...FIELDS];
  return (x, z) =>
    Math.hypot(x - POND.x, z - POND.z) < POND.radius + margin ||
    rects.some((r) => x > r.minX - margin && x < r.maxX + margin && z > r.minZ - margin && z < r.maxZ + margin);
}

const place = (random, x, z, min, max) => ({
  x,
  y: terrainHeight(x, z),
  z,
  yaw: random(0, Math.PI * 2),
  scale: random(min, max),
});

function shuffle(list, random) {
  for (let i = list.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random(0, i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

function buildTrees({ scene, physics, materials }, textures) {
  const { diff, nor } = materials.maps('bark');
  const bark = weather(
    new THREE.MeshStandardMaterial({ map: diff, normalMap: nor ?? null, roughness: 1 }),
    { grime: 0.15 },
  );
  const bySpecies = { neem: [], peepal: [], babool: [] };
  const random = createRandom(31);
  for (const tree of createTrees()) {
    const roll = random();
    const atChabutra = Math.hypot(tree.x - PLACES.chabutra.x, tree.z - PLACES.chabutra.z) < 1;
    const name = atChabutra ? 'peepal' : roll < 0.45 ? 'neem' : roll < 0.7 ? 'peepal' : 'babool';
    const y = terrainHeight(tree.x, tree.z);
    bySpecies[name].push({ x: tree.x, y, z: tree.z, yaw: random(0, Math.PI * 2), scale: tree.scale });
    if (tree.solid) {
      physics.addCylinder({ x: tree.x, y: y + 1.4, z: tree.z, halfHeight: 1.4, radius: SPECIES[name].trunk * tree.scale });
    }
  }

  return Object.entries(bySpecies).map(([name, places]) => {
    const leaves = leafMaterial(textures[name], { sway: 0.1, height: 5, flutter: 0.03 });
    // One cell per tree.
    const cells = places.flatMap((p) => toCells([p], 1, 5 * p.scale));
    const near = treeGeometry(name, true);
    const far = treeGeometry(name, false);
    return {
      near: new CulledInstances(scene, cells, [
        { geometry: near.wood, material: bark, castShadow: true },
        { geometry: near.leaves, material: leaves, castShadow: true },
      ]),
      far: new CulledInstances(scene, cells, [
        { geometry: far.wood, material: bark },
        { geometry: far.leaves, material: leaves },
      ]),
    };
  });
}

function buildCrops(scene, textures) {
  const fields = Object.entries(CROPS).map(([crop, spec]) => {
    const places = [];
    const random = createRandom(100 + spec.height * 10);
    for (const field of FIELDS.filter((f) => f.crop === crop)) {
      for (let x = field.minX + spec.spacing / 2; x < field.maxX; x += spec.spacing) {
        for (let z = field.minZ + spec.spacing / 2; z < field.maxZ; z += spec.spacing) {
          places.push(place(random, x + random(-0.2, 0.2), z + random(-0.2, 0.2), 0.8, 1.16));
        }
      }
    }
    // Shuffled, so that drawing only the first part of a cell thins it evenly.
    const cells = toCells(shuffle(places, random), 9, spec.height);
    const parts = [
      {
        geometry: clumpGeometry(spec.width, spec.height),
        material: leafMaterial(textures[crop], { sway: spec.sway, height: spec.height, flutter: 0.012 }),
      },
    ];
    return { near: new CulledInstances(scene, cells, parts), far: new CulledInstances(scene, cells, parts) };
  });
  return fields;
}

function buildGroundCover(scene, textures, leafMap) {
  const random = createRandom(63);
  const blocked = blockedMap(0.15);
  const grass = [];
  while (grass.length < 3200) {
    const x = random(-64, 64);
    const z = random(-64, 64);
    if (blocked(x, z)) continue;
    // Small patches rather than an even sprinkle.
    for (let i = 0; i < 5; i += 1) {
      const gx = x + random(-0.8, 0.8);
      const gz = z + random(-0.8, 0.8);
      if (!blocked(gx, gz)) grass.push(place(random, gx, gz, 0.6, 1.35));
    }
  }
  for (const road of ROADS) {
    const along = road.maxX - road.minX > road.maxZ - road.minZ;
    const [from, to] = along ? [road.minX, road.maxX] : [road.minZ, road.maxZ];
    for (let s = from; s < to; s += 1.1) {
      for (const side of [-1, 1]) {
        const off = random(0.55, 1.5);
        const edge = side < 0 ? (along ? road.minZ : road.minX) - off : (along ? road.maxZ : road.maxX) + off;
        const [x, z] = along ? [s + random(-0.5, 0.5), edge] : [edge, s + random(-0.5, 0.5)];
        if (random() < 0.55 && !blocked(x, z)) grass.push(place(random, x, z, 0.5, 1));
      }
    }
  }

  // Reeds in clumps round the pond's edge.
  for (let clump = 0; clump < 34; clump += 1) {
    const angle = random(0, Math.PI * 2);
    const reach = POND.radius * random(0.9, 1.08);
    for (let i = 0; i < 6; i += 1) {
      const x = POND.x + Math.cos(angle) * reach + random(-0.5, 0.5);
      const z = POND.z + Math.sin(angle) * reach + random(-0.5, 0.5);
      grass.push(place(random, x, z, 1.3, 2.3));
    }
  }

  const bushes = [];
  const wide = blockedMap(1.1);
  for (let i = 0; i < 900 && bushes.length < 170; i += 1) {
    const x = random(-66, 66);
    const z = random(-66, 66);
    if (!wide(x, z)) bushes.push(place(random, x, z, 0.55, 1.25));
  }

  const pebbles = [];
  for (const road of ROADS) {
    const along = road.maxX - road.minX > road.maxZ - road.minZ;
    const [from, to] = along ? [road.minX, road.maxX] : [road.minZ, road.maxZ];
    for (let s = from; s < to; s += 0.55) {
      const side = random() < 0.5 ? -1 : 1;
      const off = random(0.02, 0.7);
      const edge = side < 0 ? (along ? road.minZ : road.minX) - off : (along ? road.maxZ : road.maxX) + off;
      const [x, z] = along ? [s, edge] : [edge, s];
      pebbles.push({ x, y: terrainHeight(x, z) + 0.02, z, yaw: random(0, 6), scale: random(0.4, 1.3) });
    }
  }

  const stone = new THREE.IcosahedronGeometry(0.055, 0);
  stone.scale(1.2, 0.55, 1);
  const tufts = new CulledInstances(scene, toCells(shuffle(grass, random), 8, 0.6), [
    {
      geometry: clumpGeometry(0.55, 0.36, 2),
      material: leafMaterial(textures.grass, { sway: 0.07, height: 0.36 }, 0xd9d2a8),
    },
  ]);
  const shrubs = new CulledInstances(scene, toCells(bushes, 10, 1.2), [
    { geometry: bushGeometry(), material: leafMaterial(leafMap, { sway: 0.035, height: 0.8 }) },
  ]);
  const stones = new CulledInstances(scene, toCells(pebbles, 10, 0.3), [
    { geometry: stone, material: new THREE.MeshLambertMaterial({ color: 0x8c8070 }) },
  ]);
  return { tufts, shrubs, stones };
}

/** Raised earth edges (med) around each field. */
function buildBunds({ batcher, materials }) {
  const matrix = new THREE.Matrix4();
  const add = (width, depth, x, z) => {
    matrix.makeTranslation(x, terrainHeight(x, z) + 0.06, z);
    batcher.add(new THREE.BoxGeometry(width, 0.16, depth), materials.mud, matrix, 0xd9c7a6, false);
  };
  for (const { minX, maxX, minZ, maxZ } of FIELDS) {
    for (let x = minX; x < maxX - 0.01; x += 2) {
      const length = Math.min(2, maxX - x);
      add(length, 0.35, x + length / 2, minZ - 0.2);
      add(length, 0.35, x + length / 2, maxZ + 0.2);
    }
    for (let z = minZ; z < maxZ - 0.01; z += 2) {
      const length = Math.min(2, maxZ - z);
      add(0.35, length, minX - 0.2, z + length / 2);
      add(0.35, length, maxX + 0.2, z + length / 2);
    }
  }
}

export function buildVegetation(context) {
  const textures = cropTextures();
  const leaves = leafTextures();
  const trees = buildTrees(context, leaves);
  buildBunds(context);
  const crops = buildCrops(context.scene, textures);
  const cover = buildGroundCover(context.scene, textures, leaves.babool);

  return {
    update(frustum, eye, preset) {
      const detail = preset.treeDetailDistance;
      for (const { near, far } of trees) {
        near.update(frustum, eye, { to: detail, margin: 7 });
        far.update(frustum, eye, { from: detail, to: preset.viewDistance });
      }
      const density = preset.vegetationDensity;
      for (const { near, far } of crops) {
        near.update(frustum, eye, { to: 32, keep: density });
        far.update(frustum, eye, { from: 32, to: preset.viewDistance * 0.6, keep: density * 0.45 });
      }
      cover.tufts.update(frustum, eye, { to: preset.grassDistance, keep: density });
      cover.shrubs.update(frustum, eye, { to: preset.grassDistance * 2.2, keep: density });
      cover.stones.update(frustum, eye, { to: preset.grassDistance });
    },
  };
}
