import { smoothstep } from '../core/mathUtils.js';

export const TERRAIN = Object.freeze({ size: 180, segments: 90, flatRadius: 55, blend: 20 });
export const POND = Object.freeze({ x: 40, z: -38, radius: 8, depth: 1.1, waterLevel: -0.2 });

/** Flat inside the village, gently rolling outside, with a hollow for the pond. */
export function terrainHeight(x, z) {
  const rolling = smoothstep(
    TERRAIN.flatRadius,
    TERRAIN.flatRadius + TERRAIN.blend,
    Math.hypot(x, z),
  );
  let height =
    rolling * (Math.sin(x * 0.07) * Math.cos(z * 0.055) * 0.9 + Math.sin((x + z) * 0.13) * 0.25);

  const fromPond = Math.hypot(x - POND.x, z - POND.z);
  if (fromPond < POND.radius) {
    height -= POND.depth * smoothstep(0, 0.55, 1 - fromPond / POND.radius);
  }
  return height;
}
