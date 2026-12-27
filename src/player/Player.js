import { Vector3 } from 'three';
import { lerpAngle } from '../core/mathUtils.js';
import { createCharacter } from './CharacterModel.js';
import { PlayerAnimation } from './PlayerAnimation.js';
import { PlayerController } from './PlayerController.js';
import { createPlayerModel } from './PlayerModel.js';

export class Player {
  constructor({ scene, physics, spawn, gltf }) {
    // The built-in jointed figure stands in when the character file is unavailable.
    this.model = (gltf && createCharacter(gltf)) || createPlayerModel();
    this.animation = this.model.animation ?? new PlayerAnimation(this.model.joints);
    this.controller = new PlayerController(physics, spawn);
    this.position = new Vector3().copy(this.controller.position); // interpolated feet
    scene.add(this.model.root);
  }

  update(dt, input, cameraYaw) {
    this.controller.update(dt, input, cameraYaw);
  }

  /** dt is 0 while paused, which freezes the animation. */
  render(dt, alpha) {
    const { controller } = this;
    this.position.lerpVectors(controller.previousPosition, controller.position, alpha);
    this.model.root.position.copy(this.position);
    this.model.root.rotation.y = lerpAngle(
      controller.previousHeading,
      controller.motion.heading,
      alpha,
    );
    this.animation.update(dt, { speed: controller.speed, grounded: controller.grounded });
  }

  respawn() {
    this.controller.respawn();
    this.position.copy(this.controller.position);
  }

  setVisible(visible) {
    this.model.root.visible = visible;
  }
}
