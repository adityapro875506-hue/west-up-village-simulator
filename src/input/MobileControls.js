import { CAMERA } from '../core/Config.js';
import { joystickVector } from './InputManager.js';

const STICK_RADIUS = 56;
const PINCH_ZOOM_PER_PIXEL = 0.02;

/** Floating joystick on the left, camera drag and pinch on the right, jump and run buttons. */
export class MobileControls {
  constructor(root, input) {
    this.input = input;
    this.runOn = false;
    this.movePointer = null;
    this.origin = { x: 0, y: 0 };
    this.lookPointers = new Map();
    this.listeners = new AbortController();

    this.layer = document.createElement('div');
    this.layer.className = 'touch-layer';
    this.layer.hidden = true;
    this.layer.innerHTML = `
      <div class="move-zone" aria-label="Move"></div>
      <div class="look-zone" aria-label="Look around"></div>
      <div class="stick-base" hidden><div class="stick-knob"></div></div>
      <button type="button" class="touch-button run" aria-pressed="false">Run</button>
      <button type="button" class="touch-button jump">Jump</button>
    `;
    root.prepend(this.layer);

    this.moveZone = this.layer.querySelector('.move-zone');
    this.lookZone = this.layer.querySelector('.look-zone');
    this.base = this.layer.querySelector('.stick-base');
    this.knob = this.layer.querySelector('.stick-knob');
    this.runButton = this.layer.querySelector('.run');
    this.jumpButton = this.layer.querySelector('.jump');

    this.bind();
  }

  listen(target, type, handler) {
    target.addEventListener(type, handler, { signal: this.listeners.signal });
  }

  bind() {
    this.listen(this.moveZone, 'pointerdown', (event) => this.startMove(event));
    this.listen(this.moveZone, 'pointermove', (event) => this.updateMove(event));
    this.listen(this.lookZone, 'pointerdown', (event) => this.startLook(event));
    this.listen(this.lookZone, 'pointermove', (event) => this.updateLook(event));
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      this.listen(this.moveZone, type, (event) => this.endMove(event));
      this.listen(this.lookZone, type, (event) => this.lookPointers.delete(event.pointerId));
    }
    this.listen(this.jumpButton, 'pointerdown', (event) => {
      event.preventDefault();
      this.input.pressJump();
    });
    this.listen(this.runButton, 'pointerdown', (event) => {
      event.preventDefault();
      this.setRun(!this.runOn);
    });
    this.listen(this.layer, 'contextmenu', (event) => event.preventDefault());
  }

  startMove(event) {
    if (this.movePointer !== null) return;
    event.preventDefault();
    this.movePointer = event.pointerId;
    this.moveZone.setPointerCapture?.(event.pointerId);
    this.origin.x = event.clientX;
    this.origin.y = event.clientY;
    this.base.hidden = false;
    this.base.style.left = `${event.clientX}px`;
    this.base.style.top = `${event.clientY}px`;
    this.knob.style.transform = 'translate(0px, 0px)';
  }

  updateMove(event) {
    if (event.pointerId !== this.movePointer) return;
    const dx = event.clientX - this.origin.x;
    const dy = event.clientY - this.origin.y;
    const move = joystickVector(dx, dy, STICK_RADIUS);
    this.input.setMove('touch', move.x, move.y);
    const length = Math.hypot(dx, dy);
    const scale = length > STICK_RADIUS ? STICK_RADIUS / length : 1;
    this.knob.style.transform = `translate(${dx * scale}px, ${dy * scale}px)`;
  }

  endMove(event) {
    if (event.pointerId !== this.movePointer) return;
    this.movePointer = null;
    this.base.hidden = true;
    this.input.setMove('touch', 0, 0);
  }

  startLook(event) {
    event.preventDefault();
    this.lookZone.setPointerCapture?.(event.pointerId);
    this.lookPointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }

  updateLook(event) {
    const pointer = this.lookPointers.get(event.pointerId);
    if (!pointer) return;
    const before = this.pinchDistance();
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;

    if (this.lookPointers.size === 1) {
      this.input.addLook(dx * CAMERA.touchSensitivity, dy * CAMERA.touchSensitivity);
    } else if (before !== null) {
      this.input.addZoom((before - this.pinchDistance()) * PINCH_ZOOM_PER_PIXEL);
    }
  }

  pinchDistance() {
    if (this.lookPointers.size !== 2) return null;
    const [a, b] = this.lookPointers.values();
    return Math.hypot(a.x - b.x, a.y - b.y);
  }

  setRun(on) {
    this.runOn = on;
    this.runButton.setAttribute('aria-pressed', String(on));
    this.input.setRun('touch', on);
  }

  setVisible(visible) {
    this.layer.hidden = !visible;
    this.movePointer = null;
    this.lookPointers.clear();
    this.base.hidden = true;
    // The run toggle survives pausing.
    this.input.setRun('touch', visible && this.runOn);
  }

  dispose() {
    this.listeners.abort();
    this.layer.remove();
  }
}
