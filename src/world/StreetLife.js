// What makes the village look lived in: tractor, motorcycle, car, cattle, flag,
// field fence, water tower and pond steps. All static and batched by material.
import * as THREE from 'three';
import { Frame } from './Frame.js';
import { POND, terrainHeight } from './terrainHeight.js';
import { FIELDS, PLACES } from './villageLayout.js';

const TYRE = 0x151515;
const ACROSS = { rotation: [0, 0, Math.PI / 2] };

function wheel(frame, paint, [x, y, z], radius, width, hub = 0xd8d4c8) {
  frame.cylinder(paint, [radius, radius, width, 18], [x, y, z], TYRE, ACROSS);
  frame.cylinder(paint, [radius * 0.45, radius * 0.45, width + 0.04, 12], [x, y, z], hub, ACROSS);
}

/** A red field tractor facing +z. Returns where its driver sits. */
function tractor(context, x, z, yaw) {
  const { paint, metal, glass } = context.materials;
  const frame = new Frame(context, x, z, yaw);
  const red = 0xc4231b;
  for (const side of [-1, 1]) {
    wheel(frame, paint, [side * 0.78, 0.72, -0.7], 0.72, 0.36, red);
    wheel(frame, paint, [side * 0.62, 0.38, 1.25], 0.38, 0.22, red);
    frame.box(paint, [0.42, 0.08, 1.15], [side * 0.78, 1.52, -0.7], red);
    frame.box(paint, [0.42, 0.42, 0.08], [side * 0.78, 1.32, -0.14], red, { rotation: [0.35, 0, 0] });
  }
  frame.box(metal, [0.5, 0.35, 2], [0, 0.62, 0.35], 0x34373a);
  frame.box(paint, [0.66, 0.52, 1.2], [0, 1.08, 0.85], red);
  frame.box(paint, [0.6, 0.12, 1.1], [0, 1.39, 0.83], red);
  frame.box(paint, [0.56, 0.5, 0.05], [0, 1.08, 1.47], 0x23272a);
  for (const side of [-1, 1]) frame.box(glass, [0.16, 0.14, 0.04], [side * 0.18, 1.24, 1.51], 0xfff6c8);
  frame.cylinder(metal, [0.05, 0.05, 0.9, 8], [0.24, 1.82, 0.9], 0x3a3a3a);
  frame.box(paint, [0.6, 0.45, 0.3], [0, 1.12, 0.12], red);
  frame.add(new THREE.TorusGeometry(0.2, 0.025, 6, 16), metal, [0, 1.5, -0.05], 0x222222, { rotation: [-0.9, 0, 0] });
  frame.box(paint, [0.5, 0.1, 0.4], [0, 1.02, -0.62], 0x202020);
  frame.box(paint, [0.5, 0.45, 0.08], [0, 1.27, -0.84], 0x202020);
  frame.solidBox([1.95, 1.5, 2.7], [0, 0.75, 0.2]);
  const seat = frame.toWorld([0, 0, -0.55]);
  return { x: seat.x, z: seat.z, yaw, seat: 1.07 };
}

function motorcycle(context, x, z, yaw) {
  const { paint, metal } = context.materials;
  const frame = new Frame(context, x, z, yaw);
  for (const at of [-0.62, 0.62]) {
    frame.add(new THREE.TorusGeometry(0.29, 0.065, 8, 20), paint, [0, 0.35, at], TYRE, { rotation: [0, Math.PI / 2, 0] });
    frame.cylinder(metal, [0.07, 0.07, 0.12, 8], [0, 0.35, at], 0xbfc4c6, ACROSS);
  }
  frame.box(metal, [0.14, 0.22, 0.5], [0, 0.42, 0], 0x55595c);
  frame.box(paint, [0.26, 0.2, 0.42], [0, 0.72, 0.14], 0x1c2f6e);
  frame.box(paint, [0.22, 0.09, 0.62], [0, 0.73, -0.38], 0x141414);
  for (const side of [-1, 1]) {
    frame.cylinder(metal, [0.022, 0.022, 0.72, 6], [side * 0.09, 0.64, 0.54], 0xbfc4c6, { rotation: [-0.42, 0, 0] });
  }
  frame.cylinder(metal, [0.018, 0.018, 0.62, 6], [0, 1.0, 0.4], 0x222222, ACROSS);
  frame.box(paint, [0.2, 0.18, 0.14], [0, 0.88, 0.5], 0x1c2f6e);
  frame.solidBox([0.45, 1, 1.8], [0, 0.5, 0]);
}

