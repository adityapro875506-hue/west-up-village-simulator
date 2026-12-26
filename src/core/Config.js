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
    vegetationDensity: 0.45,
    viewDistance: 110,
  }),
  medium: Object.freeze({
    pixelRatio: 1.25,
    antialias: true,
    shadows: true,
    shadowMapSize: 1024,
    vegetationDensity: 0.7,
    viewDistance: 150,
  }),
  high: Object.freeze({
    pixelRatio: 1.75,
    antialias: true,
    shadows: true,
    shadowMapSize: 2048,
    vegetationDensity: 1,
    viewDistance: 220,
  }),
});

/** A conservative first guess; the player can change it in the pause menu. */
export function detectQuality({ coarsePointer, deviceMemory, hardwareConcurrency } = {}) {
  if (!coarsePointer) return 'high';
  if ((deviceMemory ?? 4) <= 3 || (hardwareConcurrency ?? 8) <= 4) return 'low';
  return 'medium';
}
