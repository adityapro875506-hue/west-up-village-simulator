/**
 * Device-independent input state. Device modules write into it; gameplay only reads it.
 * No DOM access here, so it can be unit tested.
 */
export class InputManager {
  constructor() {
    this.moves = new Map();
    this.runs = new Set();
    this.look = { x: 0, y: 0 };
    this.zoom = 0;
    this.jumpQueued = false;
    this.enabled = true;
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (!enabled) this.reset();
  }

  /** x: right is positive. y: forward is positive. */
  setMove(source, x, y) {
    if (!this.enabled) return;
    this.moves.set(source, { x, y });
  }

  setRun(source, active) {
    if (!active) this.runs.delete(source);
    else if (this.enabled) this.runs.add(source);
  }

  get running() {
    return this.runs.size > 0;
  }

  /** Combined movement, never longer than 1 so diagonals are not faster. */
  getMove(out = { x: 0, y: 0 }) {
    out.x = 0;
    out.y = 0;
    for (const move of this.moves.values()) {
      out.x += move.x;
      out.y += move.y;
    }
    const length = Math.hypot(out.x, out.y);
    if (length > 1) {
      out.x /= length;
      out.y /= length;
    }
    return out;
  }

  /** Look deltas are in radians. */
  addLook(x, y) {
    if (!this.enabled) return;
    this.look.x += x;
    this.look.y += y;
  }

  consumeLook(out = { x: 0, y: 0 }) {
    out.x = this.look.x;
    out.y = this.look.y;
    this.look.x = 0;
    this.look.y = 0;
    return out;
  }

  /** Positive values move the camera further away (metres). */
  addZoom(amount) {
    if (this.enabled) this.zoom += amount;
  }

  consumeZoom() {
    const zoom = this.zoom;
    this.zoom = 0;
    return zoom;
  }

  pressJump() {
    if (this.enabled) this.jumpQueued = true;
  }

  consumeJump() {
    const queued = this.jumpQueued;
    this.jumpQueued = false;
    return queued;
  }

  reset() {
    this.moves.clear();
    this.runs.clear();
    this.look.x = 0;
    this.look.y = 0;
    this.zoom = 0;
    this.jumpQueued = false;
  }
}

/**
 * Converts a finger offset (screen pixels) into a movement vector with a radial deadzone.
 * Screen "down" is positive dy, so forward is -dy.
 */
export function joystickVector(dx, dy, radius, deadzone = 0.15) {
  const length = Math.hypot(dx, dy);
  const magnitude = Math.min(length / radius, 1);
  if (length === 0 || magnitude <= deadzone) return { x: 0, y: 0 };
  const scaled = (magnitude - deadzone) / (1 - deadzone);
  return { x: (dx / length) * scaled, y: (-dy / length) * scaled };
}
