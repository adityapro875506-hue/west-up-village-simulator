// Village homes. The front wall is built in pieces around its openings, so doors and
// windows sit inside real recesses. Detail that is too thin to matter in the shadow map
// is drawn as flat panels that do not cast, to stay inside the mobile triangle budget.
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';
import { charpai } from './Buildings.js';
import { COURTYARD_DEPTH } from './villageLayout.js';

const STOREY = 3;
const PLINTH = 0.25;
const RECESS = 0.22;
const IRON = 0x2f3b40;
const CREAM = 0xf1e8d2;
const STONE = 0xc9c1b0;
const TRIM = [0x2f7d86, 0x9c3f2c, 0x3f7350, 0x2e5c92, 0xb06a22];
const DOORS = [0x5b3820, 0x1f6b70, 0x7a2e24, 0x2f5f46];
const GATES = [0x2d5f8a, 0x7a2e24, 0x2f6b4a, 0x35393d];
const PLAQUES = ['शुभ लाभ', 'स्वागतम्', '॥ श्री गणेशाय नमः ॥', 'किसान भवन', 'स्वच्छ गाँव, सुंदर गाँव', 'जल ही जीवन है'];
const NAMEPLATES = 4; // the rest are slogans painted on side walls
const FLAT = { castShadow: false };

/** A front-facing rectangle: 2 triangles where a box would cost 12. */
function panel(frame, material, [width, height], position, color, rotationY = 0) {
  frame.add(new THREE.PlaneGeometry(width, height), material, position, color, {
    rotation: [0, rotationY, 0],
    castShadow: false,
  });
}

/** All painted name boards share one texture, so they cost a single draw call. */
function plaqueMaterial(context) {
  if (context.plaque) return context.plaque;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = PLAQUES.length * 128;
  const draw = canvas.getContext('2d');
  PLAQUES.forEach((text, row) => {
    const y = row * 128;
    draw.fillStyle = row % 2 ? '#efe3c4' : '#8c2f1c';
    draw.fillRect(0, y, 512, 128);
    draw.strokeStyle = '#d9a63a';
    draw.lineWidth = 8;
    draw.strokeRect(8, y + 8, 496, 112);
    draw.fillStyle = row % 2 ? '#8c2f1c' : '#ffe9ad';
    draw.textAlign = 'center';
    draw.textBaseline = 'middle';
    draw.font = 'bold 58px "Noto Sans Devanagari", sans-serif';
    draw.fillText(text, 256, y + 66, 470);
  });
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  context.plaque = new THREE.MeshStandardMaterial({ map: texture, roughness: 0.55, vertexColors: true });
  context.plaque.name = 'plaque';
  return context.plaque;
}

function plaque(context, frame, row, [width, height], position) {
  const geometry = new THREE.PlaneGeometry(width, height);
  const { uv } = geometry.attributes;
  for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / PLAQUES.length);
  frame.add(geometry, plaqueMaterial(context), position, 0xffffff, FLAT);
}

/** Vertical iron bars with two cross rails. */
function grille(frame, metal, x, y, z, width, height, color = IRON) {
  const bars = Math.max(2, Math.round(width / 0.17));
  for (let i = 1; i < bars; i += 1) {
    panel(frame, metal, [0.022, height], [x - width / 2 + (i * width) / bars, y, z], color);
  }
  for (const rail of [-0.22, 0.22]) panel(frame, metal, [width, 0.025], [x, y + rail * height, z + 0.002], color);
}

/** Fills the head of an opening down to a shallow arch. */
function arch(frame, material, x, top, z, width, rise, color) {
  const shape = new THREE.Shape();
  shape.moveTo(-width / 2, 0.001);
  shape.lineTo(width / 2, 0.001);
  shape.lineTo(width / 2, -rise);
  shape.quadraticCurveTo(0, rise * 0.75, -width / 2, -rise);
  frame.add(new THREE.ShapeGeometry(shape, 8), material, [x, top, z], color, FLAT);
}

