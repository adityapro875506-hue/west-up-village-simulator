import { AssetLibrary } from '../assets/AssetLibrary.js';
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
import { bakeCharacter } from '../npc/bakeCharacter.js';
import { Villagers, PLAYER_OUTFIT } from '../npc/Villagers.js';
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
    this.assets = await new AssetLibrary({ size: preset.textureSize, anisotropy: preset.anisotropy }).load();
    this.environment = new Environment(scene, preset, this.renderer.renderer);
    const materials = createMaterials(this.assets);
    this.village = buildVillage({ scene, physics: this.physics, materials, preset, environment: this.environment, assets: this.assets });
    this.environment.setMaterials(materials);
    this.environment.setTimeMode(this.settings.timeMode);
    const source = this.assets.models.villager;
    const people = source ? bakeCharacter(source) : null;
    // The player is the dhoti model; the recoloured villager only covers a failed download.
    const gltf =
      this.assets.models.dhotiMan ??
      (people ? { scene: people.spawn(PLAYER_OUTFIT), animations: people.animations } : source);
    this.player = new Player({ scene, physics: this.physics, spawn: SPAWN, gltf });
    this.villagers = new Villagers({ scene, physics: this.physics, people, driver: this.village.driver });
    this.peopleRange = preset.treeDetailDistance * 1.5;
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
      this.village.setPreset(preset);
    }
    if (change.timeMode) this.environment.setTimeMode(change.timeMode);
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
    this.playerCamera.update(delta, this.player.position, this.player.controller.speed);
    this.player.setVisible(this.playerCamera.distance > 0.9);
    this.environment.advance(activeDelta);
    this.village.update(this.renderer.camera, this.player.position);
    this.villagers.update(activeDelta, this.renderer.camera, this.player.position, this.peopleRange);
    this.environment.update(this.player.position, this.renderer.camera, activeDelta);
    this.renderer.render();
    this.updateStats(delta);
  }

  /** Frames the current camera at a given hour (used by the screenshot tests). */
  prepareView(focus, hour) {
    this.environment.setHour(hour);
    this.village.update(this.renderer.camera, this.player.position);
    this.environment.update(focus, this.renderer.camera);
  }

  /** Trades resolution for frame rate on devices that cannot keep up. */
  adaptResolution(fps) {
    this.slow = fps < 27 ? (this.slow ?? 0) + 1 : 0;
    this.fast = fps > 55 ? (this.fast ?? 0) + 1 : 0;
    if (this.slow >= 6) {
      this.renderer.setScale(this.renderer.scale - 0.12);
      this.slow = 0;
    } else if (this.fast >= 16 && this.renderer.scale < 1) {
      this.renderer.setScale(this.renderer.scale + 0.12);
      this.fast = 0;
    }
  }

  updateStats(delta) {
    this.frames += 1;
    this.elapsed += delta;
    if (this.elapsed < 0.5) return;
    if (!this.paused) this.adaptResolution(this.frames / this.elapsed);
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
