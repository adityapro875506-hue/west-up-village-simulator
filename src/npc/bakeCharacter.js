// Merges a skinned character's parts into one mesh with vertex colours, so each person
// costs one draw call and every villager can wear different colours.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';

const PART = /Feet|Pants|Body|Head/i;
const SHARED = ['position', 'normal', 'skinIndex', 'skinWeight'];
// The farm gloves are the outermost vertices of the arms (T-pose, model units).
const GLOVE_X = 0.0055;
const SKIN = 0xba9b78;

/** Palette keys are "Part:Material" (e.g. "Body:Brown") or just "Part"; null hides that piece. */
function paint(geometry, ranges, palette) {
  const colors = new Float32Array(geometry.attributes.position.count * 3);
  const color = new THREE.Color();
  for (const range of ranges) {
    const override = palette[range.key] ?? palette[range.key.split(':')[0]];
    if (override === undefined || override === null) color.copy(range.color);
    else color.setHex(override);
    for (let i = range.start; i < range.start + range.count; i += 1) color.toArray(colors, i * 3);
  }
  color.setHex(SKIN);
  const { position } = geometry.attributes;
  for (const range of ranges) {
    if (range.key !== 'Body:Brown') continue;
    for (let i = range.start; i < range.start + range.count; i += 1) {
      if (Math.abs(position.getX(i)) > GLOVE_X) color.toArray(colors, i * 3);
    }
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
}

/** Drops the triangles of pieces the palette sets to null (e.g. the hat). */
function hide(geometry, ranges, palette) {
  const hidden = ranges.filter((range) => palette[range.key] === null);
  if (!hidden.length) return;
  const index = Array.from(geometry.index.array);
  const kept = [];
  for (let i = 0; i < index.length; i += 3) {
    const vertex = index[i];
    if (!hidden.some((r) => vertex >= r.start && vertex < r.start + r.count)) {
      kept.push(index[i], index[i + 1], index[i + 2]);
    }
  }
  geometry.setIndex(kept);
}

/** Returns { animations, spawn(palette) }, or null when the parts cannot be merged. */
export function bakeCharacter(gltf) {
  const { scene, animations } = gltf;
  scene.updateMatrixWorld(true);
  const parts = [];
  scene.traverse((object) => object.isSkinnedMesh && parts.push(object));
  if (!parts.length) return null;

  const ranges = [];
  let start = 0;
  const geometries = parts.map((mesh) => {
    const geometry = new THREE.BufferGeometry();
    for (const name of SHARED) geometry.setAttribute(name, mesh.geometry.attributes[name]);
    geometry.setIndex(mesh.geometry.index);
    const part = `${mesh.parent.name} ${mesh.name}`.match(PART)?.[0] ?? '';
    const { count } = mesh.geometry.attributes.position;
    ranges.push({ key: `${part}:${mesh.material.name}`, start, count, color: mesh.material.color });
    start += count;
    return geometry;
  });
  const merged = mergeGeometries(geometries, false);
  if (!merged) return null;

  const [first] = parts;
  const body = new THREE.SkinnedMesh(merged, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }));
  new THREE.Matrix4()
    .copy(scene.matrixWorld)
    .invert()
    .multiply(first.matrixWorld)
    .decompose(body.position, body.quaternion, body.scale);
  scene.add(body);
  body.updateMatrixWorld(true);
  body.bind(first.skeleton, first.bindMatrix);
  for (const mesh of parts) mesh.removeFromParent();
  paint(merged, ranges, {});

  return {
    animations,
    spawn(palette = {}) {
      const model = clone(scene);
      model.traverse((object) => {
        if (!object.isSkinnedMesh) return;
        object.geometry = object.geometry.clone();
        paint(object.geometry, ranges, palette);
        hide(object.geometry, ranges, palette);
      });
      return model;
    },
  };
}