/** One storey of front wall, built around `openings` (sorted left to right). */
function facade(frame, wall, color, { width, base, front, openings, dado, paint }) {
  const z = front - RECESS / 2;
  const block = (from, to, y0, y1) => {
    if (to - from < 0.01 || y1 - y0 < 0.01) return;
    frame.box(wall, [to - from, y1 - y0, RECESS], [(from + to) / 2, (y0 + y1) / 2, z], color);
    if (dado !== null && y0 <= base + 0.01) {
      const height = Math.min(y1 - y0, 0.85);
      panel(frame, paint, [to - from, height], [(from + to) / 2, y0 + height / 2, front + 0.008], dado);
    }
  };
  let cursor = -width / 2;
  for (const opening of openings) {
    const left = opening.x - opening.width / 2;
    const right = opening.x + opening.width / 2;
    block(cursor, left, base, base + STOREY);
    block(left, right, base, base + opening.sill);
    block(left, right, base + opening.head, base + STOREY);
    cursor = right;
  }
  block(cursor, width / 2, base, base + STOREY);
}

/** A window set into its recess, with open shutters, a sill and a sunshade. */
function recessedWindow(context, frame, opening, base, front, style) {
  const { wood, metal, concrete, glass, lamp } = context.materials;
  const { x, width } = opening;
  const height = opening.head - opening.sill;
  const y = base + opening.sill + height / 2;
  const back = front - RECESS;
  panel(frame, opening.lit ? lamp : glass, [width, height], [x, y, back + 0.012], 0x1c2529);
  for (const side of [-1, 1]) {
    panel(frame, wood, [0.09, height], [x + side * (width / 2 - 0.045), y, back + 0.025], style.shutter);
    panel(frame, wood, [width, 0.09], [x, y + side * (height / 2 - 0.045), back + 0.025], style.shutter);
  }
  panel(frame, wood, [0.06, height], [x, y, back + 0.026], style.shutter);
  grille(frame, metal, x, y, front - 0.06, width, height);
  // Shutters folded back against the wall.
  for (const side of [-1, 1]) {
    const sx = x + side * (width / 2 + width * 0.25);
    frame.box(wood, [width * 0.48, height, 0.035], [sx, y, front + 0.04], style.shutter, FLAT);
    for (const offset of [-0.22, 0.22]) {
      panel(frame, wood, [width * 0.34, height * 0.34], [sx, y + offset * height, front + 0.059], 0x9a8f7c);
    }
  }
  frame.box(concrete, [width + 0.22, 0.08, 0.2], [x, base + opening.sill - 0.04, front + 0.05], STONE, FLAT);
  frame.box(concrete, [width + 0.5, 0.08, 0.5], [x, base + opening.head + 0.22, front + 0.2], STONE, { rotation: [0.09, 0, 0] });
  for (const side of [-1, 1]) {
    frame.box(concrete, [0.08, 0.2, 0.3], [x + side * (width / 2 + 0.1), base + opening.head + 0.1, front + 0.14], style.surround, FLAT);
  }
}

