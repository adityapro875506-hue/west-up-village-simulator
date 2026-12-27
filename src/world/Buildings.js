import * as THREE from 'three';
import { COURTYARD_DEPTH } from './villageLayout.js';

const STOREY = 3;
const PLINTH = 0.25;
const WOOD = 0x6b4326;
const DARK_GLASS = 0x2a3438;
const IRON = 0x3a4a52;
const TRIM = [0xf3ead2, 0x2f6b73, 0x8a3b2b, 0x3f6f49];
const GATES = [0x2d5f8a, 0x7a2e24, 0x2f6b4a];

/** Painted board with Hindi lettering. Each sign is its own small texture. */
function sign(context, frame, text, [width, height], position, background, ink = '#fff6da') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = Math.round((512 * height) / width);
  const draw = canvas.getContext('2d');
  draw.fillStyle = background;
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.strokeStyle = '#f6e7b4';
  draw.lineWidth = 8;
  draw.strokeRect(8, 8, canvas.width - 16, canvas.height - 16);
  draw.fillStyle = ink;
  draw.textAlign = 'center';
  draw.textBaseline = 'middle';
  draw.font = `bold ${Math.round(canvas.height * 0.5)}px "Noto Sans Devanagari", sans-serif`;
  draw.fillText(text, canvas.width / 2, canvas.height / 2, canvas.width - 40);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({ map: texture, roughness: 0.8 }),
  );
  mesh.position.copy(frame.toWorld(position));
  mesh.rotation.y = frame.yaw;
  context.scene.add(mesh);
}

export function charpai(context, frame, x, z, y = 0) {
  const { wood, paint } = context.materials;
  for (const lx of [-0.45, 0.45]) {
    for (const lz of [-0.88, 0.88]) {
      frame.cylinder(wood, [0.045, 0.035, 0.5, 8], [x + lx, y + 0.25, z + lz], 0x8a5a33);
    }
    frame.cylinder(wood, [0.035, 0.035, 1.85, 8], [x + lx, y + 0.43, z], 0x8a5a33, { rotation: [Math.PI / 2, 0, 0] });
  }
  for (const lz of [-0.88, 0.88]) {
    frame.cylinder(wood, [0.035, 0.035, 0.98, 8], [x, y + 0.43, z + lz], 0x8a5a33, { rotation: [0, 0, Math.PI / 2] });
  }
  // Woven rope bed.
  for (let i = -7; i <= 7; i += 1) frame.box(paint, [0.84, 0.012, 0.055], [x, y + 0.435, z + i * 0.11], 0xc9ad74);
  for (let i = -3; i <= 3; i += 1) frame.box(paint, [0.05, 0.012, 1.68], [x + i * 0.12, y + 0.445, z], 0xb89c66);
  frame.solidBox([0.98, 0.5, 1.85], [x, y + 0.25, z]);
}

function windowAt(context, frame, x, y, z, trim, lit = false) {
  const { paint, metal, concrete, wood, glass, lamp } = context.materials;
  frame.box(wood, [1.08, 1.14, 0.07], [x, y, z + 0.03], trim);
  frame.box(lit ? lamp : glass, [0.86, 0.94, 0.03], [x, y, z + 0.065], 0x1d2427);
  for (const bar of [-0.29, -0.145, 0, 0.145, 0.29]) {
    frame.box(metal, [0.018, 0.94, 0.018], [x + bar, y, z + 0.1], IRON);
  }
  for (const rail of [-0.22, 0.22]) frame.box(metal, [0.88, 0.02, 0.02], [x, y + rail, z + 0.105], IRON);
  // One shutter swung open, the sill and the sunshade on brackets.
  frame.box(wood, [0.46, 0.98, 0.04], [x - 0.72, y, z + 0.13], trim, { rotation: [0, 0.5, 0] });
  frame.box(concrete, [1.22, 0.07, 0.17], [x, y - 0.6, z + 0.08], 0xd8d0bd);
  frame.box(concrete, [1.42, 0.08, 0.48], [x, y + 0.67, z + 0.23], 0xd8d0bd, { rotation: [0.07, 0, 0] });
  for (const side of [-0.6, 0.6]) frame.box(paint, [0.07, 0.14, 0.26], [x + side, y + 0.57, z + 0.12], 0xc7bfae);
}

