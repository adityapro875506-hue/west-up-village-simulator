// Small shader additions shared by lit materials.
import * as THREE from 'three';

export const sharedUniforms = {
  uTime: { value: 0 },
  uCloud: { value: 0.22 },
};

export const NOISE_GLSL = `
  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 345.45));
    p += dot(p, p + 34.345);
    return fract(p.x * p.y);
  }
  float valueNoise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), f.x),
               mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), f.x), f.y);
  }
`;

export const CLOUD_GLSL = `
  diffuseColor.rgb *= 1.0 - uCloud * smoothstep(0.48, 0.78,
    valueNoise(vWorldSurface.xz * 0.022 + uTime * vec2(0.016, 0.009)));
`;

export function addWorldPosition(shader) {
  shader.uniforms.uTime = sharedUniforms.uTime;
  shader.uniforms.uCloud = sharedUniforms.uCloud;
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWorldSurface;')
    .replace(
      '#include <project_vertex>',
      `#include <project_vertex>
      {
        vec4 surface = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          surface = instanceMatrix * surface;
        #endif
        vWorldSurface = (modelMatrix * surface).xyz;
      }`,
    );
  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>
    varying vec3 vWorldSurface;
    uniform float uTime;
    uniform float uCloud;
    ${NOISE_GLSL}`,
  );
}

/** Breaks up texture repetition, adds splashed dirt at wall feet and drifting cloud shade. */
export function weather(material, { grime = 0, variation = 0.22, streaks = 0 } = {}) {
  material.onBeforeCompile = (shader) => {
    addWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      {
        vec2 spot = vWorldSurface.xz + vWorldSurface.y * vec2(0.71, 0.53);
        float broad = valueNoise(spot * 0.45);
        float fine = valueNoise(spot * 2.3);
        diffuseColor.rgb *= 1.0 + (broad * 0.7 + fine * 0.3 - 0.5) * ${variation.toFixed(2)};
        float splash = (1.0 - smoothstep(0.02, 0.95, vWorldSurface.y + (fine - 0.5) * 0.55)) * ${grime.toFixed(2)};
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.16, 0.1, 0.055), splash);
        // Rain streaks and soot, on upright faces only.
        vec3 flatNormal = normalize(cross(dFdx(vWorldSurface), dFdy(vWorldSurface)));
        float run = valueNoise(vec2((vWorldSurface.x + vWorldSurface.z) * 5.5, vWorldSurface.y * 0.45));
        diffuseColor.rgb *= 1.0 - smoothstep(0.52, 0.9, run) * broad * (1.0 - abs(flatNormal.y)) * ${streaks.toFixed(2)};
        ${CLOUD_GLSL}
      }`,
    );
  };
  material.customProgramCacheKey = () => `weather-${grime}-${variation}-${streaks}`;
  return material;
}

/**
 * Leaves, crops and grass: wind sway, and the same shading on both sides of a card
 * (its normals already point the way the light should fall).
 */
export function foliage(material, { sway = 0.08, height = 1, flutter = 0.015 } = {}) {
  material.onBeforeCompile = (shader) => {
    addWorldPosition(shader);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        {
          vec3 origin = vec3(0.0);
          #ifdef USE_INSTANCING
            origin = instanceMatrix[3].xyz;
          #endif
          float bend = pow(clamp(transformed.y / ${height.toFixed(2)}, 0.0, 1.4), 2.0);
          float phase = uTime * 1.6 + origin.x * 0.31 + origin.z * 0.23;
          float gust = 0.65 + 0.35 * sin(uTime * 0.37 + origin.x * 0.05);
          transformed.x += sin(phase) * gust * bend * ${sway.toFixed(3)};
          transformed.z += cos(phase * 0.77) * gust * bend * ${(sway * 0.6).toFixed(3)};
          transformed.y += sin(uTime * 4.3 + transformed.x * 6.0 + transformed.z * 5.0) * ${flutter.toFixed(3)} * bend;
        }`,
      );
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <normal_fragment_begin>',
        THREE.ShaderChunk.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0'),
      )
      .replace('#include <color_fragment>', `#include <color_fragment>\n{ ${CLOUD_GLSL} }`);
  };
  material.customProgramCacheKey = () => `foliage-${sway}-${height}-${flutter}`;
  return material;
}