/** A carved double door with a painted surround and steps up to it. */
function entrance(context, frame, opening, base, front, style, step) {
  const { wood, metal, concrete, paint, lamp } = context.materials;
  const { x, width } = opening;
  const height = opening.head;
  const back = front - RECESS;
  for (const side of [-1, 1]) {
    const cx = x + (side * width) / 4;
    frame.box(wood, [width / 2 - 0.02, height, 0.05], [cx, base + height / 2, back + 0.03], style.door, FLAT);
    for (const y of [0.2, 0.48, 0.76]) {
      panel(frame, wood, [width / 2 - 0.16, height * 0.22], [cx, base + height * y, back + 0.062], style.doorPanel);
    }
    panel(frame, metal, [0.035, 0.2], [x + side * 0.07, base + height * 0.46, back + 0.07], 0xc79a3a);
    // Surround standing proud of the wall.
    frame.box(concrete, [0.14, height + 0.1, 0.09], [x + side * (width / 2 + 0.07), base + height / 2 + 0.05, front + 0.04], style.surround, FLAT);
  }
  frame.box(concrete, [width + 0.42, 0.14, 0.12], [x, base + height + 0.07, front + 0.05], style.surround, FLAT);
  frame.box(concrete, [width + 0.62, 0.09, 0.46], [x, base + height + 0.56, front + 0.21], STONE, { rotation: [0.07, 0, 0] });
  plaque(context, frame, style.plaque, [width - 0.05, 0.27], [x, base + height + 0.32, front + 0.012]);
  frame.sphere(lamp, 0.05, [x + width / 2 + 0.28, base + height * 0.93, front + 0.09], 0xfff0c8);
  panel(frame, paint, [0.1, 0.12], [x + width / 2 + 0.28, base + height * 0.93, front + 0.012], IRON);
  if (step) {
    frame.box(concrete, [width + 0.55, 0.12, 0.55], [x, 0.06, front + 0.38], STONE, { solid: true });
    frame.box(concrete, [width + 0.3, 0.09, 0.34], [x, 0.165, front + 0.27], STONE);
  }
}

/** A small applied window for side and back walls. */
function flushWindow(context, frame, [x, y, z], yaw, style) {
  const { wood, glass, metal, concrete } = context.materials;
  const nx = Math.sin(yaw);
  const nz = Math.cos(yaw);
  const at = (out, up = 0) => [x + nx * out, y + up, z + nz * out];
  panel(frame, wood, [0.92, 0.98], at(0.012), style.shutter, yaw);
  panel(frame, glass, [0.72, 0.78], at(0.018), 0x1c2529, yaw);
  for (const offset of [-0.18, 0, 0.18]) {
    panel(frame, metal, [0.022, 0.78], [x + nx * 0.03 + nz * offset, y, z + nz * 0.03 - nx * offset], IRON, yaw);
  }
  frame.box(concrete, [1.1, 0.07, 0.3], at(0.12, 0.6), STONE, { rotation: [0, yaw, 0] });
}

/** Flat roof edge: carved balusters, sunk panels or a brick lattice. */
function parapet(frame, materials, wall, color, { width, depth, top, height, style, trim }) {
  const { concrete, paint } = materials;
  const sides = [
    { length: width, yaw: 0, x: 0, z: depth / 2 - 0.08 },
    { length: width, yaw: Math.PI, x: 0, z: -depth / 2 + 0.08 },
    { length: depth - 0.32, yaw: Math.PI / 2, x: width / 2 - 0.08, z: 0 },
    { length: depth - 0.32, yaw: -Math.PI / 2, x: -width / 2 + 0.08, z: 0 },
  ];
  sides.forEach(({ length, yaw, x, z }, index) => {
    const size = (l, h, t) => (index < 2 ? [l, h, t] : [t, h, l]);
    const along = (offset, y) => (index < 2 ? [x + offset, y, z] : [x, y, z + offset]);
    frame.box(concrete, size(length + (index < 2 ? 0.12 : 0), 0.09, 0.26), along(0, top + height), STONE);
    if (index === 0 && style !== 1) {
      // Open work on the street side only.
      frame.box(wall, size(length, 0.16, 0.16), along(0, top + 0.08), color);
      const gap = style === 0 ? 0.26 : 0.34;
      const count = Math.floor(length / gap);
      for (let i = 0; i <= count; i += 1) {
        const offset = -length / 2 + 0.05 + (i * (length - 0.1)) / count;
        const pier = i === 0 || i === count || i === Math.round(count / 2);
        const thickness = pier ? 0.2 : style === 0 ? 0.08 : 0.17;
        frame.box(pier ? wall : concrete, [thickness, height - 0.2, 0.1], [offset, top + 0.16 + (height - 0.2) / 2, z], pier ? color : CREAM, FLAT);
        if (style === 2 && !pier) panel(frame, paint, [gap * 0.5, 0.09], [offset + gap / 2, top + height * 0.55, z], trim);
      }
      return;
    }
    frame.box(wall, size(length, height - 0.04, 0.14), along(0, top + (height - 0.04) / 2), color);
    if (yaw === 0) {
      for (const offset of [-length / 3, 0, length / 3]) {
        panel(frame, paint, [length / 3 - 0.3, height - 0.3], [offset, top + height / 2, z + 0.074], trim);
      }
    }
  });
}

