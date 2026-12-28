// The skinned character from a GLB file, driven by its own animation clips.
import * as THREE from 'three';
import { PLAYER } from '../core/Config.js';
import { clamp, damp } from '../core/mathUtils.js';

const HEIGHT = 1.72;
const CLIPS = { idle: /idle/i, walk: /walk/i, run: /run/i, jump: /jump(?!.*(land|end))/i };
// Recolours by material name, towards everyday rural clothing.
const TINTS = [];

/** The plainest clip of a kind: "Idle" rather than "Idle_Gun_Pointing". */
const pick = (clips, pattern) =>
  clips.filter((clip) => pattern.test(clip.name)).sort((a, b) => a.name.length - b.name.length)[0];

class ClipAnimation {
  constructor(mixer, clips) {
    this.mixer = mixer;
    this.actions = {};
    this.weights = {};
    for (const [name, clip] of Object.entries(clips)) {
      if (!clip) continue;
      const action = mixer.clipAction(clip).play();
      this.weights[name] = name === 'idle' ? 1 : 0;
      action.setEffectiveWeight(this.weights[name]);
      this.actions[name] = action;
    }
    if (this.actions.jump) {
      this.actions.jump.setLoop(THREE.LoopOnce, 1);
      this.actions.jump.clampWhenFinished = true;
    }
    this.speed = 0;
    this.airTime = 0;
  }

  update(dt, { speed, grounded }) {
    const { actions, weights } = this;
    this.speed = damp(this.speed, speed, 12, dt);
    // A short delay stops the pose flickering on steps and small bumps.
    this.airTime = grounded ? 0 : this.airTime + dt;
    const air = actions.jump && this.airTime > 0.12 ? 1 : 0;
    const moving = clamp(this.speed / 1.1, 0, 1);
    const run = actions.run
      ? clamp((this.speed - PLAYER.walkSpeed) / (PLAYER.runSpeed - PLAYER.walkSpeed), 0, 1)
      : 0;
    const target = {
      idle: (1 - moving) * (1 - air),
      walk: moving * (1 - run) * (1 - air),
      run: moving * run * (1 - air),
      jump: air,
    };
    if (air && weights.jump < 0.05) actions.jump.reset().play();
    for (const [name, action] of Object.entries(actions)) {
      weights[name] = damp(weights[name], target[name], 11, dt);
      action.setEffectiveWeight(weights[name]);
    }
    // Stride rate follows ground speed, which limits foot sliding.
    actions.walk.setEffectiveTimeScale(clamp(this.speed / 1.75, 0.6, 1.8));
    actions.run?.setEffectiveTimeScale(clamp(this.speed / 4.4, 0.8, 1.35));
    this.mixer.update(dt);
  }
}

/** Returns { root, animation }, or null when the file lacks the clips the game needs. */
export function createCharacter(gltf) {
  const clips = Object.fromEntries(
    Object.entries(CLIPS).map(([name, pattern]) => [name, pick(gltf.animations, pattern)]),
  );
  if (!clips.idle || !clips.walk) return null;

  const model = gltf.scene;
  const mixer = new THREE.AnimationMixer(model);
  const animation = new ClipAnimation(mixer, clips);
  mixer.update(0); // pose the skeleton before measuring it
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model, true);
  const scale = HEIGHT / (box.max.y - box.min.y);
  model.scale.multiplyScalar(scale);
  model.position.y -= box.min.y * scale;

  model.traverse((object) => {
    if (!object.isMesh) return;
    object.castShadow = true;
    object.receiveShadow = true;
    object.frustumCulled = false; // skinned bounds do not follow the animation
    for (const material of [].concat(object.material)) {
      const tint = TINTS.find(([pattern]) => pattern.test(material.name));
      if (tint) material.color.setHex(tint[1]);
    }
  });
  const root = new THREE.Group();
  root.add(model);
  return { root, animation };
}
