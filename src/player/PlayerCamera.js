import { Vector3 } from 'three';
import { CAMERA, PLAYER } from '../core/Config.js';
import { clamp, damp, wrapAngle } from '../core/mathUtils.js';

/** Probe points (right, up) that approximate a sphere around the lens. */
const PROBES = [
  [0, 0],
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Third-person orbit camera that pulls in quickly when blocked and eases back out. */
export class PlayerCamera {
  constructor(camera, physics) {
    this.camera = camera;
    this.physics = physics;
    this.pivot = new Vector3();
    this.direction = new Vector3();
    this.origin = new Vector3();
    this.right = new Vector3();
    this.up = new Vector3();
    this.targetDistance = CAMERA.distance;
    this.widen = 0;
    this.reset();
  }

  reset() {
    this.yaw = 0;
    this.pitch = CAMERA.startPitch;
    this.distance = this.targetDistance;
    this.snap = true;
  }

  applyLook(x, y) {
    this.yaw = wrapAngle(this.yaw - x);
    this.pitch = clamp(this.pitch + y, CAMERA.minPitch, CAMERA.maxPitch);
  }

  applyZoom(amount) {
    this.targetDistance = clamp(
      this.targetDistance + amount,
      CAMERA.minDistance,
      CAMERA.maxDistance,
    );
  }

  update(dt, target, speed = 0) {
    // The view opens slightly while running.
    const running = clamp((speed - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed), 0, 1);
    this.widen = damp(this.widen, running * 6, 4, dt);
    const fov = (this.camera.aspect < 1 ? 74 : 60) + this.widen;
    if (Math.abs(this.camera.fov - fov) > 0.05) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }

    const height = target.y + CAMERA.pivotHeight;
    if (this.snap) {
      this.pivot.set(target.x, height, target.z);
    } else {
      this.pivot.x = damp(this.pivot.x, target.x, 18, dt);
      this.pivot.y = damp(this.pivot.y, height, 10, dt);
      this.pivot.z = damp(this.pivot.z, target.z, 18, dt);
    }

    const flat = Math.cos(this.pitch);
    this.direction.set(
      Math.sin(this.yaw) * flat,
      Math.sin(this.pitch),
      Math.cos(this.yaw) * flat,
    );
    const free = this.freeDistance();
    this.distance = this.snap || free < this.distance ? free : damp(this.distance, free, 5, dt);
    this.snap = false;

    this.camera.position.copy(this.pivot).addScaledVector(this.direction, this.distance);
    this.camera.lookAt(this.pivot);
  }

  freeDistance() {
    const radius = CAMERA.collisionRadius;
    this.right.set(Math.cos(this.yaw), 0, -Math.sin(this.yaw));
    this.up.crossVectors(this.direction, this.right);
    let free = this.targetDistance;
    for (const [x, y] of PROBES) {
      this.origin
        .copy(this.pivot)
        .addScaledVector(this.right, x * radius)
        .addScaledVector(this.up, y * radius);
      const hit = this.physics.castRay(this.origin, this.direction, this.targetDistance + radius);
      if (hit !== null) free = Math.min(free, hit - radius);
    }
    return Math.max(free, CAMERA.closestAllowed);
  }
}