function car(context, x, z, yaw) {
  const { paint, glass } = context.materials;
  const frame = new Frame(context, x, z, yaw);
  const white = 0xf1f1ee;
  frame.box(paint, [1.7, 0.62, 3.9], [0, 0.7, 0], white);
  frame.box(paint, [1.6, 0.1, 1.9], [0, 1.68, -0.45], white);
  frame.box(glass, [1.56, 0.62, 2.1], [0, 1.32, -0.4], 0x26333d);
  frame.box(paint, [1.62, 0.64, 0.1], [0, 1.32, -0.4], white);
  for (const side of [-1, 1]) {
    for (const at of [-1.25, 1.25]) wheel(frame, paint, [side * 0.8, 0.36, at], 0.36, 0.24);
    frame.box(glass, [0.32, 0.14, 0.04], [side * 0.55, 0.82, 1.97], 0xfff6d8);
    frame.box(paint, [0.3, 0.14, 0.04], [side * 0.55, 0.82, -1.97], 0xa51d17);
  }
  frame.box(paint, [0.8, 0.2, 0.05], [0, 0.66, 1.97], 0x1b1b1b);
  frame.solidBox([1.8, 1.7, 3.9], [0, 0.85, 0]);
}

/** Bakes a static GLB into the batch: one colour per part, no extra draw calls. */
function animal(context, gltf, { x, z, yaw, height, color }) {
  const scene = gltf.scene;
  scene.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(scene, true);
  const scale = height / (box.max.y - box.min.y);
  const place = new Frame(context, x, z, yaw).matrix.multiply(new THREE.Matrix4().makeScale(scale, scale, scale));
  place.multiply(new THREE.Matrix4().makeTranslation(0, -box.min.y, 0));
  scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geometry = new THREE.BufferGeometry();
    geometry.setIndex(mesh.geometry.index);
    geometry.setAttribute('position', mesh.geometry.attributes.position.clone());
    geometry.setAttribute('normal', mesh.geometry.attributes.normal.clone());
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(geometry.attributes.position.count * 2, 2));
    const world = new THREE.Matrix4().multiplyMatrices(place, mesh.matrixWorld);
    const material = [].concat(mesh.material)[0];
    context.batcher.add(geometry, context.materials.paint, world, color ?? material.color);
  });
  const length = (box.max.z - box.min.z) * scale;
  new Frame(context, x, z, yaw).solidBox([0.7, height, length], [0, height / 2, 0]);
  return length;
}

function cattle(context, gltf) {
  if (!gltf) return;
  animal(context, gltf, { x: 6.2, z: 3.2, yaw: -0.5, height: 1.45, color: new THREE.Color(0x1d1b1a) });
  animal(context, gltf, { x: 7.9, z: 6.6, yaw: 2.4, height: 1.3 });
}

function flag(context) {
  const { paint, metal } = context.materials;
  const { shop } = PLACES;
  const frame = new Frame(context, shop.x, shop.z, shop.yaw);
  const x = -shop.width / 2 + 0.3;
  frame.cylinder(metal, [0.03, 0.035, 2.6, 6], [x, 4.6, -1], 0x9a9a9a);
  [0xff8a1f, 0xf6f4ee, 0x138a3e].forEach((color, i) => {
    frame.box(paint, [1.05, 0.22, 0.02], [x + 0.56, 5.75 - i * 0.22, -1], color);
  });
  frame.add(new THREE.TorusGeometry(0.075, 0.012, 4, 16), paint, [x + 0.56, 5.53, -0.98], 0x14337a);
}

