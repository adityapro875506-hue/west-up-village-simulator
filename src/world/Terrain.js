import * as THREE from 'three';
import { createRandom, smoothstep } from '../core/mathUtils.js';
import { POND, TERRAIN, terrainHeight } from './terrainHeight.js';
import { FIELDS, WORLD } from './villageLayout.js';

const DIRT = new THREE.Color(0xb3936a);
const GRASS = new THREE.Color(0x81904b);
const SOIL = new THREE.Color(0x7b5b3b);
const MUD = new THREE.Color(0x5c4a34);

function groundColor(x, z, random, out) {
  const grassy = smoothstep(30, 56, Math.max(Math.abs(x) * 0.9, Math.abs(z)));
  const patch = Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.sin(z * 0.19);
  out.copy(DIRT).lerp(GRASS, Math.min(1, grassy + Math.max(0, patch - 0.45)));
  if (FIELDS.some((f) => x >= f.minX && x <= f.maxX && z >= f.minZ && z <= f.maxZ)) out.copy(SOIL);
  if (Math.hypot(x - POND.x, z - POND.z) < POND.radius + 0.8) out.copy(MUD);
  return out.multiplyScalar(random(0.92, 1.06));
}

export function buildTerrain({ scene, physics, materials }) {
  const geometry = new THREE.PlaneGeometry(
    TERRAIN.size,
    TERRAIN.size,
    TERRAIN.segments,
    TERRAIN.segments,
  );
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(position.count * 3);
  const color = new THREE.Color();
  const random = createRandom(3);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, terrainHeight(x, z));
    groundColor(x, z, random, color).toArray(colors, i * 3);
    uv.setXY(i, x / 4, z / 4);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, materials.ground);
  mesh.receiveShadow = true;
  scene.add(mesh);
  // The collider uses the very same triangles, so feet and ground always agree.
  physics.addTrimesh(new Float32Array(position.array), new Uint32Array(geometry.index.array));

  const water = new THREE.Mesh(
    new THREE.CircleGeometry(POND.radius, 40),
    new THREE.MeshStandardMaterial({
      color: 0x35594e,
      roughness: 0.12,
      metalness: 0.2,
      transparent: true,
      opacity: 0.86,
    }),
  );
  water.rotation.x = -Math.PI / 2;
  water.position.set(POND.x, POND.waterLevel, POND.z);
  scene.add(water);

  const edge = WORLD.halfSize;
  for (const side of [-1, 1]) {
    physics.addBoundary({ x: side * (edge + 0.5), y: 5, z: 0, halfX: 0.5, halfY: 6, halfZ: edge + 1 });
    physics.addBoundary({ x: 0, y: 5, z: side * (edge + 0.5), halfX: edge + 1, halfY: 6, halfZ: 0.5 });
  }
}
