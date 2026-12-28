// Loads what scripts/fetch-assets.mjs placed in public/media/. Anything missing is
// simply absent, and the caller falls back to drawn textures or the built-in figure.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const MAPS = ['diff', 'nor', 'arm'];

function toClips(clips) {
  return Object.entries(clips).map(([name, clip]) => {
    const tracks = [
      ...Object.entries(clip.rotations).map(
        ([bone, values]) => new THREE.QuaternionKeyframeTrack(`${bone}.quaternion`, clip.times, values),
      ),
      ...Object.entries(clip.position).map(
        ([bone, values]) => new THREE.VectorKeyframeTrack(`${bone}.position`, clip.times, values),
      ),
    ];
    return new THREE.AnimationClip(name, clip.duration, tracks);
  });
}

export class AssetLibrary {
  constructor({ base = './media/', size = 512, anisotropy = 4 } = {}) {
    this.base = base;
    this.size = size;
    this.anisotropy = anisotropy;
    this.textures = {};
    this.models = {};
  }

  async load() {
    let index;
    try {
      const response = await fetch(`${this.base}index.json`);
      index = await response.json();
    } catch {
      return this; // not fetched (for example a local build without network)
    }
    const textures = new THREE.TextureLoader();
    const models = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const tasks = Object.keys(index.textures ?? {}).map(async (key) => {
      try {
        const [diff, nor, arm] = await Promise.all(
          MAPS.map((map) => textures.loadAsync(`${this.base}textures/${key}_${map}_${this.size}.jpg`)),
        );
        for (const texture of [diff, nor, arm]) {
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
          texture.anisotropy = this.anisotropy;
        }
        diff.colorSpace = THREE.SRGBColorSpace;
        this.textures[key] = { diff, nor, arm };
      } catch (error) {
        console.warn(`Texture set "${key}" could not be loaded`, error);
      }
    });
    for (const [key, file] of Object.entries(index.models ?? {})) {
      tasks.push(
        this.loadModel(models, file, index.animations?.[key]).then(
          (gltf) => {
            this.models[key] = gltf;
          },
          (error) => console.warn(`Model "${key}" could not be loaded`, error),
        ),
      );
    }
    await Promise.all(tasks);
    return this;
  }

  /** A model, plus its separately stored animation clips when it has them. */
  async loadModel(loader, file, animationFile) {
    const gltf = await loader.loadAsync(`${this.base}${file}`);
    if (animationFile) {
      const data = await (await fetch(`${this.base}${animationFile}`)).json();
      gltf.animations = toClips(data.clips);
      gltf.scene.rotation.y = data.yaw; // face +Z, the game's forward
    }
    return gltf;
  }
}
