// Bends a standing character into a sitting pose. Rotations are worked out in world
// space, so they do not depend on how the file oriented its bones.
import * as THREE from 'three';

function turn(bone, axis, angle) {
  const parent = bone.parent.getWorldQuaternion(new THREE.Quaternion());
  const world = bone.getWorldQuaternion(new THREE.Quaternion());
  const by = new THREE.Quaternion().setFromAxisAngle(axis, angle);
  bone.quaternion.copy(parent.invert().multiply(by).multiply(world));
  bone.updateWorldMatrix(false, true);
}

const at = (object) => object.getWorldPosition(new THREE.Vector3());

/** `seat` is the world height to sit on; `root` must already be placed and turned. */
export function sit(root, seat) {
  root.updateWorldMatrix(true, true);
  const side = new THREE.Vector3(1, 0, 0).applyQuaternion(root.getWorldQuaternion(new THREE.Quaternion()));
  let hip = null;
  for (const which of ['L', 'R']) {
    const thigh = root.getObjectByName(`UpperLeg${which}`);
    const shin = root.getObjectByName(`LowerLeg${which}`);
    const ankle = root.getObjectByName(`LowerLeg${which}_end`);
    const foot = root.getObjectByName(`Foot${which}`);
    if (!thigh || !shin || !ankle || !foot) return;
    const offset = at(foot).sub(at(ankle));
    turn(thigh, side, -Math.PI / 2);
    turn(shin, side, Math.PI / 2);
    // The feet hang from the skeleton's root, so they are moved to the new ankles.
    foot.position.copy(foot.parent.worldToLocal(at(ankle).add(offset)));
    hip = at(thigh).y;
  }
  root.position.y += seat + 0.1 - hip;
  root.updateWorldMatrix(false, true);
}
