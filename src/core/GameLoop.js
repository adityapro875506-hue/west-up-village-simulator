/**
 * Fixed-timestep simulation with render interpolation.
 * update(fixedStep) runs zero or more times per frame; render(delta, alpha) runs once.
 */
export class GameLoop {
  constructor({
    fixedStep,
    maxSubSteps,
    update,
    render,
    requestFrame = (callback) => globalThis.requestAnimationFrame(callback),
    cancelFrame = (id) => globalThis.cancelAnimationFrame(id),
  }) {
    this.fixedStep = fixedStep;
    this.maxSubSteps = maxSubSteps;
    this.update = update;
    this.render = render;
    this.requestFrame = requestFrame;
    this.cancelFrame = cancelFrame;
    this.running = false;
    this.accumulator = 0;
    this.lastTime = null;
    this.frameId = null;
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastTime = null;
    this.frameId = this.requestFrame(this.frame);
  }

  stop() {
    if (!this.running) return;
    this.running = false;
    this.cancelFrame(this.frameId);
  }

  frame = (now) => {
    if (!this.running) return;
    // Scheduling after the tick means a crash stops the loop and reports once.
    this.tick(now);
    if (this.running) this.frameId = this.requestFrame(this.frame);
  };

  tick(now) {
    if (this.lastTime === null) this.lastTime = now;
    // Long stalls (hidden tab, loading hitch) are dropped instead of replayed.
    const delta = Math.min(Math.max((now - this.lastTime) / 1000, 0), 0.25);
    this.lastTime = now;
    this.accumulator += delta;

    let steps = 0;
    while (this.accumulator >= this.fixedStep - 1e-9 && steps < this.maxSubSteps) {
      this.update(this.fixedStep);
      this.accumulator -= this.fixedStep;
      steps += 1;
    }
    if (this.accumulator >= this.fixedStep) this.accumulator %= this.fixedStep;

    const alpha = Math.min(Math.max(this.accumulator / this.fixedStep, 0), 1);
    this.render(delta, alpha);
  }
}
