// Leaf, crop and grass cut-outs drawn at runtime (original to this project).
import * as THREE from 'three';
import { createRandom } from '../../core/mathUtils.js';

const SIZE = 256;

/**
 * Draws on a canvas, then copies into a DataTexture whose transparent pixels carry the
 * average leaf colour, so mipmaps do not grow dark fringes around the cut-out.
 */
function cutout(seed, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  draw(context, createRandom(seed));
  const source = context.getImageData(0, 0, SIZE, SIZE).data;
  const sum = [0, 0, 0];
  let solid = 0;
  for (let i = 0; i < source.length; i += 4) {
    if (source[i + 3] > 200) {
      sum[0] += source[i];
      sum[1] += source[i + 1];
      sum[2] += source[i + 2];
      solid += 1;
    }
  }
  const data = new Uint8Array(source.length);
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      const from = ((SIZE - 1 - y) * SIZE + x) * 4; // canvas rows run top down
      const to = (y * SIZE + x) * 4;
      const alpha = source[from + 3];
      for (let c = 0; c < 3; c += 1) data[to + c] = alpha > 100 ? source[from + c] : sum[c] / Math.max(solid, 1);
      data[to + 3] = alpha;
    }
  }
  const texture = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.needsUpdate = true;
  return texture;
}

const hsl = (random, h, s, l) => `hsl(${random(...h)}, ${random(...s)}%, ${random(...l)}%)`;

function leaf(context, x, y, length, width, angle, color) {
  context.save();
  context.translate(x, y);
  context.rotate(angle);
  context.fillStyle = color;
  context.beginPath();
  context.moveTo(0, 0);
  context.quadraticCurveTo(length * 0.45, -width, length, 0);
  context.quadraticCurveTo(length * 0.45, width, 0, 0);
  context.fill();
  context.restore();
}

function stroke(context, color, width, points) {
  context.strokeStyle = color;
  context.lineWidth = width;
  context.lineCap = 'round';
  context.beginPath();
  context.moveTo(points[0], points[1]);
  context.quadraticCurveTo(points[2], points[3], points[4], points[5]);
  context.stroke();
}

/** A spray of leaves on twigs, filling a rough circle. */
function spray(seed, { twigs, leaves, length, width, hue, light }) {
  return cutout(seed, (context, random) => {
    for (let t = 0; t < twigs; t += 1) {
      const angle = (t / twigs) * Math.PI * 2 + random(-0.3, 0.3);
      const reach = random(55, 108);
      const ex = 128 + Math.cos(angle) * reach;
      const ey = 128 + Math.sin(angle) * reach;
      stroke(context, '#4a3a26', 2.5, [128, 128, 128 + Math.cos(angle + 0.4) * reach * 0.5, 128 + Math.sin(angle + 0.4) * reach * 0.5, ex, ey]);
      for (let i = 0; i < leaves; i += 1) {
        const at = random(0.2, 1.05);
        leaf(
          context,
          128 + (ex - 128) * at + random(-9, 9),
          128 + (ey - 128) * at + random(-9, 9),
          length * random(0.75, 1.15),
          width * random(0.8, 1.15),
          angle + random(-1.4, 1.4),
          hsl(random, hue, [38, 58], light),
        );
      }
    }
  });
}

export function leafTextures() {
  return {
    neem: spray(31, { twigs: 15, leaves: 17, length: 25, width: 6, hue: [82, 104], light: [27, 44] }),
    peepal: spray(32, { twigs: 12, leaves: 11, length: 32, width: 15, hue: [92, 118], light: [21, 36] }),
    babool: spray(33, { twigs: 17, leaves: 20, length: 12, width: 3.5, hue: [70, 92], light: [30, 46] }),
  };
}

export function cropTextures() {
  return {
    wheat: cutout(41, (context, random) => {
      for (let i = 0; i < 75; i += 1) {
        const x = random(16, 240);
        const top = random(20, 110);
        const lean = random(-34, 34);
        const color = hsl(random, [58, 88], [42, 58], [33, 52]);
        stroke(context, color, random(2, 3.4), [x, 256, x, 170, x + lean, top]);
        for (let grain = 0; grain < 6; grain += 1) {
          leaf(context, x + lean, top + grain * 5, 12, 3, -Math.PI / 2 + (grain % 2 ? 0.45 : -0.45), hsl(random, [50, 70], [45, 62], [44, 60]));
        }
      }
    }),
    mustard: cutout(42, (context, random) => {
      for (let i = 0; i < 30; i += 1) {
        const x = random(22, 234);
        const top = random(14, 96);
        const lean = random(-26, 26);
        stroke(context, hsl(random, [78, 96], [45, 58], [28, 40]), 3, [x, 256, x, 170, x + lean, top]);
        for (let l = 0; l < 5; l += 1) {
          leaf(context, x + random(-4, 4), random(120, 248), random(18, 34), random(6, 10), random(-Math.PI, 0), hsl(random, [84, 108], [40, 55], [27, 40]));
        }
        for (let f = 0; f < 22; f += 1) {
          context.fillStyle = hsl(random, [46, 56], [85, 98], [47, 60]);
          context.beginPath();
          context.arc(x + lean + random(-15, 15), top + random(-10, 26), random(2.4, 4.4), 0, Math.PI * 2);
          context.fill();
        }
      }
    }),
    sugarcane: cutout(43, (context, random) => {
      for (let i = 0; i < 11; i += 1) {
        const x = random(30, 226);
        const top = random(70, 120);
        const lean = random(-20, 20);
        stroke(context, hsl(random, [52, 80], [32, 48], [36, 50]), random(6, 9), [x, 256, x, 180, x + lean, top]);
        for (let joint = 228; joint > top; joint -= 30) {
          context.fillStyle = '#5d5327';
          context.fillRect(x + lean * ((256 - joint) / 256) - 5, joint, 10, 3);
        }
        for (let l = 0; l < 6; l += 1) {
          const from = random(top, 200);
          const side = random() < 0.5 ? -1 : 1;
          stroke(context, hsl(random, [72, 100], [42, 60], [28, 46]), random(3, 6), [x + lean * 0.6, from, x + side * random(20, 50), from - random(70, 110), x + side * random(50, 100), from - random(10, 80)]);
        }
      }
    }),
    grass: cutout(44, (context, random) => {
      for (let i = 0; i < 90; i += 1) {
        const x = 128 + random(-80, 80);
        const lean = random(-80, 80);
        const top = random(40, 190) + Math.abs(lean) * 0.4;
        stroke(context, hsl(random, [56, 94], [36, 56], [28, 50]), random(2.5, 5), [x, 256, x + lean * 0.2, (256 + top) / 2, x + lean, top]);
      }
    }),
  };
}