function door(context, frame, x, z, color) {
  const { wood, concrete, metal, lamp, paint } = context.materials;
  frame.box(concrete, [1.34, 2.3, 0.08], [x, PLINTH + 1.15, z + 0.02], 0xe2d6b8);
  for (const side of [-1, 1]) {
    const cx = x + side * 0.26;
    frame.box(wood, [0.5, 2.08, 0.06], [cx, PLINTH + 1.05, z + 0.07], color);
    for (const y of [0.42, 1.05, 1.68]) frame.box(wood, [0.34, 0.46, 0.025], [cx, PLINTH + y, z + 0.11], color);
    frame.box(metal, [0.03, 0.14, 0.04], [x + side * 0.06, PLINTH + 1.02, z + 0.13], 0xb8892c);
  }
  frame.box(concrete, [1.6, 0.09, 0.42], [x, PLINTH + 2.42, z + 0.19], 0xd0c8b6);
  frame.box(paint, [0.12, 0.09, 0.09], [x + 0.82, PLINTH + 2.22, z + 0.05], 0x33302a);
  frame.sphere(lamp, 0.055, [x + 0.82, PLINTH + 2.13, z + 0.09], 0xfff0c8);
  frame.box(concrete, [1.5, 0.12, 0.5], [x, 0.06, z + 0.35], 0xd8d4cc, { solid: true });
  frame.box(concrete, [1.36, 0.09, 0.3], [x, 0.165, z + 0.19], 0xcfcabf);
}

