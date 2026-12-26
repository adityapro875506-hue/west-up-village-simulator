// Instanced trees and winter crops (flowering mustard, young wheat, standing sugarcane).
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';
import { terrainHeight } from './terrainHeight.js';
import { createTrees, FIELDS } from './villageLayout.js';

const CROPS = {
  mustard: { spacing: 0.8, seed: 21 },
  wheat: { spacing: 0.75, seed: 22 },
  sugarcane: { spacing: 1.0, seed: 23 },
};

/**
 * Collects coloured triangles. Each is emitted with both windings and an upward normal,
 * so leaves are lit softly and evenly from either side.
 */
function foliageGeometry(build) {
  const positions = [];
  const normals = [];
  const colors = [];
  const color = new THREE.Color();
  const triangle = (a, b, c, hex) => {
    color.set(hex);
    for (const point of [a, b, c, a, c, b]) {
      positions.push(...point);
      normals.push(0, 1, 0);
      colors.push(color.r, color.g, color.b);
    }
  };
  build(triangle);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return geometry;
}

function blade(triangle, x, z, height, width, lean, angle, color) {
  const dx = Math.cos(angle);
  const dz = Math.sin(angle);
  triangle(
    [x - dz * width, 0, z + dx * width],
    [x + dz * width, 0, z - dx * width],
    [x + dx * lean, height, z + dz * lean],
    color,
  );
}

function cropGeometry(crop) {
  const random = createRandom(CROPS[crop].seed);
  return foliageGeometry((triangle) => {
    if (crop === 'mustard') {
      for (let i = 0; i < 6; i += 1) {
        const x = random(-0.3, 0.3);
        const z = random(-0.3, 0.3);
        const height = random(0.6, 0.92);
        const angle = random(0, Math.PI * 2);
        blade(triangle, x, z, height, 0.022, 0.08, angle, 0x6d8a2f);
        blade(triangle, x, z, height * 0.45, 0.06, 0.2, angle + 2.2, 0x5f8032);
        const tx = x + Math.cos(angle) * 0.08;
        const tz = z + Math.sin(angle) * 0.08;
        const r = 0.09;
        triangle([tx - r, height, tz], [tx, height + 0.07, tz + r], [tx + r, height, tz], 0xf1c915);
        triangle([tx - r, height, tz], [tx + r, height, tz], [tx, height + 0.04, tz - r], 0xe5b80e);
      }
    } else if (crop === 'wheat') {
      for (let i = 0; i < 14; i += 1) {
        const color = i % 3 === 0 ? 0x8fae45 : 0x6f9a38;
        blade(triangle, random(-0.34, 0.34), random(-0.34, 0.34), random(0.25, 0.46), 0.022, random(0.04, 0.16), random(0, Math.PI * 2), color);
      }
    } else {
      for (let i = 0; i < 4; i += 1) {
        const x = random(-0.3, 0.3);
        const z = random(-0.3, 0.3);
        const height = random(1.9, 2.5);
        blade(triangle, x, z, height, 0.035, 0.1, random(0, Math.PI * 2), 0x9a8b4a);
        for (let leaf = 0; leaf < 3; leaf += 1) {
          blade(triangle, x, z, height * random(0.6, 1.05), 0.04, random(0.35, 0.65), random(0, Math.PI * 2), leaf ? 0x5e8a2d : 0x7d9c38);
        }
      }
    }
  });
}

function buildCrops(scene) {
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const geometries = {};
  const meshes = [];
  const dummy = new THREE.Object3D();

  FIELDS.forEach((field, index) => {
    const random = createRandom(100 + index);
    const { spacing } = CROPS[field.crop];
    const places = [];
    for (let x = field.minX + spacing / 2; x < field.maxX; x += spacing) {
      for (let z = field.minZ + spacing / 2; z < field.maxZ; z += spacing) {
        places.push([x + random(-0.18, 0.18), z + random(-0.18, 0.18)]);
      }
    }
    // Shuffled, so that drawing fewer instances thins the field evenly.
    for (let i = places.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random(0, i + 1));
      [places[i], places[j]] = [places[j], places[i]];
    }

    geometries[field.crop] ??= cropGeometry(field.crop);
    const mesh = new THREE.InstancedMesh(geometries[field.crop], material, places.length);
    places.forEach(([x, z], i) => {
      dummy.position.set(x, terrainHeight(x, z), z);
      dummy.rotation.set(0, random(0, Math.PI * 2), 0);
      dummy.scale.setScalar(random(0.82, 1.15));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.computeBoundingSphere();
    scene.add(mesh);
    meshes.push({ mesh, total: places.length });
  });
  return meshes;
}

/** Raised earth edges (med) around each field. */
function buildBunds({ batcher, materials }) {
  const matrix = new THREE.Matrix4();
  const add = (width, depth, x, z) => {
    matrix.makeTranslation(x, terrainHeight(x, z) + 0.06, z);
    batcher.add(new THREE.BoxGeometry(width, 0.16, depth), materials.ground, matrix, 0x9a7a52, false);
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

function buildTrees({ scene, physics }) {
  const trees = createTrees();
  const random = createRandom(31);
  const blobs = 6;
  const trunkGeometry = new THREE.CylinderGeometry(0.17, 0.27, 2.8, 7);
  trunkGeometry.translate(0, 1.4, 0);
  const trunks = new THREE.InstancedMesh(
    trunkGeometry,
    new THREE.MeshStandardMaterial({ color: 0x6a5039, roughness: 1 }),
    trees.length,
  );
  const crowns = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 1),
    new THREE.MeshStandardMaterial({ roughness: 1, flatShading: true }),
    trees.length * blobs,
  );
  const dummy = new THREE.Object3D();
  const color = new THREE.Color();

  trees.forEach((tree, index) => {
    const ground = terrainHeight(tree.x, tree.z);
    dummy.position.set(tree.x, ground, tree.z);
    dummy.rotation.set(0, random(0, Math.PI * 2), 0);
    dummy.scale.setScalar(tree.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);

    const hue = random(0.21, 0.3);
    for (let i = 0; i < blobs; i += 1) {
      const angle = (i / (blobs - 1)) * Math.PI * 2 + random(-0.4, 0.4);
      const reach = i === blobs - 1 ? 0 : random(0.7, 1.25);
      dummy.position.set(
        tree.x + Math.cos(angle) * reach * tree.scale,
        ground + (i === blobs - 1 ? 4.3 : random(2.9, 3.8)) * tree.scale,
        tree.z + Math.sin(angle) * reach * tree.scale,
      );
      dummy.rotation.set(random(0, 3), random(0, 3), random(0, 3));
      dummy.scale.set(random(0.9, 1.35), random(0.65, 0.95), random(0.9, 1.35)).multiplyScalar(tree.scale);
      dummy.updateMatrix();
      crowns.setMatrixAt(index * blobs + i, dummy.matrix);
      crowns.setColorAt(index * blobs + i, color.setHSL(hue, random(0.34, 0.5), random(0.2, 0.3)));
    }

    if (tree.solid) {
      physics.addCylinder({
        x: tree.x,
        y: ground + 1.4,
        z: tree.z,
        halfHeight: 1.4,
        radius: 0.25 * tree.scale,
      });
    }
  });

  for (const mesh of [trunks, crowns]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.computeBoundingSphere();
    scene.add(mesh);
  }
}

export function buildVegetation(context) {
  buildTrees(context);
  buildBunds(context);
  const crops = buildCrops(context.scene);
  return {
    setDensity(density) {
      for (const { mesh, total } of crops) mesh.count = Math.round(total * density);
    },
  };
}
