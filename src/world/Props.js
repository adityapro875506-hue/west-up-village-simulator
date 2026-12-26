// Poles and wires, handpump, tree platform, drains and the pushable objects.
import * as THREE from 'three';
import { Frame } from './Frame.js';
import { terrainHeight } from './terrainHeight.js';
import { LOOSE_PROPS, PLACES, POLES, ROADS } from './villageLayout.js';

const POLE_HEIGHT = 7.5;
const WIRE_OFFSETS = [-0.55, 0, 0.55];

export function buildPoles(context) {
  const { concrete, metal } = context.materials;
  for (const { x, z } of POLES) {
    const frame = new Frame(context, x, z);
    frame.cylinder(concrete, [0.1, 0.16, POLE_HEIGHT, 8], [0, POLE_HEIGHT / 2, 0], 0xcfcabe, { solid: true });
    frame.box(metal, [1.3, 0.08, 0.08], [0, POLE_HEIGHT - 0.2, 0], 0x55595c);
    for (const dx of WIRE_OFFSETS) frame.cylinder(metal, [0.035, 0.05, 0.14, 6], [dx, POLE_HEIGHT - 0.09, 0], 0x7fa6b8);
  }

  const points = [];
  const segments = 10;
  for (let i = 0; i + 1 < POLES.length; i += 1) {
    const from = POLES[i];
    const to = POLES[i + 1];
    for (const dx of WIRE_OFFSETS) {
      const at = (t) =>
        new THREE.Vector3(
          from.x + dx,
          POLE_HEIGHT - 0.02 - 4 * 0.45 * t * (1 - t), // sag
          from.z + (to.z - from.z) * t,
        );
      for (let s = 0; s < segments; s += 1) points.push(at(s / segments), at((s + 1) / segments));
    }
  }
  context.scene.add(
    new THREE.LineSegments(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0x1f2225 }),
    ),
  );
}

export function buildHandpump(context) {
  const { concrete, metal } = context.materials;
  const frame = new Frame(context, PLACES.handpump.x, PLACES.handpump.z, Math.PI / 2);
  const iron = 0x2f5f56;
  frame.box(concrete, [1.6, 0.14, 1.6], [0, 0.07, 0], 0xc4bfb3, { solid: true });
  frame.cylinder(metal, [0.07, 0.09, 1.05, 10], [0, 0.66, -0.2], iron, { solid: true });
  frame.cylinder(metal, [0.11, 0.11, 0.2, 10], [0, 1.28, -0.2], iron);
  frame.cylinder(metal, [0.035, 0.035, 0.42, 8], [0, 0.95, 0.02], iron, { rotation: [Math.PI / 2 - 0.25, 0, 0] });
  frame.cylinder(metal, [0.022, 0.022, 0.95, 8], [0, 1.42, -0.55], iron, { rotation: [Math.PI / 2 + 0.45, 0, 0] });
}

export function buildChabutra(context) {
  const { brick, concrete } = context.materials;
  const { x, z, radius } = PLACES.chabutra;
  const frame = new Frame(context, x, z);
  frame.cylinder(brick, [radius - 0.1, radius, 0.42, 20], [0, 0.21, 0], 0xffffff);
  frame.cylinder(concrete, [radius, radius, 0.08, 20], [0, 0.46, 0], 0xd8d3c7);
  frame.solidCylinder(radius, 0.5, [0, 0.25, 0]);
}

/** Open drains beside the lanes, interrupted where the main road crosses. */
export function buildDrains(context) {
  const { concrete, paint } = context.materials;
  const frame = new Frame(context, 0, 0);
  const main = ROADS[0];
  for (const lane of ROADS.filter((road) => road.surface === 'paving')) {
    for (const z of [lane.minZ - 0.22, lane.maxZ + 0.22]) {
      for (const [from, to] of [
        [lane.minX, main.minX],
        [main.maxX, lane.maxX],
      ]) {
        const length = to - from;
        const x = from + length / 2;
        frame.box(paint, [length, 0.02, 0.3], [x, 0.012, z], 0x3a3428, { castShadow: false });
        for (const edge of [-0.2, 0.2]) {
          frame.box(concrete, [length, 0.07, 0.1], [x, 0.035, z + edge], 0xbbb5a8, { castShadow: false });
        }
      }
    }
  }
}

function looseMesh(type, materials) {
  if (type === 'crate') {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.45, 0.45), materials.wood);
    return { mesh, shape: { halfX: 0.3, halfY: 0.225, halfZ: 0.225 }, height: 0.45, mass: 8 };
  }
  if (type === 'drum') {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.85, 14), materials.drum);
    return { mesh, shape: { radius: 0.3, halfHeight: 0.425 }, height: 0.85, mass: 18 };
  }
  // Clay water pot (matka): turned profile, centred on its middle.
  const profile = [
    [0.001, -0.22],
    [0.14, -0.2],
    [0.23, -0.06],
    [0.22, 0.05],
    [0.12, 0.15],
    [0.09, 0.19],
    [0.13, 0.22],
    [0.001, 0.215],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(profile, 16), materials.clay);
  return { mesh, shape: { radius: 0.19, halfHeight: 0.22 }, height: 0.44, mass: 4 };
}

export function buildLooseProps(context) {
  const materials = {
    clay: new THREE.MeshStandardMaterial({ color: 0x9c4f2e, roughness: 0.9 }),
    wood: new THREE.MeshStandardMaterial({ color: 0x9a7445, roughness: 0.85 }),
    drum: new THREE.MeshStandardMaterial({ color: 0x2b628f, roughness: 0.6 }),
  };
  for (const prop of LOOSE_PROPS) {
    const { mesh, shape, height, mass } = looseMesh(prop.type, materials);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    context.scene.add(mesh);
    const y = terrainHeight(prop.x, prop.z) + height / 2 + 0.02;
    context.physics.addLoose(mesh, { x: prop.x, y, z: prop.z }, shape, mass);
  }
}
