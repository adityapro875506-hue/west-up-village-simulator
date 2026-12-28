// The ground (dirt, grass and field soil blended by place), road shoulders and colliders.
import * as THREE from 'three';
import { createRandom, smoothstep } from '../core/mathUtils.js';
import { addWorldPosition, CLOUD_GLSL } from '../rendering/surface.js';
import { POND, TERRAIN, terrainHeight } from './terrainHeight.js';
import { FIELDS, ROADS, WORLD } from './villageLayout.js';

/** Writes the dirt / grass / soil weights for a point. */
function splatAt(x, z, out) {
  const far = smoothstep(30, 56, Math.max(Math.abs(x) * 0.9, Math.abs(z)));
  const patch = Math.sin(x * 0.21 + Math.sin(z * 0.17) * 2) * Math.sin(z * 0.19 + Math.sin(x * 0.11));
  const offRoad = ROADS.every((r) => x < r.minX - 1.2 || x > r.maxX + 1.2 || z < r.minZ - 1.2 || z > r.maxZ + 1.2);
  let grass = offRoad ? Math.min(1, far + smoothstep(0.15, 0.7, patch)) : 0;
  let soil = 0;
  if (FIELDS.some((f) => x >= f.minX - 0.5 && x <= f.maxX + 0.5 && z >= f.minZ - 0.5 && z <= f.maxZ + 0.5)) {
    soil = 1;
    grass = 0;
  }
  out[0] = Math.max(0, 1 - grass - soil);
  out[1] = grass;
  out[2] = soil;
}

function groundMaterial(materials) {
  const dirt = materials.maps('dirt');
  const grass = materials.maps('grass').diff;
  const soil = materials.maps('soil').diff;
  const material = new THREE.MeshStandardMaterial({
    map: dirt.diff,
    normalMap: dirt.nor ?? null,
    vertexColors: true,
    roughness: 0.97,
  });
  material.name = 'ground';
  material.onBeforeCompile = (shader) => {
    addWorldPosition(shader);
    shader.uniforms.uGrass = { value: grass };
    shader.uniforms.uSoil = { value: soil };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec3 splat;\nvarying vec3 vSplat;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSplat = splat;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uGrass;\nuniform sampler2D uSoil;\nvarying vec3 vSplat;')
      .replace(
        '#include <map_fragment>',
        `{
          vec2 at = vWorldSurface.xz;
          float ragged = valueNoise(at * 1.3) * 0.65 + valueNoise(at * 4.1) * 0.35 - 0.5;
          float g = smoothstep(0.32, 0.68, vSplat.y + ragged * 0.9 * min(1.0, vSplat.y * 8.0));
          float s = smoothstep(0.32, 0.68, vSplat.z + ragged * 0.5 * min(1.0, vSplat.z * 8.0));
          float d = max(0.0, 1.0 - g - s);
          vec3 ground = texture2D(map, vMapUv).rgb * d
            + texture2D(uGrass, vMapUv * 1.27).rgb * g
            + texture2D(uSoil, vMapUv * 0.81).rgb * s;
          ground /= max(d + g + s, 0.001);
          ground *= 0.78 + 0.44 * valueNoise(at * 0.11 + 3.7); // broad patches hide the tiling
          diffuseColor.rgb *= ground;
          ${CLOUD_GLSL}
        }`,
      );
  };
  material.customProgramCacheKey = () => 'ground';
  return material;
}

/** Dusty, ragged earth creeping over both edges of every road. */
function buildShoulders(scene, materials) {
  const positions = [];
  const colors = [];
  const uvs = [];
  const random = createRandom(9);
  const crosses = (road, x, z) =>
    ROADS.some((o) => o !== road && x > o.minX - 0.05 && x < o.maxX + 0.05 && z > o.minZ - 0.05 && z < o.maxZ + 0.05);

  for (const road of ROADS) {
    const along = road.maxX - road.minX > road.maxZ - road.minZ;
    const [from, to] = along ? [road.minX, road.maxX] : [road.minZ, road.maxZ];
    for (const side of [-1, 1]) {
      const edge = side < 0 ? (along ? road.minZ : road.minX) : along ? road.maxZ : road.maxX;
      let previous = null;
      for (let s = from; s <= to + 0.01; s += 0.8) {
        const rows = [
          [-random(0.15, 0.55), 0],
          [0.04, 0.95],
          [random(0.45, 1.15), 0],
        ].map(([offset, alpha]) => {
          const across = edge + offset * side;
          const [x, z] = along ? [s, across] : [across, s];
          return { x, y: terrainHeight(x, z) + 0.024, z, alpha };
        });
        if (previous && !crosses(road, rows[1].x, rows[1].z)) {
          for (let band = 0; band < 2; band += 1) {
            const [a, b, c, d] = [previous[band], previous[band + 1], rows[band], rows[band + 1]];
            const up = (along ? side : -side) > 0;
            for (const v of up ? [a, b, c, c, b, d] : [a, c, b, c, d, b]) {
              positions.push(v.x, v.y, v.z);
              colors.push(1, 0.95, 0.86, v.alpha);
              uvs.push(v.x / 2.5, v.z / 2.5);
            }
          }
        }
        previous = rows;
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 4));
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({
    map: materials.maps('dirt').diff,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.receiveShadow = true;
  scene.add(mesh);
}

export function buildTerrain({ scene, physics, materials }) {
  const geometry = new THREE.PlaneGeometry(TERRAIN.size, TERRAIN.size, TERRAIN.segments, TERRAIN.segments);
  geometry.rotateX(-Math.PI / 2);

  const position = geometry.attributes.position;
  const uv = geometry.attributes.uv;
  const colors = new Float32Array(position.count * 3);
  const splat = new Float32Array(position.count * 3);
  const weights = [0, 0, 0];
  const random = createRandom(3);
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const z = position.getZ(i);
    position.setY(i, terrainHeight(x, z));
    splatAt(x, z, weights);
    splat.set(weights, i * 3);
    const wet = Math.hypot(x - POND.x, z - POND.z) < POND.radius + 0.8 ? 0.52 : 1;
    const shade = random(0.94, 1.06) * wet;
    colors.set([shade, shade, shade], i * 3);
    uv.setXY(i, x / 2.6, z / 2.6);
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('splat', new THREE.BufferAttribute(splat, 3));
  geometry.computeVertexNormals();

  const mesh = new THREE.Mesh(geometry, groundMaterial(materials));
  mesh.receiveShadow = true;
  scene.add(mesh);
  // The collider uses the very same triangles, so feet and ground always agree.
  physics.addTrimesh(new Float32Array(position.array), new Uint32Array(geometry.index.array));
  buildShoulders(scene, materials);

  const edge = WORLD.halfSize;
  for (const side of [-1, 1]) {
    physics.addBoundary({ x: side * (edge + 0.5), y: 5, z: 0, halfX: 0.5, halfY: 6, halfZ: edge + 1 });
    physics.addBoundary({ x: 0, y: 5, z: side * (edge + 0.5), halfX: edge + 1, halfY: 6, halfZ: 0.5 });
  }
}
