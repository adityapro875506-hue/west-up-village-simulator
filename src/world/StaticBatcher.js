// Merges static geometry by material and map cell: few draw calls, yet cells outside
// the view can still be culled.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Gives every face the same texture scale, whatever the size of the box it came from. */
function projectWorldUVs(geometry, tileSize) {
  const { position, normal, uv } = geometry.attributes;
  for (let i = 0; i < position.count; i += 1) {
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    if (ny >= nx && ny >= nz) uv.setXY(i, x / tileSize, z / tileSize);
    else if (nx >= nz) uv.setXY(i, z / tileSize, y / tileSize);
    else uv.setXY(i, x / tileSize, y / tileSize);
  }
}

export class StaticBatcher {
  constructor(cellSize = 48) {
    this.cellSize = cellSize;
    this.buckets = new Map();
    this.color = new THREE.Color();
    this.center = new THREE.Vector3();
  }

  /** Takes ownership of `geometry`. */
  add(geometry, material, matrix, color = 0xffffff, castShadow = true) {
    const part = geometry.index ? geometry.toNonIndexed() : geometry;
    if (part !== geometry) geometry.dispose();
    part.applyMatrix4(matrix);
    if (material.userData.tileSize) projectWorldUVs(part, material.userData.tileSize);

    this.color.set(color);
    const count = part.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) this.color.toArray(colors, i * 3);
    part.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    part.computeBoundingBox();
    part.boundingBox.getCenter(this.center);
    const key = [
      material.uuid,
      castShadow,
      Math.floor(this.center.x / this.cellSize),
      Math.floor(this.center.z / this.cellSize),
    ].join('|');
    if (!this.buckets.has(key)) this.buckets.set(key, { material, castShadow, parts: [] });
    this.buckets.get(key).parts.push(part);
  }

  build(parent) {
    for (const { material, castShadow, parts } of this.buckets.values()) {
      const merged = mergeGeometries(parts, false);
      for (const part of parts) part.dispose();
      if (!merged) throw new Error(`Could not merge geometry for material ${material.name}`);
      const mesh = new THREE.Mesh(merged, material);
      mesh.castShadow = castShadow;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      parent.add(mesh);
    }
    this.buckets.clear();
  }
}
