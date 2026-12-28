// Surface materials: photo-scanned CC0 texture sets when they were fetched, with
// textures drawn at runtime as the fallback.
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';
import { roadSurface } from './road.js';
import { weather } from './surface.js';

const SIZE = 256;

function canvasTexture(seed, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  draw(canvas.getContext('2d'), createRandom(seed));
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function speckle(context, random, count, shades, size = 2) {
  for (let i = 0; i < count; i += 1) {
    context.fillStyle = shades[Math.floor(random(0, shades.length))];
    context.fillRect(random(0, SIZE), random(0, SIZE), random(1, size), random(1, size));
  }
}

function brickwork(context, random, { rows, columns, mortar, hues }) {
  context.fillStyle = mortar;
  context.fillRect(0, 0, SIZE, SIZE);
  const height = SIZE / rows;
  const width = SIZE / columns;
  for (let row = 0; row < rows; row += 1) {
    const offset = row % 2 ? width / 2 : 0;
    const colors = Array.from(
      { length: columns },
      () => `hsl(${random(...hues.h)}, ${random(...hues.s)}%, ${random(...hues.l)}%)`,
    );
    for (let column = -1; column < columns; column += 1) {
      context.fillStyle = colors[(column + columns) % columns];
      context.fillRect(column * width + offset + 1, row * height + 1, width - 2, height - 2);
    }
  }
  speckle(context, random, 900, ['rgba(0,0,0,0.18)', 'rgba(255,235,210,0.14)']);
}

function grain(seed, base, shades, count = 4200) {
  return canvasTexture(seed, (context, random) => {
    context.fillStyle = base;
    context.fillRect(0, 0, SIZE, SIZE);
    speckle(context, random, count, shades, 4);
  });
}

const DRAWN = {
  brick: () =>
    canvasTexture(11, (context, random) =>
      brickwork(context, random, { rows: 16, columns: 7, mortar: '#b9a893', hues: { h: [9, 19], s: [42, 58], l: [34, 47] } }),
    ),
  paving: () =>
    canvasTexture(12, (context, random) =>
      brickwork(context, random, { rows: 14, columns: 7, mortar: '#8c765d', hues: { h: [14, 26], s: [26, 40], l: [36, 48] } }),
    ),
  plaster: () => grain(13, '#f2f0ea', ['rgba(120,105,85,0.10)', 'rgba(255,255,255,0.35)'], 2600),
  mud: () => grain(16, '#97734f', ['#7d5c3d', '#ab8a62', '#8a6a48']),
  concrete: () => grain(14, '#aaa397', ['#938c81', '#bcb5a9', '#857d71']),
  dirt: () => grain(15, '#ab8a63', ['#8f7050', '#c2a47c', '#7c6248', '#b8976d'], 5200),
  soil: () => grain(17, '#6f5136', ['#573f2a', '#85654a', '#4a3524']),
  grass: () => grain(18, '#6f7d3c', ['#566b2c', '#8a9650', '#9a8a55', '#4e5f28'], 5600),
  wood: () =>
    canvasTexture(19, (context, random) => {
      context.fillStyle = '#c9b191';
      context.fillRect(0, 0, SIZE, SIZE);
      for (let i = 0; i < 260; i += 1) {
        context.fillStyle = random() < 0.5 ? 'rgba(90,60,35,0.25)' : 'rgba(255,240,215,0.2)';
        context.fillRect(random(0, SIZE), random(0, SIZE), random(1, 3), random(20, 90));
      }
    }),
  tin: () =>
    canvasTexture(20, (context, random) => {
      for (let x = 0; x < SIZE; x += 16) {
        const gradient = context.createLinearGradient(x, 0, x + 16, 0);
        gradient.addColorStop(0, '#70797c');
        gradient.addColorStop(0.5, '#b9c0c1');
        gradient.addColorStop(1, '#70797c');
        context.fillStyle = gradient;
        context.fillRect(x, 0, 16, SIZE);
      }
      speckle(context, random, 500, ['rgba(130,70,30,0.35)'], 5);
    }),
  asphalt: () => grain(22, '#4b4a48', ['#35342f', '#66635d', '#56544f', '#2e2d2b'], 6500),
  bark: () => grain(21, '#6d5641', ['#4d3b2c', '#87705a', '#3f3025'], 3000),
};

export function createMaterials(assets) {
  const cache = {};
  /** The set for `key`: fetched maps, or a drawn colour texture. */
  const maps = (key) => (cache[key] ??= assets?.textures[key] ?? { diff: DRAWN[key]() });

  const surface = (name, { set, tileSize, roughness = 0.92, metalness = 0, grime, variation, streaks, normal = 1 }) => {
    const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness, metalness });
    material.name = name;
    if (set) {
      const { diff, nor, arm } = maps(set);
      material.map = diff;
      if (nor) {
        material.normalMap = nor;
        material.normalScale.setScalar(normal);
        material.aoMap = arm;
        material.roughnessMap = arm;
        material.roughness = 1;
      }
    }
    if (tileSize) material.userData.tileSize = tileSize; // metres covered by one texture repeat
    return weather(material, { grime, variation, streaks });
  };

  const lamp = new THREE.MeshStandardMaterial({
    color: 0x2a3033,
    emissive: 0xffb45a,
    emissiveIntensity: 0,
    roughness: 0.3,
  });
  lamp.name = 'lamp';

  return {
    maps,
    brick: surface('brick', { set: 'brick', tileSize: 1.7, grime: 0.45, streaks: 0.25, normal: 1.4 }),
    plaster: surface('plaster', { set: 'plaster', tileSize: 2.4, grime: 0.55, variation: 0.3, streaks: 0.4, normal: 1.3 }),
    mud: surface('mud', { set: 'mud', tileSize: 2, grime: 0.3, variation: 0.3, streaks: 0.3, normal: 1.3 }),
    concrete: surface('concrete', { set: 'concrete', tileSize: 3, grime: 0.2, streaks: 0.3 }),
    paving: surface('paving', { set: 'paving', tileSize: 2 }),
    wood: surface('wood', { set: 'wood', tileSize: 1.4, grime: 0.25 }),
    tin: surface('tin', { set: 'tin', tileSize: 1.8, roughness: 0.55, metalness: 0.45 }),
    paint: surface('paint', { roughness: 0.7, grime: 0.3 }),
    metal: surface('metal', { roughness: 0.42, metalness: 0.6, grime: 0.2 }),
    glass: surface('glass', { roughness: 0.12, metalness: 0.7, variation: 0.05 }),
    road: roadSurface(surface('road', { set: 'asphalt', tileSize: 3.2, roughness: 0.85 }), {
      name: 'main',
      across: 'vWorldSurface.x / 2.5',
      wet: 0.9,
      dust: 0.45,
    }),
    // The two brick lanes are centred on z = -18 and z = 12, each 3.5 m wide.
    lane: roadSurface(surface('lane', { set: 'paving', tileSize: 2, normal: 1.4 }), {
      name: 'lane',
      across: '(vWorldSurface.z - (vWorldSurface.z < -3.0 ? -18.0 : 12.0)) / 1.75',
      wet: 0.7,
      dust: 0.5,
    }),
    lamp, // lit windows and bulbs; Environment raises its glow at night
  };
}
