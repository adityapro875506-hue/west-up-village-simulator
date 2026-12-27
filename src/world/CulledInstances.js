// Instancing with per-cell visibility: only cells in view and within a distance range
// are copied into the instance buffers, so off-screen plants cost nothing to draw.
import * as THREE from 'three';

export class CulledInstances {
  /**
   * cells: [{ sphere, matrices: Float32Array, count }]
   * parts: [{ geometry, material, castShadow }] drawn with the same transforms
   */
  constructor(scene, cells, parts) {
    this.cells = cells;
    const capacity = cells.reduce((total, cell) => total + cell.count, 0);
    this.meshes = parts.map(({ geometry, material, castShadow = false }) => {
      const mesh = new THREE.InstancedMesh(geometry, material, Math.max(capacity, 1));
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.count = 0;
      mesh.visible = false;
      scene.add(mesh);
      return mesh;
    });
    this.test = new THREE.Sphere();
    this.signature = '';
  }

  /** `margin` keeps casters just outside the view, whose shadows still reach into it. */
  update(frustum, eye, { from = 0, to = Infinity, keep = 1, margin = 0 }) {
    const chosen = [];
    this.cells.forEach((cell, index) => {
      const distance = Math.hypot(cell.sphere.center.x - eye.x, cell.sphere.center.z - eye.z);
      if (distance < from || distance >= to) return;
      this.test.copy(cell.sphere);
      this.test.radius += margin;
      if (frustum.intersectsSphere(this.test)) chosen.push(index);
    });
    const signature = `${keep}|${chosen.join(',')}`;
    if (signature === this.signature) return;
    this.signature = signature;

    for (const mesh of this.meshes) {
      let count = 0;
      for (const index of chosen) {
        const cell = this.cells[index];
        const shown = Math.ceil(cell.count * keep);
        mesh.instanceMatrix.array.set(cell.matrices.subarray(0, shown * 16), count * 16);
        count += shown;
      }
      mesh.count = count;
      mesh.visible = count > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}

/** Groups placements {x, y, z, yaw, scale} into square cells. */
export function toCells(places, size, radius = 1) {
  const groups = new Map();
  for (const place of places) {
    const key = `${Math.floor(place.x / size)}|${Math.floor(place.z / size)}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(place);
  }
  const dummy = new THREE.Object3D();
  return [...groups.values()].map((group) => {
    const matrices = new Float32Array(group.length * 16);
    const box = new THREE.Box3();
    group.forEach(({ x, y, z, yaw = 0, scale = 1 }, i) => {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      dummy.matrix.toArray(matrices, i * 16);
      box.expandByPoint(dummy.position);
    });
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    sphere.radius += radius;
    sphere.center.y += radius * 0.5;
    return { sphere, matrices, count: group.length };
  });
}
