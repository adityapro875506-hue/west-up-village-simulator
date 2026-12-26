import * as THREE from 'three';

/**
 * A local coordinate system (position + yaw) for building things. +Z is the front.
 * Each call adds batched visuals and, when asked, a matching static collider.
 */
export class Frame {
  constructor({ batcher, physics }, x, z, yaw = 0, y = 0) {
    this.batcher = batcher;
    this.physics = physics;
    this.yaw = yaw;
    this.matrix = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, y, z);
  }

  add(geometry, material, position, color, { rotation = [0, 0, 0], castShadow = true } = {}) {
    const local = new THREE.Matrix4().compose(
      new THREE.Vector3(...position),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(...rotation)),
      new THREE.Vector3(1, 1, 1),
    );
    this.batcher.add(
      geometry,
      material,
      new THREE.Matrix4().multiplyMatrices(this.matrix, local),
      color,
      castShadow,
    );
  }

  box(material, size, position, color, options = {}) {
    this.add(new THREE.BoxGeometry(...size), material, position, color, options);
    if (options.solid) this.solidBox(size, position);
  }

  cylinder(material, [top, bottom, height, segments = 10], position, color, options = {}) {
    const geometry = new THREE.CylinderGeometry(top, bottom, height, segments);
    this.add(geometry, material, position, color, options);
    if (options.solid) this.solidCylinder(Math.max(top, bottom), height, position);
  }

  sphere(material, radius, position, color) {
    this.add(new THREE.SphereGeometry(radius, 12, 8), material, position, color);
  }

  toWorld(position) {
    return new THREE.Vector3(...position).applyMatrix4(this.matrix);
  }

  solidBox([width, height, depth], position) {
    const world = this.toWorld(position);
    this.physics.addBox({
      x: world.x,
      y: world.y,
      z: world.z,
      halfX: width / 2,
      halfY: height / 2,
      halfZ: depth / 2,
      yaw: this.yaw,
    });
  }

  solidCylinder(radius, height, position) {
    const world = this.toWorld(position);
    this.physics.addCylinder({
      x: world.x,
      y: world.y,
      z: world.z,
      radius,
      halfHeight: height / 2,
    });
  }
}
