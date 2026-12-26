import { clamp, dampAngle } from '../core/mathUtils.js';

/** Turns stick input into a world direction for a camera looking along the given yaw. */
export function cameraRelative(moveX, moveY, cameraYaw, out = { x: 0, z: 0 }) {
  const sin = Math.sin(cameraYaw);
  const cos = Math.cos(cameraYaw);
  out.x = cos * moveX - sin * moveY;
  out.z = -sin * moveX - cos * moveY;
  return out;
}

/**
 * Velocity, facing and jump timing for the player. Pure maths: collision is resolved
 * afterwards by the physics character controller, which reports `grounded`.
 */
export class PlayerMotion {
  constructor(settings, gravity) {
    this.settings = settings;
    this.gravity = gravity;
    this.direction = { x: 0, z: 0 };
    this.velocity = { x: 0, y: 0, z: 0 };
    this.reset();
  }

  reset() {
    this.velocity.x = 0;
    this.velocity.y = 0;
    this.velocity.z = 0;
    this.heading = Math.PI; // facing -Z
    this.coyote = 0;
    this.jumpBuffer = 0;
  }

  step(dt, { moveX, moveY, running, jumpPressed, cameraYaw, grounded }) {
    const s = this.settings;
    const magnitude = clamp(Math.hypot(moveX, moveY), 0, 1);
    const direction = cameraRelative(moveX, moveY, cameraYaw, this.direction);
    const topSpeed = running ? s.runSpeed : s.walkSpeed;

    let rate = magnitude > 0.01 ? s.acceleration : s.deceleration;
    if (!grounded) rate *= s.airControl;
    const deltaX = direction.x * topSpeed - this.velocity.x;
    const deltaZ = direction.z * topSpeed - this.velocity.z;
    const difference = Math.hypot(deltaX, deltaZ);
    const change = Math.min(1, (rate * dt) / (difference || 1));
    this.velocity.x += deltaX * change;
    this.velocity.z += deltaZ * change;

    this.coyote = grounded ? s.coyoteTime : Math.max(0, this.coyote - dt);
    this.jumpBuffer = jumpPressed ? s.jumpBufferTime : Math.max(0, this.jumpBuffer - dt);

    let jumped = false;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.velocity.y = s.jumpSpeed;
      this.jumpBuffer = 0;
      this.coyote = 0;
      jumped = true;
    } else if (grounded && this.velocity.y <= 0) {
      this.velocity.y = -1; // small downward push keeps ground contact
    } else {
      this.velocity.y = Math.max(this.velocity.y + this.gravity * dt, -s.maxFallSpeed);
    }

    if (magnitude > 0.05) {
      const target = Math.atan2(direction.x, direction.z);
      this.heading = dampAngle(this.heading, target, s.turnRate, dt);
    }
    return jumped;
  }
}