/** Stepped mouldings that throw a shadow line between storeys and under the roof. */
function cornice(frame, materials, { width, depth, y, color }) {
  frame.box(materials.concrete, [width + 0.16, 0.09, depth + 0.16], [0, y - 0.06, 0], color);
  frame.box(materials.concrete, [width + 0.34, 0.08, depth + 0.34], [0, y + 0.02, 0], STONE);
}

function balcony(frame, materials, { width, base, front, color }) {
  const { concrete, metal } = materials;
  const span = width * 0.84;
  frame.box(concrete, [span, 0.13, 0.85], [0, base, front + 0.42], STONE);
  for (let i = 0; i < 4; i += 1) {
    const x = -span / 2 + 0.2 + (i * (span - 0.4)) / 3;
    frame.box(concrete, [0.14, 0.22, 0.5], [x, base - 0.17, front + 0.25], color, FLAT);
  }
  const rail = base + 0.98;
  frame.box(metal, [span, 0.06, 0.07], [0, rail, front + 0.81], IRON, FLAT);
  for (let x = -span / 2; x <= span / 2 + 0.001; x += span / Math.round(span / 0.2)) {
    panel(frame, metal, [0.028, 0.92], [x, base + 0.52, front + 0.81], IRON);
  }
  panel(frame, metal, [span, 0.03], [0, base + 0.3, front + 0.812], IRON);
  for (const side of [-1, 1]) {
    frame.box(metal, [0.05, 0.06, 0.8], [side * (span / 2), rail, front + 0.42], IRON, FLAT);
  }
}

function waterTank(frame, materials, { width, depth, top, variant }) {
  const x = width * 0.22;
  const z = -depth * 0.18;
  for (const dx of [-0.38, 0.38]) {
    frame.box(materials.brick, [0.22, 0.7, 1.0], [x + dx, top + 0.35, z], 0xffffff);
  }
  const tank = variant % 2 ? 0x1f2427 : 0x2a63a8;
  frame.cylinder(materials.paint, [0.55, 0.55, 1.0, 14], [x, top + 1.2, z], tank);
  frame.cylinder(materials.paint, [0.18, 0.52, 0.18, 14], [x, top + 1.79, z], tank);
  for (const y of [0.95, 1.2, 1.45]) frame.cylinder(materials.paint, [0.575, 0.575, 0.05, 14], [x, top + y, z], tank, FLAT);
  frame.cylinder(materials.paint, [0.03, 0.03, 1.2, 5], [x + 0.65, top + 0.6, z], 0xd9d5c8, FLAT);
}

/** The small room over the stairs that most roofs carry. */
function stairRoom(context, frame, wall, color, { width, depth, top, trim }) {
  const { concrete, wood } = context.materials;
  const x = -width / 2 + 1.05;
  const z = -depth / 2 + 1.1;
  frame.box(wall, [1.7, 2.0, 1.8], [x, top + 1.0, z], color);
  frame.box(concrete, [2.0, 0.12, 2.1], [x, top + 2.06, z], STONE);
  panel(frame, wood, [0.75, 1.65], [x, top + 0.83, z + 0.906], trim);
}

