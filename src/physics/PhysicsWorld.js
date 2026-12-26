import RAPIER from '@dimforge/rapier3d-compat';
import { Quaternion, Vector3 } from 'three';

const yawRotation = (yaw) => ({ x: 0, y: Math.sin(yaw / 2), z: 0, w: Math.cos(yaw / 2) });

export class PhysicsWorld {
  static async create(options) {
    await RAPIER.init();
    return new PhysicsWorld(options);
  }

  constructor({ gravity, fixedStep }) {
    this.RAPIER = RAPIER;
    this.world = new RAPIER.World({ x: 0, y: gravity, z: 0 });
    this.world.timestep = fixedStep;
    this.loose = [];
    this.cameraIgnored = new Set();
    this.ray = new RAPIER.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 1 });
    this.cameraFilter = (collider) => !this.cameraIgnored.has(collider.handle);
  }

  addBox({ x, y, z, halfX, halfY, halfZ, yaw = 0 }) {
    const description = RAPIER.ColliderDesc.cuboid(halfX, halfY, halfZ)
      .setTranslation(x, y, z)
      .setRotation(yawRotation(yaw));
    return this.world.createCollider(description);
  }

  addCylinder({ x, y, z, halfHeight, radius }) {
    const description = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(x, y, z);
    return this.world.createCollider(description);
  }

  addTrimesh(vertices, indices) {
    const flags = RAPIER.TriMeshFlags?.FIX_INTERNAL_EDGES;
    return this.world.createCollider(RAPIER.ColliderDesc.trimesh(vertices, indices, flags));
  }

  /** An invisible wall that the camera is allowed to pass. */
  addBoundary(box) {
    this.cameraIgnored.add(this.addBox(box).handle);
  }

  /** A pushable object. `shape` is { radius, halfHeight } or { halfX, halfY, halfZ }. */
  addLoose(mesh, position, shape, mass) {
    const body = this.world.createRigidBody(
      RAPIER.RigidBodyDesc.dynamic()
        .setTranslation(position.x, position.y, position.z)
        .setLinearDamping(0.4)
        .setAngularDamping(0.8),
    );
    const description =
      shape.radius !== undefined
        ? RAPIER.ColliderDesc.cylinder(shape.halfHeight, shape.radius)
        : RAPIER.ColliderDesc.cuboid(shape.halfX, shape.halfY, shape.halfZ);
    this.world.createCollider(
      description.setMass(mass).setFriction(0.8).setRestitution(0.05),
      body,
    );

    const start = new Vector3(position.x, position.y, position.z);
    mesh.position.copy(start);
    this.loose.push({
      mesh,
      body,
      previousPosition: start.clone(),
      position: start.clone(),
      previousRotation: new Quaternion(),
      rotation: new Quaternion(),
    });
  }

  step() {
    for (const item of this.loose) {
      item.previousPosition.copy(item.position);
      item.previousRotation.copy(item.rotation);
    }
    this.world.step();
    for (const item of this.loose) {
      const t = item.body.translation();
      const r = item.body.rotation();
      item.position.set(t.x, t.y, t.z);
      item.rotation.set(r.x, r.y, r.z, r.w);
    }
  }

  syncMeshes(alpha) {
    for (const item of this.loose) {
      item.mesh.position.lerpVectors(item.previousPosition, item.position, alpha);
      item.mesh.quaternion.slerpQuaternions(item.previousRotation, item.rotation, alpha);
    }
  }

  /** Distance to the first fixed collider along a unit direction, or null. */
  castRay(origin, direction, maxDistance) {
    this.ray.origin.x = origin.x;
    this.ray.origin.y = origin.y;
    this.ray.origin.z = origin.z;
    this.ray.dir.x = direction.x;
    this.ray.dir.y = direction.y;
    this.ray.dir.z = direction.z;
    const { QueryFilterFlags } = RAPIER;
    const flags =
      QueryFilterFlags.EXCLUDE_DYNAMIC |
      QueryFilterFlags.EXCLUDE_KINEMATIC |
      QueryFilterFlags.EXCLUDE_SENSORS;
    const hit = this.world.castRay(
      this.ray,
      maxDistance,
      true,
      flags,
      undefined,
      undefined,
      undefined,
      this.cameraFilter,
    );
    return hit ? (hit.timeOfImpact ?? hit.toi) : null;
  }

  stats() {
    return { bodies: this.world.bodies.len(), colliders: this.world.colliders.len() };
  }

  dispose() {
    this.world.free();
  }
}
