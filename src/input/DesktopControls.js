import { CAMERA } from '../core/Config.js';

const MOVE_KEYS = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
};

export class DesktopControls {
  constructor(canvas, input, { onPauseToggle, onLockLost }) {
    this.canvas = canvas;
    this.input = input;
    this.onPauseToggle = onPauseToggle;
    this.onLockLost = onLockLost;
    this.held = new Set();
    this.dragging = false;
    this.locked = false;
    this.listeners = new AbortController();

    const listen = (target, type, handler, options = {}) =>
      target.addEventListener(type, handler, { ...options, signal: this.listeners.signal });

    listen(window, 'keydown', (event) => this.onKeyDown(event));
    listen(window, 'keyup', (event) => this.onKeyUp(event));
    listen(window, 'blur', () => this.releaseAll());
    listen(canvas, 'pointerdown', (event) => this.onPointerDown(event));
    listen(window, 'pointerup', () => (this.dragging = false));
    listen(document, 'mousemove', (event) => this.onMouseMove(event));
    listen(document, 'pointerlockchange', () => this.onPointerLockChange());
    listen(canvas, 'wheel', (event) => this.onWheel(event), { passive: false });
  }

  onKeyDown(event) {
    if (event.code === 'Escape' || event.code === 'KeyP') {
      if (!event.repeat) this.onPauseToggle();
      return;
    }
    if (!this.input.enabled) return;
    if (MOVE_KEYS[event.code]) {
      event.preventDefault();
      this.held.add(event.code);
      this.applyMove();
    } else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      this.input.setRun('keyboard', true);
    } else if (event.code === 'Space') {
      event.preventDefault();
      if (!event.repeat) this.input.pressJump();
    }
  }

  onKeyUp(event) {
    if (this.held.delete(event.code)) this.applyMove();
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') {
      this.input.setRun('keyboard', false);
    }
  }

  applyMove() {
    let x = 0;
    let y = 0;
    for (const code of this.held) {
      x += MOVE_KEYS[code][0];
      y += MOVE_KEYS[code][1];
    }
    this.input.setMove('keyboard', Math.sign(x), Math.sign(y));
  }

  onPointerDown(event) {
    if (event.pointerType !== 'mouse' || !this.input.enabled) return;
    this.dragging = true;
    if (document.pointerLockElement !== this.canvas && this.canvas.requestPointerLock) {
      // Some browsers return a promise that rejects; dragging still works without the lock.
      this.canvas.requestPointerLock()?.catch?.(() => {});
    }
  }

  onMouseMove(event) {
    const locked = document.pointerLockElement === this.canvas;
    if (!locked && !this.dragging) return;
    this.input.addLook(
      event.movementX * CAMERA.mouseSensitivity,
      event.movementY * CAMERA.mouseSensitivity,
    );
  }

  onPointerLockChange() {
    const locked = document.pointerLockElement === this.canvas;
    if (this.locked && !locked) this.onLockLost();
    this.locked = locked;
  }

  onWheel(event) {
    event.preventDefault();
    this.input.addZoom(Math.sign(event.deltaY) * 0.5);
  }

  releaseAll() {
    this.held.clear();
    this.dragging = false;
    this.input.setRun('keyboard', false);
    this.input.setMove('keyboard', 0, 0);
  }

  releasePointerLock() {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }

  dispose() {
    this.listeners.abort();
  }
}