function flag(frame, materials, x, y, z) {
  const { paint, metal } = materials;
  frame.cylinder(metal, [0.02, 0.025, 2.2, 6], [x, y + 1.1, z], 0x9a9a9a, FLAT);
  [0xff8f1f, 0xf5f5ee, 0x178a36].forEach((color, i) => {
    for (const rotationY of [0, Math.PI]) panel(frame, paint, [0.9, 0.2], [x + 0.46, y + 2.08 - i * 0.2, z], color, rotationY);
  });
  frame.add(new THREE.RingGeometry(0.035, 0.07, 10), paint, [x + 0.46, y + 1.88, z + 0.004], 0x14307a, FLAT);
}

/** Cow-dung cakes drying in a conical stack, a common sight beside village homes. */
function upla(context, frame, x, z) {
  const { mud } = context.materials;
  for (let i = 0; i < 6; i += 1) {
    const radius = 0.55 - i * 0.075;
    frame.cylinder(mud, [radius - 0.05, radius, 0.13, 11], [x, 0.07 + i * 0.125, z], i % 2 ? 0x8a6f4e : 0x74603f, {
      rotation: [0, i * 0.7, 0],
    });
  }
  frame.solidCylinder(0.55, 0.8, [x, 0.4, z]);
}

function courtyard(context, frame, spec, style) {
  const { brick, paving, metal, concrete, paint } = context.materials;
  const back = spec.depth / 2;
  const front = back + COURTYARD_DEPTH;
  const half = spec.width / 2;
  const gate = 0.85;
  const wallHeight = 1.4;

  frame.box(paving, [spec.width, 0.04, COURTYARD_DEPTH], [0, 0.02, back + COURTYARD_DEPTH / 2], 0xffffff, FLAT);
  for (const side of [-1, 1]) {
    const sx = side * (half - 0.1);
    frame.box(brick, [0.2, wallHeight, COURTYARD_DEPTH], [sx, wallHeight / 2, back + COURTYARD_DEPTH / 2], 0xffffff, { solid: true });
    frame.box(concrete, [0.3, 0.09, COURTYARD_DEPTH], [sx, wallHeight + 0.045, back + COURTYARD_DEPTH / 2], STONE, FLAT);
    const run = half - gate;
    const rx = side * (gate + run / 2);
    frame.box(brick, [run, wallHeight, 0.2], [rx, wallHeight / 2, front - 0.1], 0xffffff, { solid: true });
    frame.box(concrete, [run, 0.09, 0.3], [rx, wallHeight + 0.045, front - 0.1], STONE, FLAT);
    panel(frame, paint, [run - 0.5, 0.5], [rx, 0.8, front + 0.008], style.wallWash);
    for (const px of [side * gate, side * (half - 0.14)]) {
      frame.box(concrete, [0.34, 1.85, 0.34], [px, 0.925, front - 0.1], style.surround, { solid: Math.abs(px) === gate });
      frame.box(concrete, [0.46, 0.1, 0.46], [px, 1.9, front - 0.1], STONE, FLAT);
      frame.sphere(concrete, 0.11, [px, 2.04, front - 0.1], style.trim);
    }
    // Gate leaf standing open into the courtyard.
    const x = side * (gate - 0.14);
    for (const y of [0.22, 0.75, 1.42]) frame.box(metal, [0.05, 0.07, 0.74], [x, y, front - 0.62], style.gate, FLAT);
    frame.box(metal, [0.02, 0.5, 0.7], [x, 0.48, front - 0.62], style.gate, FLAT);
    for (let i = 0; i < 6; i += 1) {
      for (const rotationY of [Math.PI / 2, -Math.PI / 2]) {
        panel(frame, metal, [0.028, 0.82], [x, 1.16, front - 0.3 - i * 0.13], style.gate, rotationY);
      }
    }
  }
}