function fence(context, [ax, az], [bx, bz]) {
  const { wood } = context.materials;
  const length = Math.hypot(bx - ax, bz - az);
  const yaw = Math.atan2(-(bz - az), bx - ax); // local +x runs along the fence
  const frame = new Frame(context, (ax + bx) / 2, (az + bz) / 2, yaw);
  const posts = Math.max(1, Math.round(length / 1.3));
  for (let i = 0; i <= posts; i += 1) {
    frame.cylinder(wood, [0.04, 0.05, 0.95, 6], [-length / 2 + (i * length) / posts, 0.47, 0], 0xb99a68);
  }
  for (const y of [0.42, 0.78]) frame.cylinder(wood, [0.025, 0.025, length, 5], [0, y, 0], 0xc9ab76, ACROSS);
  frame.solidBox([length, 0.9, 0.1], [0, 0.45, 0]);
}

function waterTower(context) {
  const { concrete } = context.materials;
  const { x, z } = PLACES.waterTower;
  const frame = new Frame(context, x, z);
  const pale = 0xe6e1d4;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * Math.PI * 2;
    frame.cylinder(concrete, [0.13, 0.17, 9, 8], [Math.cos(angle) * 1.6, 4.5, Math.sin(angle) * 1.6], pale, { solid: true });
  }
  for (const y of [3, 6]) {
    frame.add(new THREE.TorusGeometry(1.6, 0.08, 6, 24), concrete, [0, y, 0], pale, { rotation: [Math.PI / 2, 0, 0] });
  }
  frame.cylinder(concrete, [2.3, 1.7, 0.5, 20], [0, 9.2, 0], pale);
  frame.cylinder(concrete, [2.2, 2.2, 2.2, 20], [0, 10.55, 0], 0xf0ebdd);
  frame.cylinder(concrete, [0.3, 2.35, 0.9, 20], [0, 12.1, 0], pale);
  frame.add(new THREE.TorusGeometry(2.45, 0.05, 5, 32), concrete, [0, 9.95, 0], 0x8a8a86, { rotation: [Math.PI / 2, 0, 0] });
}

/** Brick steps down the west bank and a parapet along the far side of the pond. */
function ghat(context) {
  const { brick, concrete } = context.materials;
  const frame = new Frame(context, 0, 0);
  [8.6, 7.7, 6.8, 5.9].forEach((reach) => {
    const x = POND.x - reach;
    const y = terrainHeight(x, POND.z) + 0.06;
    frame.box(brick, [0.62, 0.3, 6], [x, y - 0.1, POND.z], 0xffffff, { castShadow: false });
    frame.box(concrete, [0.68, 0.07, 6.1], [x, y + 0.08, POND.z], 0xf2e9d5, { castShadow: false });
  });
  const z = POND.z - POND.radius - 1;
  frame.box(brick, [18, 0.8, 0.3], [POND.x, 0.4, z], 0xffffff, { solid: true });
  frame.box(concrete, [18.2, 0.1, 0.42], [POND.x, 0.85, z], 0xd6cdbb);
}

/** Returns where the tractor's driver sits. */
export function buildStreetLife(context, assets) {
  const driver = tractor(context, -1.35, 3, 0);
  motorcycle(context, 4.4, 23, -2.3);
  car(context, -1.35, -11, 0);
  cattle(context, assets.models.cow);
  flag(context);
  for (const field of FIELDS.filter((f) => f.id === 'mustard-south' || f.id === 'mustard-road')) {
    fence(context, [field.minX - 0.45, field.minZ - 0.45], [field.maxX, field.minZ - 0.45]);
    fence(context, [field.minX - 0.45, field.minZ - 0.45], [field.minX - 0.45, field.maxZ]);
  }
  waterTower(context);
  ghat(context);
  return driver;
}