/** Electricity meter, service conduit and a rainwater pipe on the front wall. */
function services(context, frame, width, front, top) {
  const { paint, metal, glass } = context.materials;
  const mx = width / 2 - 0.45;
  frame.box(paint, [0.3, 0.4, 0.13], [mx, 1.75, front + 0.07], 0xbfc3c0);
  frame.box(glass, [0.17, 0.12, 0.02], [mx, 1.81, front + 0.14], 0x22282a);
  frame.cylinder(metal, [0.018, 0.018, top - 1.95, 6], [mx, (top + 1.95) / 2, front + 0.04], 0x3a3f42);
  const px = -width / 2 + 0.22;
  frame.cylinder(paint, [0.05, 0.05, top - 0.1, 8], [px, top / 2, front + 0.07], 0x8d8a80);
  frame.box(paint, [0.16, 0.1, 0.28], [px, top + 0.14, front + 0.1], 0x8d8a80);
  for (let y = 0.6; y < top; y += 1.3) frame.box(metal, [0.13, 0.03, 0.09], [px, y, front + 0.05], 0x4c4c48);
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

function courtyard(context, frame, spec) {
  const { brick, paving, metal, concrete } = context.materials;
  const back = spec.depth / 2;
  const front = back + COURTYARD_DEPTH;
  const half = spec.width / 2;
  const gate = 0.85;
  const wallHeight = 1.4;

  frame.box(paving, [spec.width, 0.04, COURTYARD_DEPTH], [0, 0.02, back + COURTYARD_DEPTH / 2], 0xffffff, {
    castShadow: false,
  });
  for (const side of [-1, 1]) {
    frame.box(
      brick,
      [0.2, wallHeight, COURTYARD_DEPTH],
      [side * (half - 0.1), wallHeight / 2, back + COURTYARD_DEPTH / 2],
      0xffffff,
      { solid: true },
    );
    const run = half - gate;
    frame.box(
      brick,
      [run, wallHeight, 0.2],
      [side * (gate + run / 2), wallHeight / 2, front - 0.1],
      0xffffff,
      { solid: true },
    );
    frame.box(concrete, [0.32, 1.75, 0.32], [side * gate, 0.875, front - 0.1], 0xe8e4da, {
      solid: true,
    });
    // Gate leaf standing open into the courtyard.
    const color = GATES[Math.abs(Math.round(spec.x)) % GATES.length];
    const x = side * (gate - 0.14);
    for (const y of [0.25, 1.35]) {
      frame.box(metal, [0.05, 0.07, 0.72], [x, y, front - 0.62], color);
    }
    for (let i = 0; i < 5; i += 1) {
      frame.box(metal, [0.035, 1.2, 0.035], [x, 0.78, front - 0.28 - i * 0.17], color);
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
  const variant = Math.abs(Math.round(spec.x * 3 + spec.z)) % TRIM.length;
  const trim = TRIM[variant];

  frame.box(materials.concrete, [width + 0.2, PLINTH, depth + 0.2], [0, PLINTH / 2, 0], 0xd2cdc3, {
    solid: true,
  });
  frame.box(wall, [width, height, depth], [0, PLINTH + height / 2, 0], color, { solid: true });

  for (let floor = 1; floor < storeys; floor += 1) {
    frame.box(materials.plaster, [width + 0.14, 0.14, depth + 0.14], [0, PLINTH + floor * STOREY, 0], 0xe6ddc8);
  }
  frame.box(materials.concrete, [width + 0.3, 0.14, depth + 0.3], [0, top + 0.07, 0], 0xe0dcd2);

  const parapet = storeys === 2 ? 0.85 : 0.6;
  const parapetY = top + 0.14 + parapet / 2;
  for (const side of [-1, 1]) {
    frame.box(wall, [width, parapet, 0.14], [0, parapetY, side * (depth / 2 - 0.07)], color);
    frame.box(wall, [0.14, parapet, depth - 0.28], [side * (width / 2 - 0.07), parapetY, 0], color);
    const cap = parapetY + parapet / 2 + 0.035;
    frame.box(materials.concrete, [width + 0.08, 0.07, 0.22], [0, cap, side * (depth / 2 - 0.07)], 0xbeb7a8);
    frame.box(materials.concrete, [0.22, 0.07, depth - 0.3], [side * (width / 2 - 0.07), cap, 0], 0xbeb7a8);
  }
  if (spec.finish === 'brick' || variant === 2) {
    // Rods left standing for a future storey.
    for (const x of [-width / 2 + 0.2, width / 2 - 0.2]) {
      for (let i = 0; i < 4; i += 1) {
        frame.cylinder(materials.metal, [0.008, 0.008, 0.75, 4], [x + (i % 2) * 0.09, top + parapet + 0.45, -depth / 2 + 0.2 + (i > 1 ? 0.09 : 0)], 0x5a3a28, { rotation: [(i - 1.5) * 0.07, 0, 0] });
      }
    }
  }
  if (spec.finish === 'plaster') {
    // Painted dado at the foot and a band under the roof.
    frame.box(materials.plaster, [width + 0.03, 0.85, depth + 0.03], [0, PLINTH + 0.425, 0], trim);
    frame.box(materials.plaster, [width + 0.05, 0.18, depth + 0.05], [0, top - 0.16, 0], trim);
  }
  services(context, frame, width, front, top);

  const doorX = variant % 2 === 0 ? 0 : -width * 0.14;
  door(context, frame, doorX, front, variant < 2 ? WOOD : GATES[variant % GATES.length]);
  for (const x of [-width * 0.33, width * 0.33]) {
    if (Math.abs(x - doorX) > 1.2) windowAt(context, frame, x, PLINTH + 1.5, front, trim, x > 0 && variant % 2 === 0);
  }
  if (storeys === 2) {
    for (const x of [-width * 0.28, width * 0.28]) {
      windowAt(context, frame, x, PLINTH + STOREY + 1.5, front, trim, x < 0);
    }
    // Balcony slab and railing.
    frame.box(materials.concrete, [width * 0.82, 0.12, 0.75], [0, PLINTH + STOREY + 0.06, front + 0.36], 0xd8d4cc);
    const rail = PLINTH + STOREY + 0.95;
    frame.box(materials.metal, [width * 0.82, 0.05, 0.05], [0, rail, front + 0.71], IRON);
    for (let x = -width * 0.4; x <= width * 0.4; x += 0.35) {
      frame.box(materials.metal, [0.03, 0.82, 0.03], [x, rail - 0.42, front + 0.71], IRON);
    }
  }

  if (spec.tank) {
    const x = width * 0.22;
    const z = -depth * 0.18;
    frame.box(materials.brick, [1.05, 0.5, 1.05], [x, top + 0.39, z], 0xffffff);
    const tank = variant % 2 ? 0x23282b : 0x2a63a8;
    frame.cylinder(materials.paint, [0.5, 0.5, 0.95, 14], [x, top + 1.11, z], tank);
    frame.cylinder(materials.paint, [0.16, 0.24, 0.16, 10], [x, top + 1.66, z], tank);
    for (const y of [0.8, 1.06, 1.32]) frame.cylinder(materials.paint, [0.525, 0.525, 0.05, 14], [x, top + y, z], tank);
    frame.cylinder(materials.paint, [0.03, 0.03, 0.6, 6], [x + 0.6, top + 0.4, z], 0xd9d5c8);
  }

  if (spec.finish === 'mud' || (!spec.courtyard && variant === 1)) upla(context, frame, -width / 2 - 0.75, depth * 0.2);
  if (spec.courtyard) courtyard(context, frame, spec);
  if (spec.charpai) charpai(context, frame, width * 0.27, front + 1.45);
}

export function buildShop(context, frame, { width, depth }) {
  const { plaster, concrete, paint, metal } = context.materials;
  const front = depth / 2;
  const wall = 0xd9c48f;
  frame.box(concrete, [width, 0.2, depth], [0, 0.1, 0], 0xd2cdc3, { solid: true });
  frame.box(plaster, [width, 3, 0.2], [0, 1.7, -front + 0.1], wall, { solid: true });
  for (const side of [-1, 1]) {
    frame.box(plaster, [0.2, 3, depth - 0.2], [side * (width / 2 - 0.1), 1.7, 0.1], wall, { solid: true });
  }
  frame.box(concrete, [width + 0.3, 0.14, depth + 0.3], [0, 3.27, 0], 0xe0dcd2);
  // Counter, shelves and stock.
  frame.box(paint, [width - 0.6, 0.95, 0.5], [0, 0.67, front - 0.45], 0x7c5733, { solid: true });
  const goods = [0xc0392b, 0xe0a526, 0x2e7d5b, 0x2f6aa8, 0xf0ead8, 0x8e3f78];
  [1.0, 1.65, 2.3].forEach((y, shelf) => {
    frame.box(paint, [width - 0.5, 0.06, 0.45], [0, y, -front + 0.45], WOOD);
    for (let i = 0; i < 11; i += 1) {
      const height = 0.24 + ((i * 7 + shelf * 3) % 4) * 0.07;
      frame.box(
        paint,
        [0.3, height, 0.26],
        [-width / 2 + 0.5 + i * 0.4, y + 0.03 + height / 2, -front + 0.45],
        goods[(i + shelf * 2) % goods.length],
      );
    }
  });
  for (let i = 0; i < 5; i += 1) {
    const x = -width / 2 + 0.7 + i * 0.9;
    frame.cylinder(paint, [0.13, 0.13, 0.28, 10], [x, 1.29, front - 0.45], goods[i]);
  }
  // Striped cloth awning, hanging snack sachets and the painted board.
  const stripe = (width + 0.5) / 12;
  for (let i = 0; i < 12; i += 1) {
    const x = -width / 2 - 0.25 + (i + 0.5) * stripe;
    const color = i % 2 ? 0xf4f1e6 : 0x2766b0;
    frame.box(paint, [stripe, 0.04, 1.35], [x, 2.82, front + 0.55], color, { rotation: [0.3, 0, 0] });
    frame.box(paint, [stripe * 0.92, 0.16, 0.02], [x, 2.53, front + 1.19], color);
  }
  const sachets = [0xd23b2e, 0xf0b323, 0x2f9d4f, 0x2f63c8, 0xe0559a];
  for (let strand = 0; strand < 14; strand += 1) {
    const x = -width / 2 + 0.3 + strand * ((width - 0.6) / 13);
    for (let i = 0; i < 4 - (strand % 3 === 0 ? 1 : 0); i += 1) {
      frame.box(paint, [0.13, 0.17, 0.02], [x, 2.36 - i * 0.19, front + 0.06], sachets[(strand + i * 2) % sachets.length]);
    }
  }
  sign(context, frame, 'गुप्ता किराना स्टोर', [width - 0.1, 0.85], [0, 3.75, front + 0.17], '#f2bc3a', '#6a1710');
}

export function buildTeaStall(context, frame, { width, depth }) {
  const { paint, metal, brick } = context.materials;
  const front = depth / 2;
  // Hanging snack packets and stacked crates.
  const packets = [0xd23b2e, 0xe8b023, 0x2f7d4f, 0x2f63a8];
  for (let i = 0; i < 16; i += 1) {
    const x = -width / 2 + 0.35 + (i % 8) * 0.14;
    frame.box(paint, [0.1, 0.14, 0.03], [x, 2.25 - Math.floor(i / 8) * 0.19, front + 0.05], packets[(i + (i >> 3)) % packets.length]);
  }
  for (let i = 0; i < 3; i += 1) {
    frame.box(context.materials.wood, [0.5, 0.26, 0.36], [width / 2 - 0.45, 0.14 + i * 0.27, front - 0.5], 0xa88458, { rotation: [0, i * 0.12, 0] });
  }
  for (const x of [-width / 2 + 0.1, width / 2 - 0.1]) {
    for (const z of [-front + 0.1, front - 0.1]) {
      frame.cylinder(paint, [0.06, 0.07, 2.5, 8], [x, 1.25, z], 0x8a6a3c, { solid: true });
    }
  }
  frame.box(context.materials.tin, [width + 0.6, 0.06, depth + 0.7], [0, 2.56, 0.1], 0xb9bfbe, { rotation: [0.09, 0, 0] });
  frame.box(brick, [width - 0.9, 0.85, 0.65], [-0.2, 0.43, front - 0.55], 0xffffff, { solid: true });
  frame.box(paint, [width - 0.8, 0.08, 0.75], [-0.2, 0.9, front - 0.55], 0x5a4634);
  // Stove, kettle and glasses.
  frame.cylinder(metal, [0.2, 0.2, 0.1, 12], [-0.9, 0.99, front - 0.55], 0x2b2f31);
  frame.sphere(metal, 0.16, [-0.9, 1.16, front - 0.55], 0xbfc4c6);
  frame.cylinder(metal, [0.02, 0.035, 0.26, 8], [-0.71, 1.19, front - 0.55], 0xbfc4c6, { rotation: [0, 0, -0.9] });
  for (let i = 0; i < 5; i += 1) {
    frame.cylinder(paint, [0.035, 0.028, 0.11, 8], [0.05 + i * 0.13, 1.0, front - 0.45], 0xc98d4b);
  }
  for (const x of [-1.2, 1.2]) {
    frame.box(paint, [1.4, 0.07, 0.35], [x, 0.46, front + 1.7], WOOD);
    for (const lx of [-0.6, 0.6]) frame.box(paint, [0.07, 0.44, 0.3], [x + lx, 0.22, front + 1.7], WOOD);
    frame.solidBox([1.4, 0.5, 0.35], [x, 0.25, front + 1.7]);
  }
  sign(context, frame, 'चाय की दुकान', [2.6, 0.5], [0, 2.95, front + 0.4], '#1f5c4a');
}

/** A curved, ribbed temple spire with its pot and saffron pennant. */
function shikhara(context, frame, [x, y, z], radius, height) {
  const { plaster, metal, paint } = context.materials;
  const pink = 0xf09a78;
  const curve = (t) => radius * (1 - 0.82 * t ** 1.7);
  const profile = Array.from({ length: 11 }, (_, i) => new THREE.Vector2(curve(i / 10), (i / 10) * height));
  frame.add(new THREE.LatheGeometry(profile, 16), plaster, [x, y, z], pink);
  for (let i = 0; i < 8; i += 1) {
    const t = i / 8;
    frame.add(new THREE.TorusGeometry(curve(t), radius * 0.045, 5, 20), plaster, [x, y + t * height, z], 0xfbd9bd, {
      rotation: [Math.PI / 2, 0, 0],
    });
  }
  const top = y + height;
  frame.cylinder(plaster, [radius * 0.32, radius * 0.32, radius * 0.18, 16], [x, top + radius * 0.06, z], 0xc9583c);
  frame.sphere(metal, radius * 0.14, [x, top + radius * 0.28, z], 0xf0b830);
  if (radius < 1) return;
  frame.cylinder(metal, [0.025, 0.025, 1.4, 6], [x, top + 1, z], 0x8d8d8d);
  const pennant = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(0.95, 0.22), new THREE.Vector2(0, 0.5)]);
  for (const turn of [0, Math.PI]) {
    frame.add(new THREE.ShapeGeometry(pennant), paint, [x, top + 1.18, z], 0xff7a1a, { rotation: [turn, 0, 0] });
  }
}

export function buildTemple(context, frame, { width, depth }) {
  const { plaster, concrete, paint, metal } = context.materials;
  const cream = 0xf4ead4;
  const saffron = 0xd96a1d;
  frame.box(concrete, [width, 0.3, depth], [0, 0.15, 0], 0xe6e0d2, { solid: true });
  frame.box(concrete, [2.2, 0.15, 0.6], [0, 0.075, depth / 2 + 0.3], 0xe6e0d2, { solid: true });
  const base = 0.3;
  frame.box(plaster, [3.4, 2.8, 3.4], [0, base + 1.4, -1.2], cream, { solid: true });
  frame.box(paint, [1.1, 2, 0.1], [0, base + 1, 0.53], 0x4a2413);
  frame.box(paint, [1.45, 0.2, 0.16], [0, base + 2.12, 0.53], saffron);
  shikhara(context, frame, [0, base + 2.8, -1.2], 1.75, 4.4);
  for (const x of [-1.35, 1.35]) {
    for (const z of [-2.55, 0.15]) shikhara(context, frame, [x, base + 2.8, z], 0.4, 1.1);
  }
  for (let i = 0; i < 2; i += 1) {
    frame.box(concrete, [2.6 - i * 0.3, 0.1, 0.3], [0, 0.05 + i * 0.1, depth / 2 + 0.55 - i * 0.28], 0xd8d2c4);
  }
  // Tulsi planter in the forecourt.
  frame.box(plaster, [0.55, 0.7, 0.55], [2.6, base + 0.35, 2.6], saffron, { solid: true });
  frame.box(plaster, [0.7, 0.08, 0.7], [2.6, base + 0.72, 2.6], cream);
  for (let i = 0; i < 5; i += 1) {
    frame.sphere(paint, 0.13, [2.6 + Math.cos(i * 1.3) * 0.13, base + 0.92 + (i % 3) * 0.08, 2.6 + Math.sin(i * 1.3) * 0.13], 0x3f6b2c);
  }
  // Open mandap in front of the sanctum.
  for (const x of [-1.6, 1.6]) {
    for (const z of [1.1, 3.1]) {
      frame.cylinder(plaster, [0.14, 0.17, 2.5, 10], [x, base + 1.25, z], cream, { solid: true });
      frame.box(plaster, [0.46, 0.16, 0.46], [x, base + 0.08, z], saffron);
      frame.box(plaster, [0.48, 0.12, 0.48], [x, base + 2.43, z], saffron);
    }
  }
  frame.box(plaster, [3.9, 0.22, 2.7], [0, base + 2.6, 2.1], 0xf0dfc0);
  frame.cylinder(metal, [0.07, 0.16, 0.24, 10], [0, base + 2.2, 2.4], 0xb8892c);
}

export function buildSchool(context, frame, { width, depth, front }) {
  const { plaster, concrete, paint, brick } = context.materials;
  const face = depth / 2;
  const yellow = 0xf0d28a;
  frame.box(concrete, [width, 0.3, depth + front], [0, 0.15, front / 2], 0xd2cdc3, { solid: true });
  frame.box(plaster, [width, 3.2, depth], [0, 1.9, 0], yellow, { solid: true });
  frame.box(brick, [width + 0.04, 0.6, depth + 0.04], [0, 0.6, 0], 0xffffff);
  frame.box(concrete, [width + 0.4, 0.18, depth + front + 0.2], [0, 3.59, front / 2], 0xe0dcd2);
  for (let x = -width / 2 + 0.25; x <= width / 2; x += (width - 0.5) / 5) {
    frame.cylinder(plaster, [0.13, 0.15, 3.2, 10], [x, 1.9, face + front - 0.25], 0xf7f1e0, { solid: true });
  }
  for (const x of [-4.4, 0, 4.4]) door(context, frame, x, face, 0x2f6b4a);
  for (const x of [-6, -2.2, 2.2, 6]) windowAt(context, frame, x, 1.8, face, 0x2f6b4a);
  frame.cylinder(paint, [0.04, 0.05, 2.4, 6], [-width / 2 + 0.8, 4.85, face], 0x9a9a9a);
  sign(context, frame, 'प्राथमिक विद्यालय', [5.6, 0.7], [0, 4.05, face + front + 0.12], '#1d4f86');
}

export function buildBusStop(context, frame, { width, depth }) {
  const { concrete, metal, paint } = context.materials;
  frame.box(concrete, [width, 0.15, depth], [0, 0.075, 0], 0xd2cdc3, { solid: true });
  for (const x of [-width / 2 + 0.15, width / 2 - 0.15]) {
    frame.cylinder(metal, [0.05, 0.05, 2.4, 8], [x, 1.35, -depth / 2 + 0.15], IRON, { solid: true });
  }
  frame.box(context.materials.tin, [width + 0.3, 0.06, depth + 0.4], [0, 2.56, 0], 0x9fb8c4);
  frame.box(concrete, [width - 0.6, 0.1, 0.45], [0, 0.55, -depth / 2 + 0.45], 0xbdb7aa);
  for (const x of [-1.2, 1.2]) frame.box(concrete, [0.2, 0.35, 0.4], [x, 0.32, -depth / 2 + 0.45], 0xbdb7aa);
  frame.solidBox([width - 0.6, 0.6, 0.45], [0, 0.3, -depth / 2 + 0.45]);
  frame.box(paint, [width, 1.3, 0.06], [0, 1.5, -depth / 2 + 0.08], 0x9fb7a7);
  sign(context, frame, 'बस स्टॉप', [2.2, 0.45], [0, 2.25, -depth / 2 + 0.13], '#7a4a12');
}
