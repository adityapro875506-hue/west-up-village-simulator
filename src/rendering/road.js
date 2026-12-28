// Road wear drawn in the shader: wheel tracks, patch repairs, broken dusty edges and damp
// puddles that mirror the sky. Positions come from the world, so the geometry stays flat.
import { addWorldPosition, CLOUD_GLSL } from './surface.js';

/**
 * `across` is a GLSL expression giving -1..1 from one edge of the road to the other,
 * in terms of vWorldSurface.
 */
export function roadSurface(material, { name, across, wet = 0.5, dust = 0.6 }) {
  material.onBeforeCompile = (shader) => {
    addWorldPosition(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        float roadWet = 0.0;
        {
          vec2 at = vWorldSurface.xz;
          float c = clamp(${across}, -1.0, 1.0);
          float broad = valueNoise(at * 0.23);
          float mid = valueNoise(at * 0.9 + 11.0);
          float fine = valueNoise(at * 5.0);
          // Two smoothed, darker tracks where wheels run.
          float track = 1.0 - smoothstep(0.08, 0.26, abs(abs(c) - 0.45) + (mid - 0.5) * 0.12);
          diffuseColor.rgb *= 1.0 - track * 0.14;
          // Darker repair patches.
          diffuseColor.rgb *= 1.0 - step(0.72, valueNoise(floor(at * vec2(0.9, 0.55)) * 0.37)) * 0.16;
          diffuseColor.rgb *= 0.88 + broad * 0.26;
          // Sand blown in from the edges.
          float edge = smoothstep(0.55, 1.0, abs(c) + (mid - 0.5) * 0.7 + (fine - 0.5) * 0.25);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.27, 0.19, 0.11) * (0.8 + fine * 0.4), edge * ${dust.toFixed(2)});
          float pool = valueNoise(at * 0.42 + 5.3) * 0.75 + mid * 0.25 + track * 0.1 + abs(c) * 0.06;
          roadWet = smoothstep(0.56, 0.66, pool) * ${wet.toFixed(2)};
          diffuseColor.rgb *= 1.0 - smoothstep(0.47, 0.63, pool) * ${wet.toFixed(2)} * 0.45;
          ${CLOUD_GLSL}
        }`,
      )
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.04, roadWet);')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, roadWet));');
  };
  material.customProgramCacheKey = () => `road-${name}-${wet}-${dust}`;
  return material;
}