export function buildHouse(context, frame, spec) {
  const { materials } = context;
  const wall = materials[spec.finish];
  const { width, depth, storeys, color } = spec;
  const height = storeys * STOREY;
  const top = PLINTH + height;
  const front = depth / 2;
  const seed = Math.abs(Math.round(spec.x * 31 + spec.z * 17));
  const random = createRandom(seed + 1);
  const pick = (list, offset = 0) => list[(seed + offset) % list.length];
  const style = {
    trim: pick(TRIM),
    shutter: pick(TRIM, 2),
    door: pick(DOORS),
    doorPanel: 0x8d8272,
    surround: spec.finish === 'brick' ? CREAM : spec.finish === 'mud' ? 0xe7d3ae : pick([CREAM, 0xf7e2b8, 0xe9efe9]),
    gate: pick(GATES),
    plaque: seed % NAMEPLATES,
    wallWash: pick([0xd8c9a6, 0xb9cbc4, 0xd9b09a], 1),
  };
  const arched = seed % 3 !== 0;

  frame.box(materials.concrete, [width + 0.2, PLINTH, depth + 0.2], [0, PLINTH / 2, 0], 0xbdb6a8, { solid: true });
  // The visible body stops behind the front wall; the collider keeps the full footprint.
  frame.box(wall, [width, height, depth - RECESS], [0, PLINTH + height / 2, -RECESS / 2], color);
  frame.solidBox([width, height, depth], [0, PLINTH + height / 2, 0]);

  const bay = width * 0.31;
  const doorBay = seed % 2 ? 0 : -1;
  for (let floor = 0; floor < storeys; floor += 1) {
    const base = PLINTH + floor * STOREY;
    const openings = [-1, 0, 1].map((slot) => {
      const isDoor = floor === 0 ? slot === doorBay : storeys === 2 && slot === 0;
      return isDoor
        ? { door: true, x: slot * bay, width: 1.12, sill: 0, head: 2.2 }
        : { x: slot * bay, width: 0.86, sill: 0.95, head: 2.15, lit: random() < 0.4 };
    });
    facade(frame, wall, color, {
      width, base, front, openings,
      dado: floor === 0 && spec.finish === 'plaster' ? style.trim : null,
      paint: materials.paint,
    });
    for (const opening of openings) {
      if (opening.door) entrance(context, frame, opening, base, front, style, floor === 0);
      else recessedWindow(context, frame, opening, base, front, style);
      if (arched) arch(frame, wall, opening.x, base + opening.head, front - 0.004, opening.width, 0.2, color);
    }
    for (const side of [-1, 1]) {
      const yaw = (side * Math.PI) / 2;
      for (const z of [-depth * 0.24, depth * 0.2]) {
        flushWindow(context, frame, [side * (width / 2), base + 1.55, z], yaw, style);
      }
      if (floor === 0 && spec.finish === 'plaster') {
        panel(frame, materials.paint, [depth - 0.04, 0.85], [side * (width / 2 + 0.007), base + 0.425, 0], style.trim, yaw);
      }
    }
    flushWindow(context, frame, [width * 0.2, base + 1.55, -front], Math.PI, style);
  }

  // Village walls carry painted slogans.
  if (seed % 2 === 1 && spec.finish !== 'mud') {
    const side = seed % 4 === 1 ? 1 : -1;
    const geometry = new THREE.PlaneGeometry(Math.min(depth - 1, 4.4), 0.6);
    const row = NAMEPLATES + (seed % (PLAQUES.length - NAMEPLATES));
    const { uv } = geometry.attributes;
    for (let i = 0; i < uv.count; i += 1) uv.setY(i, 1 - (row + 1 - uv.getY(i)) / PLAQUES.length);
    frame.add(geometry, plaqueMaterial(context), [side * (width / 2 + 0.012), PLINTH + 2.55, 0], 0xffffff, {
      rotation: [0, (side * Math.PI) / 2, 0],
      castShadow: false,
    });
  }

  // Corner pilasters give the walls relief.
  const pilaster = spec.finish === 'brick' ? color : style.surround;
  for (const side of [-1, 1]) {
    frame.box(wall, [0.3, height, 0.3], [side * (width / 2 - 0.12), PLINTH + height / 2, front - 0.09], pilaster);
  }
  for (let floor = 1; floor <= storeys; floor += 1) {
    cornice(frame, materials, { width, depth, y: PLINTH + floor * STOREY, color: style.trim });
  }

  const roof = top + 0.08;
  const rail = storeys === 2 ? 0.9 : 0.72;
  const parapetStyle = seed % 3;
  parapet(frame, materials, wall, color, { width, depth, top: roof, height: rail, style: parapetStyle, trim: style.trim });
  if (seed % 2 === 0) {
    // A raised gable over the middle of the front, carrying the house's board.
    const shape = new THREE.Shape();
    shape.moveTo(-1.15, 0);
    shape.lineTo(1.15, 0);
    shape.quadraticCurveTo(0.75, 0.15, 0.55, 0.55);
    shape.quadraticCurveTo(0, 1.05, -0.55, 0.55);
    shape.quadraticCurveTo(-0.75, 0.15, -1.15, 0);
    frame.add(new THREE.ShapeGeometry(shape, 6), wall, [0, roof + rail, front - 0.03], pilaster, FLAT);
    plaque(context, frame, (style.plaque + 1) % NAMEPLATES, [1.1, 0.3], [0, roof + rail + 0.3, front - 0.015]);
  }

  if (storeys === 2) {
    balcony(frame, materials, { width, base: PLINTH + STOREY + 0.02, front, color: style.trim });
    stairRoom(context, frame, wall, color, { width, depth, top: roof, trim: style.door });
    if (seed % 3 === 1 || spec.id === 'house--30--20.5') flag(frame, materials, -width / 2 + 0.4, roof + 2.1, -front + 0.4);
  }
  if (spec.tank) waterTank(frame, materials, { width, depth, top: roof, variant: seed });
  else if (spec.finish !== 'mud') {
    // Rods left standing for a future storey.
    for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) {
      for (let i = 0; i < 3; i += 1) {
        frame.cylinder(materials.metal, [0.008, 0.008, 0.75, 4], [x + (i % 2) * 0.09, roof + rail + 0.25, -front + 0.2 + i * 0.05], 0x5a3a28, {
          rotation: [(i - 1) * 0.08, 0, 0],
          castShadow: false,
        });
      }
    }
  }

  // Meter, rain pipe, and patches where the render has fallen away from the brick.
  const mx = width / 2 - 0.42;
  frame.box(materials.paint, [0.3, 0.4, 0.13], [mx, 1.75, front + 0.07], 0xbfc3c0, FLAT);
  frame.cylinder(materials.paint, [0.05, 0.05, top - 0.1, 6], [-width / 2 - 0.05, top / 2, front - 0.3], 0x8d8a80, FLAT);
  if (spec.finish === 'plaster') {
    for (let i = 0; i < 2; i += 1) {
      const shape = new THREE.Shape(
        Array.from({ length: 9 }, (_, k) => {
          const angle = (k / 9) * Math.PI * 2;
          const radius = random(0.14, 0.42);
          return new THREE.Vector2(Math.cos(angle) * radius * 1.4, Math.sin(angle) * radius);
        }),
      );
      const side = i ? 1 : -1;
      frame.add(new THREE.ShapeGeometry(shape), materials.brick, [side * (width / 2 + 0.006), random(0.8, height - 0.4), random(-front + 0.6, front - 0.7)], 0xdddddd, {
        rotation: [0, (side * Math.PI) / 2, 0],
        castShadow: false,
      });
    }
  }

  if (spec.finish === 'mud' || (!spec.courtyard && seed % 4 === 1)) upla(context, frame, -width / 2 - 0.75, depth * 0.2);
  if (spec.courtyard) courtyard(context, frame, spec, style);
  if (spec.charpai) charpai(context, frame, width * 0.27, front + 1.45);
}
