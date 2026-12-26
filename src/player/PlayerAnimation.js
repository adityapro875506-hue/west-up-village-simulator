import { PLAYER } from '../core/Config.js';
import { clamp, damp, lerp } from '../core/mathUtils.js';
import { HIP_HEIGHT } from './PlayerModel.js';

const LEG_LENGTH = HIP_HEIGHT;

/**
 * Procedural idle / walk / run / airborne blending. The stride phase advances with
 * distance travelled rather than time, which limits foot sliding.
 */
export class PlayerAnimation {
  constructor(joints) {
    this.joints = joints;
    this.phase = 0;
    this.time = 0;
    this.speed = 0;
    this.airTime = 0;
    this.air = 0;
  }

  update(dt, { speed, grounded }) {
    const { hips, torso, head, arms, legs } = this.joints;
    this.time += dt;
    this.speed = damp(this.speed, speed, 14, dt);
    // A short delay stops the pose flickering on steps and small bumps.
    this.airTime = grounded ? 0 : this.airTime + dt;
    this.air = damp(this.air, this.airTime > 0.12 ? 1 : 0, 12, dt);

    const moving = clamp(this.speed / 1.2, 0, 1);
    const run = clamp(
      (this.speed - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed),
      0,
      1,
    );
    const strideLength = lerp(1.45, 2.3, run); // metres per two steps
    this.phase = (this.phase + (this.speed * dt * Math.PI * 2) / strideLength) % (Math.PI * 2);

    const swingAmount = lerp(0.5, 0.85, run) * moving;
    const swing = Math.sin(this.phase) * swingAmount;
    const ground = 1 - this.air;

    hips.position.y = HIP_HEIGHT - LEG_LENGTH * (1 - Math.cos(swing)) * ground;
    torso.rotation.x = run * 0.2 + moving * 0.04;
    torso.rotation.y = swing * 0.12;
    torso.scale.y = 1 + Math.sin(this.time * 1.8) * 0.006 * (1 - moving);
    head.rotation.y = -swing * 0.1 + Math.sin(this.time * 0.45) * 0.22 * (1 - moving);

    legs.forEach((leg, index) => {
      const offset = index * Math.PI;
      const stride = Math.sin(this.phase + offset) * swingAmount;
      const lift = Math.max(0, Math.cos(this.phase + offset)) * lerp(0.75, 1.35, run) * moving;
      leg.hip.rotation.x = lerp(-stride, -0.35 - index * 0.2, this.air);
      leg.knee.rotation.x = lerp(lift + 0.03, 0.75, this.air);
    });

    arms.forEach((arm, index) => {
      const stride = Math.sin(this.phase + index * Math.PI) * swingAmount;
      const idle = Math.sin(this.time * 1.8 + index) * 0.025 * (1 - moving);
      arm.shoulder.rotation.x = lerp(stride * 0.9 + idle, -0.5, this.air);
      arm.elbow.rotation.x = -lerp(0.14 + moving * 0.12 + run * 1.0, 0.8, this.air);
    });
  }
}
