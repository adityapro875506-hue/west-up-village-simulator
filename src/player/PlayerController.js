import { Vector3 } from 'three';
import { PHYSICS, PLAYER } from '../core/Config.js';
import { terrainHeight } from '../world/terrainHeight.js';
import { PlayerMotion } from './playerMotion.js';

const CENTER_HEIGHT = PLAYER.halfHeight + PLAYER.radius;
const toRadians = (degrees) => (degrees * Math.PI) / 180;

/** Kinematic capsule driven by Rapier's character controller. */
export class PlayerController {
  constructor(physics, spawn) {
    const { RAPIER, world } = physics;
    this.RAPIER = RAPIER;
    this.spawn = {
      x: spawn.x,
      y: terrainHeight(spawn.x, spawn.z) + CENTER_HEIGHT + 0.1,
      z: spawn.z,
    };

    this.body = world.createRigidBody(
      RAPIER.RigidBodyDesc.kinematicPositionBased().setTranslation(
        this.spawn.x,
        this.spawn.y,
        this.spawn.z,
      ),
    );
    this.collider = world.createCollider(
      RAPIER.ColliderDesc.capsule(PLAYER.halfHeight, PLAYER.radius),
      this.body,
    );

    const controller = world.createCharacterController(PLAYER.controllerOffset);
    controller.setUp({ x: 0, y: 1, z: 0 });
    controller.enableAutostep(PLAYER.stepHeight, 0.15, false);
    controller.enableSnapToGround(PLAYER.snapDistance);
    controller.setMaxSlopeClimbAngle(toRadians(PLAYER.maxClimbDegrees));
    controller.setMinSlopeSlideAngle(toRadians(PLAYER.minSlideDegrees));
    controller.setApplyImpulsesToDynamicBodies(true);
    controller.setCharacterMass(PLAYER.mass);
    this.controller = controller;

    this.motion = new PlayerMotion(PLAYER, PHYSICS.gravity);
    this.move = { x: 0, y: 0 };
    this.desired = { x: 0, y: 0, z: 0 };
    this.grounded = false;
    this.speed = 0;
    this.position = new Vector3(); // feet
    this.previousPosition = new Vector3();
    this.previousHeading = this.motion.heading;
    this.respawn();
  }

  respawn() {
    this.body.setTranslation(this.spawn, true);
    this.body.setNextKinematicTranslation(this.spawn);
    this.motion.reset();
    this.speed = 0;
    this.grounded = false;
    this.position.set(this.spawn.x, this.spawn.y - CENTER_HEIGHT, this.spawn.z);
    this.previousPosition.copy(this.position);
    this.previousHeading = this.motion.heading;
  }

  /** Call once per fixed step, before the physics world steps. */
  update(dt, input, cameraYaw) {
    this.previousPosition.copy(this.position);
    this.previousHeading = this.motion.heading;

    input.getMove(this.move);
    this.motion.step(dt, {
      moveX: this.move.x,
      moveY: this.move.y,
      running: input.running,
      jumpPressed: input.consumeJump(),
      cameraYaw,
      grounded: this.grounded,
    });

    const { velocity } = this.motion;
    this.desired.x = velocity.x * dt;
    this.desired.y = velocity.y * dt;
    this.desired.z = velocity.z * dt;
    this.controller.computeColliderMovement(
      this.collider,
      this.desired,
      this.RAPIER.QueryFilterFlags.EXCLUDE_SENSORS,
    );
    const moved = this.controller.computedMovement();
    this.grounded = this.controller.computedGrounded();
    if (this.desired.y > 0 && moved.y < this.desired.y * 0.5) velocity.y = 0; // hit something above

    const current = this.body.translation();
    const next = { x: current.x + moved.x, y: current.y + moved.y, z: current.z + moved.z };
    this.body.setNextKinematicTranslation(next);
    this.speed = Math.hypot(moved.x, moved.z) / dt;
    this.position.set(next.x, next.y - CENTER_HEIGHT - PLAYER.controllerOffset, next.z);

    if (next.y < -20) this.respawn();
  }
}
