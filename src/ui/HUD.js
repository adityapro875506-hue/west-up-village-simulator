const TOUCH_HELP = `
  <li><b>Left side</b> — drag to walk</li>
  <li><b>Right side</b> — drag to look, pinch to zoom</li>
  <li><b>Run / Jump</b> — buttons at bottom right</li>`;

const DESKTOP_HELP = `
  <li><b>WASD</b> — walk, <b>Shift</b> — run, <b>Space</b> — jump</li>
  <li><b>Click</b> — mouse look, <b>wheel</b> — zoom</li>
  <li><b>Esc</b> or <b>P</b> — pause</li>`;

/** Start card, pause and settings menu, and the performance readout. */
export class HUD {
  constructor(root, { settings, quality, touch, onStart, onResume, onPause, onRespawn, onSettings }) {
    this.element = document.createElement('div');
    this.element.innerHTML = `
      <button type="button" class="hud-pause" aria-label="Pause" hidden>&#10074;&#10074;</button>
      <output class="hud-stats" hidden></output>
      <section class="card start-card">
        <h1 class="game-title">West UP<span>Village Simulator</span></h1>
        <p class="card-sub">Live • Explore • Experience · गाँव</p>
        <ul>${touch ? TOUCH_HELP : DESKTOP_HELP}</ul>
        <button type="button" class="primary" data-action="start">Enter village</button>
      </section>
      <section class="card pause-card" hidden>
        <h2>Paused</h2>
        <button type="button" class="primary" data-action="resume">Resume</button>
        <label>Graphics
          <select data-setting="quality">
            <option value="low">Low</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="ultra">Ultra (strong devices)</option>
          </select>
        </label>
        <label>Time of day
          <select data-setting="timeMode">
            <option value="cycle">Passing day</option>
            <option value="morning">Morning</option>
            <option value="noon">Noon</option>
            <option value="evening">Evening</option>
            <option value="night">Night</option>
          </select>
        </label>
        <label>Camera speed
          <input type="range" min="0.4" max="2" step="0.1" data-setting="sensitivity">
        </label>
        <label class="check">
          <input type="checkbox" data-setting="showStats"> Show performance numbers
        </label>
        <button type="button" data-action="respawn">Return to start point</button>
        <p class="note">Edge smoothing and texture size change after a reload.</p>
        <p class="note">Textures: Poly Haven (CC0). Models: Quaternius (CC0); "Indian Man In Dhoti" by anandmohan662 (CC BY 4.0, modified).</p>
      </section>`;
    root.append(this.element);

    const find = (selector) => this.element.querySelector(selector);
    this.pauseButton = find('.hud-pause');
    this.statsPanel = find('.hud-stats');
    this.startCard = find('.start-card');
    this.pauseCard = find('.pause-card');

    const quick = (selector, handler) =>
      find(selector).addEventListener('click', (event) => {
        event.currentTarget.blur(); // so Space jumps instead of pressing the button again
        handler();
      });
    quick('[data-action="start"]', onStart);
    quick('[data-action="resume"]', onResume);
    quick('[data-action="respawn"]', onRespawn);
    this.pauseButton.addEventListener('click', () => {
      this.pauseButton.blur();
      onPause();
    });

    const select = find('[data-setting="quality"]');
    const slider = find('[data-setting="sensitivity"]');
    const stats = find('[data-setting="showStats"]');
    const time = find('[data-setting="timeMode"]');
    time.value = settings.timeMode;
    time.addEventListener('change', () => onSettings({ timeMode: time.value }));
    select.value = quality;
    slider.value = String(settings.sensitivity);
    stats.checked = settings.showStats;
    this.setStatsVisible(settings.showStats);
    select.addEventListener('change', () => onSettings({ quality: select.value }));
    slider.addEventListener('input', () => onSettings({ sensitivity: Number(slider.value) }));
    stats.addEventListener('change', () => onSettings({ showStats: stats.checked }));
  }

  setPaused(paused) {
    this.startCard.hidden = true;
    this.pauseCard.hidden = !paused;
    this.pauseButton.hidden = paused;
  }

  setStatsVisible(visible) {
    this.statsPanel.hidden = !visible;
  }

  setStats(text) {
    this.statsPanel.textContent = text;
  }
}
