// Sun, sky light, haze and the passing of the day.
import * as THREE from 'three';
import { daylightAt, TIME_MODES, wrapHour } from './daylight.js';
import { Dust } from './Dust.js';
import { createSky, createSkyUniforms } from './Sky.js';
import { sharedUniforms } from './surface.js';

const DAY_SECONDS = 24 * 60; // one game day in real time
const IBL_STEP = 0.35; // game hours between sky reflection updates

export class Environment {
  constructor(scene, preset, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.materials = null;
    this.onNight = [];
    this.hour = 9.5;
    this.cycle = true;

    this.hemisphere = new THREE.HemisphereLight();
    this.sun = new THREE.DirectionalLight();
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.045;

    this.uniforms = createSkyUniforms();
    this.sky = createSky(this.uniforms, preset.cloudOctaves);
    this.skyScene = new THREE.Scene(); // only for sky reflections
    this.skyScene.add(createSky(this.uniforms, Math.min(preset.cloudOctaves, 3)));
    this.pmrem = new THREE.PMREMGenerator(renderer);
    this.reflection = null;
    this.reflectionHour = null;

    scene.fog = new THREE.Fog(0xffffff, 30, preset.viewDistance);
    this.dust = new Dust();
    scene.add(this.hemisphere, this.sun, this.sun.target, this.sky, this.dust.points);

    this.direction = new THREE.Vector3();
    this.right = new THREE.Vector3();
    this.up = new THREE.Vector3();
    this.center = new THREE.Vector3();
    this.applyPreset(preset);
  }

  applyPreset(preset) {
    this.preset = preset;
    this.sun.castShadow = preset.shadows;
    const half = preset.shadowExtent;
    const shadowCamera = this.sun.shadow.camera;
    Object.assign(shadowCamera, { left: -half, right: half, top: half, bottom: -half, near: 1, far: 140 });
    shadowCamera.updateProjectionMatrix();
    if (this.sun.shadow.mapSize.x !== preset.shadowMapSize) {
      this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.sky.scale.setScalar(preset.viewDistance);
    this.sky.material.defines.CLOUD_OCTAVES = preset.cloudOctaves;
    this.sky.material.needsUpdate = true;
    this.dust.setCount(preset.particles);
    this.reflectionHour = null;
    this.apply();
  }

  setMaterials(materials) {
    this.materials = materials;
    this.apply();
  }

  setTimeMode(mode) {
    this.cycle = TIME_MODES[mode] == null;
    if (!this.cycle) this.setHour(TIME_MODES[mode]);
  }

  setHour(hour) {
    this.hour = wrapHour(hour);
    this.apply();
  }

  apply() {
    const day = daylightAt(this.hour);
    this.day = day;
    const reflections = this.preset.environmentSize > 0;
    this.direction.fromArray(day.light);
    this.sun.color.setHex(day.sunColor);
    this.sun.intensity = day.sunIntensity;
    this.hemisphere.color.setHex(day.zenith).lerp(new THREE.Color(day.horizon), 0.55);
    this.hemisphere.groundColor.setHex(day.ground).lerp(this.hemisphere.color, 0.35);
    this.hemisphere.intensity = day.fill * (reflections ? 1.15 : 1.75);

    const { zenith, horizon, ground, sunColor, sunDirection, night } = this.uniforms;
    zenith.value.setHex(day.zenith);
    horizon.value.setHex(day.horizon);
    ground.value.setHex(day.ground);
    sunColor.value.setHex(day.sunColor);
    sunDirection.value.fromArray(day.sun);
    night.value = day.night;

    this.scene.fog.color.setHex(day.horizon);
    this.scene.fog.near = 70 - day.night * 48; // evenings and nights turn hazy
    this.scene.fog.far = this.preset.viewDistance;
    this.renderer.toneMappingExposure = day.exposure * 1.2;
    this.dust.setLight(day);
    if (this.materials) this.materials.lamp.emissiveIntensity = day.night * 2.2;
    for (const listener of this.onNight) listener(day.night);

    // Axes of the shadow map, used to move it in whole texels and avoid shimmering.
    this.right.set(0, 1, 0).cross(this.direction).normalize();
    this.up.crossVectors(this.direction, this.right);
    this.updateReflection(day.night);
  }

  /** Image-based light and reflections, rebuilt from the sky as the day moves on. */
  updateReflection(night) {
    const size = this.preset.environmentSize;
    if (!size) {
      this.scene.environment = null;
      return;
    }
    if (this.reflectionHour !== null && Math.abs(this.hour - this.reflectionHour) < IBL_STEP) return;
    this.reflectionHour = this.hour;
    const previous = this.reflection;
    this.reflection = this.pmrem.fromScene(this.skyScene, 0, 0.1, 10, { size });
    previous?.dispose();
    this.scene.environment = this.reflection.texture;
    this.scene.environmentIntensity = 0.85 - night * 0.3;
  }

  advance(dt) {
    sharedUniforms.uTime.value += dt;
    if (this.cycle) {
      this.hour = wrapHour(this.hour + (dt * 24) / DAY_SECONDS);
      this.apply();
    }
  }

  update(focus, camera, dt = 0) {
    const texel = (this.preset.shadowExtent * 2) / this.sun.shadow.mapSize.x;
    const snap = (value) => Math.round(value / texel) * texel;
    this.center.set(focus.x, focus.y, focus.z);
    const x = snap(this.center.dot(this.right));
    const y = snap(this.center.dot(this.up));
    const z = this.center.dot(this.direction);
    this.center
      .set(0, 0, 0)
      .addScaledVector(this.right, x)
      .addScaledVector(this.up, y)
      .addScaledVector(this.direction, z);
    this.sun.target.position.copy(this.center);
    this.sun.position.copy(this.center).addScaledVector(this.direction, 65);
    this.sky.position.copy(camera.position);
    this.dust.update(dt, camera.position);
  }

  dispose() {
    this.reflection?.dispose();
    this.pmrem.dispose();
    this.dust.dispose();
  }
}
