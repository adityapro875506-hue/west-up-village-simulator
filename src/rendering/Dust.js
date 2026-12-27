// A few motes of dust drifting around the viewer, visible against the light.
import * as THREE from 'three';
import { createRandom } from '../core/mathUtils.js';

const HALF = 14;
const MAX = 500;

export class Dust {
  constructor() {
    const random = createRandom(77);
    const positions = new Float32Array(MAX * 3);
    for (let i = 0; i < MAX; i += 1) {
      positions.set([random(-HALF, HALF), random(0.1, 5), random(-HALF, HALF)], i * 3);
    }
    this.geometry = new THREE.BufferGeometry();
    this.geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    this.material = new THREE.PointsMaterial({
      color: 0xd9c29a,
      size: 0.028,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
    });
    this.points = new THREE.Points(this.geometry, this.material);
    this.points.frustumCulled = false;
  }

  setCount(count) {
    this.geometry.setDrawRange(0, count);
    this.points.visible = count > 0;
  }

  setLight(day) {
    this.material.opacity = 0.42 * (1 - day.night * 0.85);
  }

  /** Moves the motes with the wind and keeps them in a box around the camera. */
  update(dt, around) {
    if (!dt || !this.points.visible) return;
    const attribute = this.geometry.attributes.position;
    const array = attribute.array;
    const count = this.geometry.drawRange.count;
    const wrap = (value, center) => center + ((((value - center + HALF) % (HALF * 2)) + HALF * 2) % (HALF * 2)) - HALF;
    for (let i = 0; i < count; i += 1) {
      const o = i * 3;
      array[o] = wrap(array[o] + dt * 0.35, around.x);
      array[o + 1] += dt * Math.sin(i + array[o] * 0.7) * 0.08;
      if (array[o + 1] < 0.05 || array[o + 1] > 5) array[o + 1] = 1.5;
      array[o + 2] = wrap(array[o + 2] + dt * 0.12, around.z);
    }
    attribute.needsUpdate = true;
  }

  dispose() {
    this.geometry.dispose();
    this.material.dispose();
  }
}
