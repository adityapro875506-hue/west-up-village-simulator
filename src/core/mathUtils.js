export const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Frame-rate independent smoothing factor for exponential approach. */
export const dampFactor = (rate, dt) => 1 - Math.exp(-rate * dt);

export const damp = (current, target, rate, dt) => lerp(current, target, dampFactor(rate, dt));

export const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Smooths an angle along the shortest arc. */
export const dampAngle = (current, target, rate, dt) =>
  current + wrapAngle(target - current) * dampFactor(rate, dt);

/** Interpolates an angle along the shortest arc. */
export const lerpAngle = (from, to, t) => from + wrapAngle(to - from) * t;

/** Small seeded generator so the village looks the same on every visit. */
export function createRandom(seed) {
  let state = seed >>> 0;
  return function random(min = 0, max = 1) {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return min + (((t ^ (t >>> 14)) >>> 0) / 4294967296) * (max - min);
  };
}
