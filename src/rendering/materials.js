// Surfaces drawn at runtime on small canvases: original to this project, no downloads.
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';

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

export function createMaterials() {
  const textures = {
    brick: canvasTexture(11, (context, random) =>
      brickwork(context, random, {
        rows: 16,
        columns: 7,
        mortar: '#b9a893',
        hues: { h: [9, 19], s: [42, 58], l: [34, 47] },
      }),
    ),
    paving: canvasTexture(12, (context, random) =>
      brickwork(context, random, {
        rows: 14,
        columns: 7,
        mortar: '#8c765d',
        hues: { h: [14, 26], s: [26, 40], l: [36, 48] },
      }),
    ),
    plaster: canvasTexture(13, (context, random) => {
      context.fillStyle = '#f2f0ea';
      context.fillRect(0, 0, SIZE, SIZE);
      speckle(context, random, 2600, ['rgba(120,105,85,0.10)', 'rgba(255,255,255,0.35)'], 3);
      speckle(context, random, 18, ['rgba(110,90,60,0.05)'], 46);
    }),
    concrete: canvasTexture(14, (context, random) => {
      context.fillStyle = '#aaa397';
      context.fillRect(0, 0, SIZE, SIZE);
      speckle(context, random, 3600, ['#938c81', '#bcb5a9', '#857d71'], 3);
    }),
    ground: canvasTexture(15, (context, random) => {
      context.fillStyle = '#e4e0d8';
      context.fillRect(0, 0, SIZE, SIZE);
      speckle(context, random, 5200, ['#c4beb2', '#fbf8f0', '#b2ab9e', '#d5cfc2'], 4);
    }),
  };

  const standard = (name, options, tileSize) => {
    const material = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.92,
      metalness: 0,
      ...options,
    });
    material.name = name;
    if (tileSize) material.userData.tileSize = tileSize; // metres covered by one texture repeat
    return material;
  };

  return {
    brick: standard('brick', { map: textures.brick }, 1.6),
    plaster: standard('plaster', { map: textures.plaster }, 2.5),
    paving: standard('paving', { map: textures.paving }, 1.5),
    concrete: standard('concrete', { map: textures.concrete }, 3),
    ground: standard('ground', { map: textures.ground, roughness: 1 }),
    paint: standard('paint', { roughness: 0.75 }),
    metal: standard('metal', { roughness: 0.45, metalness: 0.55 }),
    textures,
  };
}
