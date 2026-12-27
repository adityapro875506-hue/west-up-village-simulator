import * as THREE from 'three';

export class Renderer {
  constructor(canvas, preset) {
    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: preset.antialias,
      powerPreference: 'high-performance',
    });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false; // reset by hand so shadow draws are counted
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(60, 1, 0.1, 300);

    this.listeners = new AbortController();
    const { signal } = this.listeners;
    window.addEventListener('resize', () => this.resize(), { signal });
    // Without preventDefault the browser never restores a lost context.
    canvas.addEventListener('webglcontextlost', (event) => event.preventDefault(), { signal });

    this.applyPreset(preset);
  }

  applyPreset(preset) {
    const shadowsChanged = this.renderer.shadowMap.enabled !== preset.shadows;
    this.pixelRatio = Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
    this.scale = 1;
    this.renderer.setPixelRatio(this.pixelRatio);
    this.renderer.shadowMap.enabled = preset.shadows;
    this.camera.far = preset.viewDistance + 40;
    if (shadowsChanged) {
      this.scene.traverse((object) => {
        for (const material of [].concat(object.material ?? [])) material.needsUpdate = true;
      });
    }
    this.resize();
  }

  /** Lowers or restores the drawing resolution when frames run long. */
  setScale(scale) {
    this.scale = Math.min(1, Math.max(0.64, scale));
    this.renderer.setPixelRatio(this.pixelRatio * this.scale);
    this.resize();
  }

  resize() {
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setSize(width, height);
    this.camera.aspect = width / height;
    this.camera.fov = width < height ? 74 : 60; // keep enough side view in portrait
    this.camera.updateProjectionMatrix();
  }

  render() {
    this.renderer.info.reset();
    this.renderer.render(this.scene, this.camera);
  }

  stats() {
    const { render, memory } = this.renderer.info;
    return {
      calls: render.calls,
      triangles: render.triangles,
      geometries: memory.geometries,
      textures: memory.textures,
    };
  }

  dispose() {
    this.listeners.abort();
    this.renderer.dispose();
  }
}
