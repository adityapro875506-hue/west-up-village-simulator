// The village pond: rippling surface, sky reflection, depth colour and a soft shoreline.
import * as THREE from 'three';
import { NOISE_GLSL, sharedUniforms } from '../rendering/surface.js';
import { POND, terrainHeight } from './terrainHeight.js';

const VERTEX = `
  attribute float depth;
  varying float vDepth;
  varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vDepth = depth;
    vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
    vec4 mvPosition = viewMatrix * vec4(vWorld, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const FRAGMENT = `
  uniform vec3 zenith;
  uniform vec3 horizon;
  uniform vec3 sunColor;
  uniform vec3 sunDirection;
  uniform float night;
  uniform float uTime;
  uniform vec3 wader; // x, z, strength of the rings around the player
  varying float vDepth;
  varying vec3 vWorld;
  #include <fog_pars_fragment>
  ${NOISE_GLSL}
  float surface(vec2 p) {
    return valueNoise(p * 1.4 + uTime * vec2(0.22, 0.13))
      + 0.5 * valueNoise(p * 3.3 - uTime * vec2(0.17, 0.31))
      + 0.18 * sin(dot(p, vec2(1.7, 0.9)) + uTime * 1.3);
  }
  void main() {
    vec2 p = vWorld.xz;
    float e = 0.12;
    float h = surface(p);
    vec2 slope = vec2(surface(p + vec2(e, 0.0)) - h, surface(p + vec2(0.0, e)) - h) / e;
    vec2 away = p - wader.xy;
    float range = length(away);
    slope += wader.z * away / max(range, 0.05) * cos(range * 13.0 - uTime * 9.0) * exp(-range * 1.5) * 2.2;
    vec3 n = normalize(vec3(-slope.x * 0.07, 1.0, -slope.y * 0.07));
    vec3 v = normalize(cameraPosition - vWorld);
    float fresnel = 0.03 + 0.97 * pow(1.0 - max(dot(n, v), 0.0), 4.0);
    vec3 r = reflect(-v, n);
    r.y = abs(r.y);
    vec3 sky = mix(horizon, zenith, smoothstep(0.0, 0.55, r.y));
    float light = 1.0 - night * 0.85;
    vec3 body = mix(vec3(0.16, 0.17, 0.05), vec3(0.03, 0.09, 0.04), smoothstep(0.0, 0.85, vDepth)) * light;
    vec3 color = mix(body, sky * vec3(0.55, 0.72, 0.5), clamp(fresnel * 0.8 + 0.04, 0.0, 1.0));
    color += sunColor * pow(max(dot(r, sunDirection), 0.0), 220.0) * 4.0 * (1.0 - night);
    float edge = 1.0 - smoothstep(0.02, 0.1 + 0.035 * sin(uTime * 1.5 + p.x * 3.0 + p.y * 2.0), vDepth);
    color = mix(color, vec3(0.42, 0.37, 0.27) * light, edge * 0.55);
    float alpha = clamp(0.5 + vDepth * 0.6 + fresnel, 0.0, 0.96) * smoothstep(-0.01, 0.04, vDepth);
    gl_FragColor = vec4(color, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export function createWater(scene, skyUniforms) {
  const geometry = new THREE.RingGeometry(0.001, POND.radius, 48, 10);
  geometry.rotateX(-Math.PI / 2);
  const position = geometry.attributes.position;
  const depth = new Float32Array(position.count);
  for (let i = 0; i < position.count; i += 1) {
    depth[i] = POND.waterLevel - terrainHeight(position.getX(i) + POND.x, position.getZ(i) + POND.z);
  }
  geometry.setAttribute('depth', new THREE.BufferAttribute(depth, 1));

  const wader = { value: new THREE.Vector3() };
  const material = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      zenith: skyUniforms.zenith,
      horizon: skyUniforms.horizon,
      sunColor: skyUniforms.sunColor,
      sunDirection: skyUniforms.sunDirection,
      night: skyUniforms.night,
      uTime: sharedUniforms.uTime,
      wader,
    },
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(POND.x, POND.waterLevel, POND.z);
  scene.add(mesh);

  return {
    /** Rings spread from the player while their feet are under the surface. */
    update(focus) {
      const wading = focus.y < POND.waterLevel && Math.hypot(focus.x - POND.x, focus.z - POND.z) < POND.radius;
      wader.value.set(focus.x, focus.z, wading ? 1 : 0);
    },
  };
}
