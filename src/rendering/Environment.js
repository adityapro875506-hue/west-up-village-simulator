// Sky, sun, ambient light and haze for a clear winter afternoon.
import * as THREE from 'three';

const SUN_DIRECTION = new THREE.Vector3(0.52, 0.66, 0.42).normalize();
const SHADOW_HALF = 28;
const HORIZON = 0xd9dccd;

const SKY_VERTEX = `
  varying vec3 vDirection;
  void main() {
    vDirection = normalize(position);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const SKY_FRAGMENT = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 sunDirection;
  varying vec3 vDirection;
  void main() {
    vec3 direction = normalize(vDirection);
    vec3 color = mix(horizon, zenith, smoothstep(0.0, 0.55, max(direction.y, 0.0)));
    float sun = max(dot(direction, sunDirection), 0.0);
    color += vec3(1.0, 0.82, 0.55) * (pow(sun, 900.0) * 6.0 + pow(sun, 12.0) * 0.12);
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export class Environment {
  constructor(scene, preset) {
    this.scene = scene;
    this.hemisphere = new THREE.HemisphereLight(0xcfe0ff, 0x8d7250, 1.35);
    this.sun = new THREE.DirectionalLight(0xffdfb4, 2.5);
    this.sun.shadow.bias = -0.0004;
    this.sun.shadow.normalBias = 0.04;
    const shadowCamera = this.sun.shadow.camera;
    shadowCamera.left = -SHADOW_HALF;
    shadowCamera.right = SHADOW_HALF;
    shadowCamera.top = SHADOW_HALF;
    shadowCamera.bottom = -SHADOW_HALF;
    shadowCamera.near = 1;
    shadowCamera.far = 120;

    this.sky = new THREE.Mesh(
      new THREE.SphereGeometry(1, 24, 12),
      new THREE.ShaderMaterial({
        uniforms: {
          zenith: { value: new THREE.Color(0x5b8fc9) },
          horizon: { value: new THREE.Color(HORIZON) },
          sunDirection: { value: SUN_DIRECTION },
        },
        vertexShader: SKY_VERTEX,
        fragmentShader: SKY_FRAGMENT,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    this.sky.frustumCulled = false;
    this.sky.renderOrder = -1;

    scene.fog = new THREE.Fog(HORIZON, 35, preset.viewDistance);
    scene.add(this.hemisphere, this.sun, this.sun.target, this.sky);

    // Axes of the shadow map, used to move it in whole texels and avoid shimmering.
    this.right = new THREE.Vector3(0, 1, 0).cross(SUN_DIRECTION).normalize();
    this.up = new THREE.Vector3().crossVectors(SUN_DIRECTION, this.right);
    this.center = new THREE.Vector3();
    this.applyPreset(preset);
  }

  applyPreset(preset) {
    this.sun.castShadow = preset.shadows;
    if (this.sun.shadow.mapSize.x !== preset.shadowMapSize) {
      this.sun.shadow.mapSize.set(preset.shadowMapSize, preset.shadowMapSize);
      this.sun.shadow.map?.dispose();
      this.sun.shadow.map = null;
    }
    this.scene.fog.far = preset.viewDistance;
    this.sky.scale.setScalar(preset.viewDistance);
  }

  update(focus, camera) {
    const texel = (SHADOW_HALF * 2) / this.sun.shadow.mapSize.x;
    const snap = (value) => Math.round(value / texel) * texel;
    const x = snap(focus.dot(this.right));
    const y = snap(focus.dot(this.up));
    const z = focus.dot(SUN_DIRECTION);
    this.center
      .set(0, 0, 0)
      .addScaledVector(this.right, x)
      .addScaledVector(this.up, y)
      .addScaledVector(SUN_DIRECTION, z);
    this.sun.target.position.copy(this.center);
    this.sun.position.copy(this.center).addScaledVector(SUN_DIRECTION, 55);
    this.sky.position.copy(camera.position);
  }
}
