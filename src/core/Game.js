import { DesktopControls } from '../input/DesktopControls.js';
import { InputManager } from '../input/InputManager.js';
import { MobileControls } from '../input/MobileControls.js';
import { PhysicsWorld } from '../physics/PhysicsWorld.js';
import { Player } from '../player/Player.js';
import { PlayerCamera } from '../player/PlayerCamera.js';
import { Environment } from '../rendering/Environment.js';
import { createMaterials } from '../rendering/materials.js';
import { Renderer } from '../rendering/Renderer.js';
import { getStorage, loadSettings, saveSettings } from '../save/SettingsStore.js';
import { HUD } from '../ui/HUD.js';
import { buildVillage } from '../world/VillageBuilder.js';
import { SPAWN } from '../world/villageLayout.js';
import { detectQuality, PHYSICS, QUALITY_PRESETS } from './Config.js';
import { GameLoop } from './GameLoop.js';

/** Creates the systems and connects them. It holds no gameplay rules of its own. */
export class Game {
  constructor({ canvas, uiRoot, loading }) {
    this.canvas = canvas;
    this.uiRoot = uiRoot;
    this.loading = loading;
    this.paused = true;
    this.started = false;
    this.lockLostAt = -Infinity;
    this.look = { x: 0, y: 0 };
    this.frames = 0;
    this.elapsed = 0;
  }

  async init() {
    this.storage = getStorage();
    this.settings = loadSettings(this.storage);
    const touch = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
    this.quality =
      this.settings.quality ??
      detectQuality({
        coarsePointer: window.matchMedia('(pointer: coarse)').matches,
        deviceMemory: navigator.deviceMemory,
        hardwareConcurrency: navigator.hardwareConcurrency,
      });
    const preset = QUALITY_PRESETS[this.quality];

    this.physics = await PhysicsWorld.create(PHYSICS);
    this.renderer = new Renderer(this.canvas, preset);
    const { scene, camera } = this.renderer;
    this.environment = new Environment(scene, preset);
    const materials = createMaterials();
    this.vegetation = buildVillage({ scene, physics: this.physics, materials, preset });
    this.player = new Player({ scene, physics: this.physics, spawn: SPAWN });
    this.playerCamera = new PlayerCamera(camera, this.physics);
    this.physics.step(); // makes the new colliders visible to queries

    this.input = new InputManager();
    this.input.setEnabled(false);
    this.desktop = new DesktopControls(this.canvas, this.input, {
      onPauseToggle: () => this.togglePause(),
      onLockLost: () => {
        this.lockLostAt = performance.now();
        this.pause();
      },
    });
    this.mobile = touch ? new MobileControls(this.uiRoot, this.input) : null;
    this.hud = new HUD(this.uiRoot, {
      settings: this.settings,
      quality: this.quality,
      touch,
      onStart: () => this.start(),
      onResume: () => this.resume(),
      onPause: () => this.pause(),
      onRespawn: () => this.respawn(),
      onSettings: (change) => this.changeSettings(change),
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause();
    });

    this.loop = new GameLoop({
      fixedStep: PHYSICS.fixedStep,
      maxSubSteps: PHYSICS.maxSubSteps,
      update: (dt) => this.update(dt),
      render: (delta, alpha) => this.render(delta, alpha),
    });
    this.loading.hidden = true;
    this.loop.start();
  }

  start() {
    this.started = true;
    if (this.mobile) {
      // Fullscreen is optional; browsers and embedded frames may refuse it.
      document.documentElement
        .requestFullscreen?.()
        ?.then(() => screen.orientation?.lock?.('landscape'))
        ?.catch(() => {});
    }
    this.resume();
  }

  resume() {
    if (!this.started) return;
    this.paused = false;
    this.input.setEnabled(true);
    this.mobile?.setVisible(true);
    this.hud.setPaused(false);
  }

  pause() {
    if (!this.started || this.paused) return;
    this.paused = true;
    this.input.setEnabled(false);
    this.mobile?.setVisible(false);
    this.desktop.releaseAll();
    this.desktop.releasePointerLock();
    this.hud.setPaused(true);
  }

  togglePause() {
    // The Escape that releases pointer lock must not immediately resume again.
    if (performance.now() - this.lockLostAt < 300) return;
    if (this.paused) this.resume();
    else this.pause();
  }

  respawn() {
    this.player.respawn();
    this.playerCamera.reset();
    this.resume();
  }

  changeSettings(change) {
    Object.assign(this.settings, change);
    if (change.quality) {
      this.quality = change.quality;
      const preset = QUALITY_PRESETS[change.quality];
      this.renderer.applyPreset(preset);
      this.environment.applyPreset(preset);
      this.vegetation.setDensity(preset.vegetationDensity);
    }
    if ('showStats' in change) this.hud.setStatsVisible(change.showStats);
    saveSettings(this.storage, this.settings);
  }

  update(dt) {
    if (this.paused) return;
    this.player.update(dt, this.input, this.playerCamera.yaw);
    this.physics.step();
  }

  render(delta, alpha) {
    const blend = this.paused ? 1 : alpha;
    const activeDelta = this.paused ? 0 : delta;

    this.input.consumeLook(this.look);
    this.playerCamera.applyLook(
      this.look.x * this.settings.sensitivity,
      this.look.y * this.settings.sensitivity,
    );
    this.playerCamera.applyZoom(this.input.consumeZoom());

    this.player.render(activeDelta, blend);
    this.physics.syncMeshes(blend);
    this.playerCamera.update(delta, this.player.position);
    this.player.setVisible(this.playerCamera.distance > 0.9);
    this.environment.update(this.player.position, this.renderer.camera);
    this.renderer.render();
    this.updateStats(delta);
  }

  updateStats(delta) {
    this.frames += 1;
    this.elapsed += delta;
    if (this.elapsed < 0.5) return;
    if (this.settings.showStats) {
      const render = this.renderer.stats();
      const physics = this.physics.stats();
      const fps = this.frames / this.elapsed;
      this.hud.setStats(
        [
          `${fps.toFixed(0)} fps  ${(1000 / fps).toFixed(1)} ms  [${this.quality}]`,
          `draw calls ${render.calls}`,
          `triangles ${Math.round(render.triangles / 1000)}k`,
          `geometries ${render.geometries}  textures ${render.textures}`,
          `bodies ${physics.bodies}  colliders ${physics.colliders}`,
        ].join('\n'),
      );
    }
    this.frames = 0;
    this.elapsed = 0;
  }
}
