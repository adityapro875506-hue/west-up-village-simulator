import * as THREE from 'three';

export const HIP_HEIGHT = 0.93;

/**
 * Jointed figure in kurta, pyjama, gamcha and sandals, about 1.72 m tall, facing +Z.
 * A stand-in until a skinned GLB character replaces it (see DEVELOPMENT_ROADMAP.md).
 */
export function createPlayerModel() {
  const material = (color, roughness = 0.85) =>
    new THREE.MeshStandardMaterial({ color, roughness });
  const skin = material(0x9a6a47, 0.7);
  const kurta = material(0xe6dfcd);
  const pyjama = material(0x3e4a62);
  const gamcha = material(0xa63d2a);
  const hair = material(0x17120f, 0.95);
  const sandal = material(0x4a2f1c);

  const mesh = (parent, geometry, surface, x, y, z) => {
    const part = new THREE.Mesh(geometry, surface);
    part.position.set(x, y, z);
    part.castShadow = true;
    parent.add(part);
    return part;
  };
  const joint = (parent, x, y, z) => {
    const group = new THREE.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  };
  const capsule = (radius, length) => new THREE.CapsuleGeometry(radius, length, 4, 10);

  const root = new THREE.Group();
  const hips = joint(root, 0, HIP_HEIGHT, 0);
  const torso = joint(hips, 0, 0, 0);
  mesh(torso, capsule(0.17, 0.3), kurta, 0, 0.3, 0).scale.z = 0.72;
  mesh(torso, new THREE.CylinderGeometry(0.17, 0.21, 0.34, 12), kurta, 0, -0.02, 0).scale.z = 0.72;
  mesh(torso, new THREE.BoxGeometry(0.09, 0.52, 0.03), gamcha, -0.12, 0.3, 0.125);
  mesh(torso, new THREE.BoxGeometry(0.09, 0.44, 0.03), gamcha, -0.12, 0.34, -0.125);
  mesh(torso, new THREE.BoxGeometry(0.11, 0.035, 0.26), gamcha, -0.12, 0.58, 0);

  mesh(torso, new THREE.CylinderGeometry(0.052, 0.058, 0.1, 10), skin, 0, 0.62, 0);
  const head = joint(torso, 0, 0.73, 0);
  mesh(head, new THREE.SphereGeometry(0.115, 18, 14), skin, 0, 0, 0).scale.y = 1.12;
  mesh(
    head,
    new THREE.SphereGeometry(0.124, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52),
    hair,
    0,
    0.012,
    -0.01,
  ).rotation.x = -0.35;
  mesh(head, new THREE.BoxGeometry(0.075, 0.016, 0.02), hair, 0, -0.04, 0.108);
  for (const side of [-1, 1]) {
    mesh(head, new THREE.SphereGeometry(0.012, 8, 6), hair, side * 0.038, 0.018, 0.105);
  }

  const arm = (side) => {
    const shoulder = joint(torso, side * 0.215, 0.5, 0);
    shoulder.rotation.z = side * 0.07;
    mesh(shoulder, capsule(0.052, 0.2), kurta, 0, -0.13, 0);
    const elbow = joint(shoulder, 0, -0.28, 0);
    mesh(elbow, capsule(0.04, 0.18), skin, 0, -0.12, 0);
    mesh(elbow, new THREE.SphereGeometry(0.045, 10, 8), skin, 0, -0.27, 0);
    return { shoulder, elbow };
  };

  const leg = (side) => {
    const hip = joint(hips, side * 0.095, 0, 0);
    mesh(hip, capsule(0.075, 0.3), pyjama, 0, -0.22, 0);
    const knee = joint(hip, 0, -0.45, 0);
    mesh(knee, capsule(0.058, 0.3), pyjama, 0, -0.21, 0);
    mesh(knee, new THREE.BoxGeometry(0.11, 0.06, 0.25), sandal, 0, -0.45, 0.05);
    return { hip, knee };
  };

  return { root, joints: { hips, torso, head, arms: [arm(-1), arm(1)], legs: [leg(-1), leg(1)] } };
}
