// People of the village: men resting on the chabutra, shopkeeper and customers,
// passers-by on the road and the tractor driver.
import * as THREE from 'three';
import { createCharacter } from '../player/CharacterModel.js';
import { sit } from './sitPose.js';

const white = 0xece8dc;
const hands = 0xba9b78; // the model's skin tone, over its farm gloves
const kurta = (top, legs = white, cap = white) => ({
  Pants: legs,
  'Body:Brown': top,
  'Body:LightBlue': top,
  'Body:Beige': hands,
  'Head:Beige': cap,
});
// The player: saffron kurta, white pajama, bare-headed, brown chappals.
export const PLAYER_OUTFIT = {
  ...kurta(0xe08a2a),
  'Head:Beige': null,
  'Head:Red': null,
  Feet: 0x6b4226,
};
const OUTFITS = {
  elder: kurta(white),
  cream: kurta(0xd9c9a3),
  blue: kurta(0x3f6fa8, 0x2c3440, 0x8a6a44),
  black: kurta(0x1d1d20, 0x2f4f7a, 0x26221f),
  red: kurta(0xa23b30, 0x3a352e, 0xd9772b),
};

const CHABUTRA = { x: 7, z: -4, seat: 0.5, reach: 1.62 };
const resting = [-1.5, -0.75, 0].map((angle, i) => ({
  outfit: ['elder', 'cream', 'elder'][i],
  x: CHABUTRA.x + Math.sin(angle) * CHABUTRA.reach,
  z: CHABUTRA.z + Math.cos(angle) * CHABUTRA.reach,
  yaw: angle,
  seat: CHABUTRA.seat,
}));

const PEOPLE = [
  ...resting,
  { outfit: 'cream', x: 6.9, z: 20, y: 0.2, yaw: -Math.PI / 2 }, // shopkeeper
  { outfit: 'blue', x: 4.7, z: 19.4, yaw: Math.PI / 2 },
  { outfit: 'elder', x: -3.6, z: 19.2, yaw: -Math.PI / 2 }, // at the tea stall
  { outfit: 'black', path: [[1.7, 24], [1.7, -40]], speed: 1.05 },
  { outfit: 'red', path: [[1.9, -12], [1.9, 48]], speed: 0.9 },
  { outfit: 'blue', path: [[-30, -18.4], [28, -18.4]], speed: 1 },
];

export class Villagers {
  /** `people` comes from bakeCharacter; `driver` is where the tractor's seat is. */
  constructor({ scene, physics, people, driver }) {
    this.list = [];
    if (!people) return;
    const everyone = driver ? [...PEOPLE, { outfit: 'blue', ...driver }] : PEOPLE;
    for (const spec of everyone) {
      const model = people.spawn(OUTFITS[spec.outfit]);
      const character = createCharacter({ scene: model, animations: people.animations });
      if (!character) return;
      const { root, animation } = character;
      model.traverse((object) => {
        if (!object.isSkinnedMesh) return;
        object.computeBoundingSphere();
        object.boundingSphere.radius *= 1.4;
        object.frustumCulled = true;
      });
      const [x, z] = spec.path ? spec.path[0] : [spec.x, spec.z];
      root.position.set(x, spec.y ?? 0, z);
      root.rotation.y = spec.yaw ?? 0;
      scene.add(root);
      const seated = spec.seat !== undefined;
      if (seated) sit(root, spec.seat);
      else if (!spec.path) physics.addCylinder({ x, y: (spec.y ?? 0) + 0.85, z, radius: 0.28, halfHeight: 0.85 });
      // Start idle poses at different moments so people do not move in step.
      if (!seated) animation.update(this.list.length * 0.37, { speed: 0, grounded: true });
      this.list.push({ root, animation, seated, path: spec.path, speed: spec.speed, leg: 1 });
    }
    this.step = new THREE.Vector3();
  }

  update(dt, camera, player, range) {
    for (const person of this.list) {
      const { root, path } = person;
      let speed = 0;
      if (path) {
        const [x, z] = path[person.leg];
        this.step.set(x - root.position.x, 0, z - root.position.z);
        const left = this.step.length();
        // Stop rather than walk through the player.
        const blocked = Math.hypot(player.x - root.position.x, player.z - root.position.z) < 1.2;
        if (left < 0.2) person.leg = 1 - person.leg;
        else if (!blocked) {
          speed = person.speed;
          this.step.multiplyScalar(Math.min(speed * dt, left) / left);
          root.position.add(this.step);
          root.rotation.y = Math.atan2(this.step.x, this.step.z) || root.rotation.y;
        }
      }
      const distance = Math.hypot(camera.position.x - root.position.x, camera.position.z - root.position.z);
      root.visible = distance < range;
      if (root.visible && !person.seated) person.animation.update(dt, { speed, grounded: true });
    }
  }
}
