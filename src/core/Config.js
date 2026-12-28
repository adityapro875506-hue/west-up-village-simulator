export const PHYSICS = Object.freeze({
  fixedStep: 1 / 60,
  maxSubSteps: 5,
  gravity: -9.81,
});

export const PLAYER = Object.freeze({
  radius: 0.3,
  halfHeight: 0.55, // capsule height = 2 * (halfHeight + radius) = 1.7 m
  mass: 65,
  controllerOffset: 0.02,
  walkSpeed: 2.6,
  runSpeed: 5.2,
  acceleration: 14,
  deceleration: 18,
  airControl: 0.35,
  jumpSpeed: 4.2,
  maxFallSpeed: 25,
  turnRate: 12,
  coyoteTime: 0.12,
  jumpBufferTime: 0.15,
  stepHeight: 0.35,
  snapDistance: 0.3,
  maxClimbDegrees: 48,
  minSlideDegrees: 40,
});

export const CAMERA = Object.freeze({
  distance: 4.8,
  minDistance: 2.2,
  maxDistance: 9,
  closestAllowed: 0.05, // only keeps lookAt valid; anything larger puts the lens in walls
  pivotHeight: 1.45,
  startPitch: 0.26,
  minPitch: -0.3,
  maxPitch: 1.2,
  collisionRadius: 0.2,
  mouseSensitivity: 0.0025,
  touchSensitivity: 0.0058,
});

export const QUALITY_PRESETS = Object.freeze({
  low: Object.freeze({
    pixelRatio: 1,
    antialias: false,
    shadows: false,
    shadowMapSize: 1024,
    shadowExtent: 22,
    vegetationDensity: 0.4,
    viewDistance: 110,
    textureSize: 512,
    anisotropy: 2,
    environmentSize: 0,
    grassDistance: 18,
    treeDetailDistance: 22,
    particles: 0,
    cloudOctaves: 2,
  }),
  medium: Object.freeze({
    pixelRatio: 1.25,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    shadowExtent: 24,
    vegetationDensity: 0.65,
    viewDistance: 150,
    textureSize: 512,
    anisotropy: 4,
    environmentSize: 64,
    grassDistance: 26,
    treeDetailDistance: 34,
    particles: 140,
    cloudOctaves: 3,
  }),
  high: Object.freeze({
    pixelRatio: 1.75,
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    shadowExtent: 32,
    vegetationDensity: 1,
    viewDistance: 220,
    textureSize: 1024,
    anisotropy: 8,
    environmentSize: 128,
    grassDistance: 42,
    treeDetailDistance: 55,
    particles: 280,
    cloudOctaves: 4,
  }),
  ultra: Object.freeze({
    pixelRatio: 2,
    antialias: true,
    shadows: true,
    shadowMapSize: 4096,
    shadowExtent: 40,
    vegetationDensity: 1,
    viewDistance: 260,
    textureSize: 1024,
    anisotropy: 16,
    environmentSize: 256,
    grassDistance: 65,
    treeDetailDistance: 90,
    particles: 450,
    cloudOctaves: 5,
  }),
});

/** A conservative first guess; the player can change it in the pause menu. */
export function detectQuality({ coarsePointer, deviceMemory, hardwareConcurrency } = {}) {
  if (!coarsePointer) return 'high';
  if ((deviceMemory ?? 4) <= 3 || (hardwareConcurrency ?? 8) <= 4) return 'low';
  return 'medium';
}
