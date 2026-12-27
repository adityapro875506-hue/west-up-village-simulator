// Geometry for trees, bushes, crop clumps and grass.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createRandom } from '../../core/mathUtils.js';

export const SPECIES = {
  neem: { trunk: 0.22, fork: 2.3, crown: [2.5, 1.8, 2.5], crownY: 4.4, clusters: 44, card: 1.35, seed: 51 },
  peepal: { trunk: 0.32, fork: 2.6, crown: [3.3, 2.3, 3.3], crownY: 5.2, clusters: 58, card: 1.55, seed: 52 },
  babool: { trunk: 0.15, fork: 2.2, crown: [2.5, 0.85, 2.5], crownY: 4, clusters: 30, card: 1.25, seed: 53 },
};

const UP = new THREE.Vector3(0, 1, 0);

/** A tapered branch from `a` to `b`, with bark coordinates scaled to its length. */
function limb(a, b, from, to, sides) {
  const along = new THREE.Vector3().subVectors(b, a);
  const length = along.length();
  const geometry = new THREE.CylinderGeometry(to, from, length, sides, 1, true);
  const uv = geometry.attributes.uv;
  for (let i = 0; i < uv.count; i += 1) uv.setXY(i, uv.getX(i) * 2, uv.getY(i) * length * 0.7);
  geometry.translate(0, length / 2, 0);
  geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, along.normalize()));
  geometry.translate(a.x, a.y, a.z);
  return geometry;
}

/** A leaf card whose normals face away from the crown centre, for soft, round lighting. */
function card(width, height, position, rotation, centre, shade) {
  const geometry = new THREE.PlaneGeometry(width, height);
  geometry.applyQuaternion(new THREE.Quaternion().setFromEuler(rotation));
  geometry.translate(position.x, position.y, position.z);
  const at = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const colors = new Float32Array(at.count * 3);
  const out = new THREE.Vector3();
  for (let i = 0; i < at.count; i += 1) {
    out.fromBufferAttribute(at, i).sub(centre).normalize();
    out.y += 0.55;
    out.normalize();
    normal.setXYZ(i, out.x, out.y, out.z);
    colors.fill(shade, i * 3, i * 3 + 3);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geometry;
}

function merge(parts) {
  const merged = mergeGeometries(parts, false);
  for (const part of parts) part.dispose();
  return merged;
}

/** Points filling an ellipsoid, denser near its surface. */
function inCrown(random, [rx, ry, rz], centre, out = new THREE.Vector3()) {
  const theta = random(0, Math.PI * 2);
  const y = random(-1, 1);
  const flat = Math.sqrt(1 - y * y);
  const reach = 0.45 + 0.55 * Math.sqrt(random());
  return out.set(Math.cos(theta) * flat * rx * reach, y * ry * reach, Math.sin(theta) * flat * rz * reach).add(centre);
}

/** Returns { wood, leaves } for the near model or the lighter distant one. */
export function treeGeometry(name, detail) {
  const kind = SPECIES[name];
  const random = createRandom(kind.seed);
  const centre = new THREE.Vector3(0, kind.crownY, 0);
  const fork = new THREE.Vector3(random(-0.2, 0.2), kind.fork, random(-0.2, 0.2));
  const wood = [limb(new THREE.Vector3(), fork, kind.trunk * 1.25, kind.trunk * 0.8, detail ? 8 : 5)];
  const ends = [];
  const branches = detail ? 6 : 3;
  for (let i = 0; i < branches; i += 1) {
    const angle = (i / branches) * Math.PI * 2 + random(-0.35, 0.35);
    const tip = new THREE.Vector3(
      Math.cos(angle) * kind.crown[0] * random(0.4, 0.68),
      kind.crownY + random(-0.5, 0.7) * kind.crown[1],
      Math.sin(angle) * kind.crown[2] * random(0.4, 0.68),
    );
    wood.push(limb(fork, tip, kind.trunk * 0.55, kind.trunk * 0.22, detail ? 6 : 4));
    if (!detail) continue;
    for (let j = 0; j < 2; j += 1) {
      const end = inCrown(random, kind.crown, centre);
      end.lerp(tip, 0.35);
      wood.push(limb(tip, end, kind.trunk * 0.2, 0.025, 4));
      ends.push(end);
    }
  }

  const leaves = [];
  const count = detail ? kind.clusters : Math.round(kind.clusters * 0.3);
  const size = detail ? kind.card : kind.card * 1.85;
  for (let i = 0; i < count; i += 1) {
    const at = i < ends.length ? ends[i] : inCrown(random, kind.crown, centre);
    const shade = 0.55 + 0.45 * THREE.MathUtils.clamp((at.y - centre.y) / kind.crown[1] / 2 + 0.6, 0, 1);
    const yaw = random(0, Math.PI);
    for (let q = 0; q < (detail ? 3 : 2); q += 1) {
      const rotation = new THREE.Euler(q === 2 ? -Math.PI / 2 + random(-0.4, 0.4) : random(-0.4, 0.4), yaw + q * 1.57, random(-0.5, 0.5));
      leaves.push(card(size, size, at, rotation, centre, shade));
    }
  }
  return { wood: merge(wood), leaves: merge(leaves) };
}

/** Crossed upright cards, darker at the base. */
export function clumpGeometry(width, height, cards = 3) {
  const parts = [];
  for (let i = 0; i < cards; i += 1) {
    const geometry = new THREE.PlaneGeometry(width, height);
    geometry.translate(0, height / 2 - 0.02, 0);
    geometry.rotateY((i / cards) * Math.PI);
    const at = geometry.attributes.position;
    const normal = geometry.attributes.normal;
    const colors = new Float32Array(at.count * 3);
    for (let v = 0; v < at.count; v += 1) {
      normal.setXYZ(v, 0, 1, 0);
      colors.fill(at.getY(v) < height * 0.4 ? 0.55 : 1.08, v * 3, v * 3 + 3);
    }
    geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(geometry);
  }
  return merge(parts);
}

export function bushGeometry() {
  const random = createRandom(61);
  const centre = new THREE.Vector3(0, 0.3, 0);
  const leaves = [];
  for (let i = 0; i < 9; i += 1) {
    const at = inCrown(random, [0.55, 0.3, 0.55], new THREE.Vector3(0, 0.45, 0));
    const rotation = new THREE.Euler(random(-0.6, 0.6), random(0, Math.PI * 2), random(-0.6, 0.6));
    leaves.push(card(0.75, 0.75, at, rotation, centre, random(0.65, 1)));
  }
  return merge(leaves);
}
