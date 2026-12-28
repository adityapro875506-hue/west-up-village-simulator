// Gradient sky with sun, moon, stars and slowly drifting clouds.
import * as THREE from 'three';
import { NOISE_GLSL, sharedUniforms } from './surface.js';

const VERTEX = `
  varying vec3 vDirection;
  void main() {
    vDirection = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 ground;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float night;
  uniform float uTime;
  varying vec3 vDirection;
  ${NOISE_GLSL}
  float fbm(vec2 p) {
    float value = 0.0;
    float weight = 0.55;
    for (int i = 0; i < CLOUD_OCTAVES; i++) {
      value += valueNoise(p) * weight;
      p = p * 2.13 + 7.1;
      weight *= 0.5;
    }
    return value;
  }
  void main() {
    vec3 d = normalize(vDirection);
    float up = max(d.y, 0.0);
    vec3 color = mix(horizon, zenith, pow(smoothstep(0.0, 0.62, up), 0.75));
    float facing = max(dot(d, sunDirection), 0.0);
    float day = 1.0 - night;
    color += sunColor * (pow(facing, 1400.0) * 14.0 + pow(facing, 40.0) * 0.28 + pow(facing, 5.0) * 0.12) * day;
    vec3 moon = normalize(vec3(-0.35, 0.72, 0.45));
    color += vec3(0.8, 0.85, 1.0) * smoothstep(0.99975, 0.99988, dot(d, moon)) * night * 1.4;
    vec2 cell = floor(d.xz / (d.y + 1.0) * 260.0);
    color += vec3(step(0.9974, hash21(cell))) * night * smoothstep(0.05, 0.3, d.y) * 0.8;
    #if CLOUD_OCTAVES > 0
      vec2 uv = d.xz / (up + 0.22) * 1.5 + uTime * vec2(0.006, 0.0025);
      float body = fbm(uv * 1.25);
      float cloud = smoothstep(0.5, 0.68, body) * smoothstep(0.015, 0.16, d.y);
      vec3 lit = mix(horizon, sunColor, 0.45) * (1.05 - night * 0.8) + pow(facing, 8.0) * sunColor * 0.35 * day;
      // Thick middles are brightest and thin edges take some sky colour, for puffy clouds.
      lit = mix(lit * 0.86, lit * 1.22, smoothstep(0.55, 0.82, body));
      color = mix(color, lit, cloud * 0.94);
    #endif
    color = mix(color, ground, smoothstep(0.0, -0.18, d.y));
    gl_FragColor = vec4(color, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export function createSkyUniforms() {
  return {
    zenith: { value: new THREE.Color() },
    horizon: { value: new THREE.Color() },
    ground: { value: new THREE.Color() },
    sunColor: { value: new THREE.Color() },
    sunDirection: { value: new THREE.Vector3(0, 1, 0) },
    night: { value: 0 },
    uTime: sharedUniforms.uTime,
  };
}

export function createSky(uniforms, octaves) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(1, 32, 16),
    new THREE.ShaderMaterial({
      uniforms,
      defines: { CLOUD_OCTAVES: octaves },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      side: THREE.BackSide,
      depthWrite: false,
    }),
  );
  mesh.frustumCulled = false;
  mesh.renderOrder = -1;
  return mesh;
}
