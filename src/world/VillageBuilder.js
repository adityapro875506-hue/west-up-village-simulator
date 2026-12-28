import * as THREE from 'three';
import { buildBusStop, buildSchool, buildShop, buildTeaStall, buildTemple, charpai } from './Buildings.js';
import { Frame } from './Frame.js';
import { buildHouse } from './House.js';
import { buildLamps } from './Lamps.js';
import { buildChabutra, buildDrains, buildHandpump, buildLooseProps, buildPoles } from './Props.js';
import { StaticBatcher } from './StaticBatcher.js';
import { buildTerrain } from './Terrain.js';
import { buildVegetation } from './Vegetation.js';
import { createWater } from './Water.js';
import { buildStreetLife } from './StreetLife.js';
import { HOUSES, PLACES, ROADS } from './villageLayout.js';

/** The lanes sit slightly lower than the main road so crossings do not flicker. */
function buildRoads(context) {
  const { materials } = context;
  const frame = new Frame(context, 0, 0);
  for (const road of ROADS) {
    const main = road.surface === 'concrete';
    // Box tops sit 2 cm (main road) and 1.4 cm (lanes) above the flat ground.
    const y = main ? 0 : -0.006;
    frame.box(
      main ? materials.road : materials.lane,
      [road.maxX - road.minX, 0.04, road.maxZ - road.minZ],
      [(road.minX + road.maxX) / 2, y, (road.minZ + road.maxZ) / 2],
      0xffffff,
      { castShadow: false },
    );
  }
}

/**
 * Builds the whole village. The returned object keeps the moving and culled parts up to
 * date; `environment` supplies the sky colours and tells the lamps when it is night.
 */
export function buildVillage({ scene, physics, materials, preset, environment, assets }) {
  // One cell covers the whole village: with this many materials, finer cells cost more
  // draw calls than the culling saves, and triangles are well inside the budget.
  const context = { scene, physics, materials, batcher: new StaticBatcher(180) };

  buildTerrain(context);
  buildRoads(context);
  buildDrains(context);

  for (const spec of HOUSES) {
    buildHouse(context, new Frame(context, spec.x, spec.z, spec.yaw), spec);
  }
  const place = (name, build) => {
    const spec = PLACES[name];
    build(context, new Frame(context, spec.x, spec.z, spec.yaw), spec);
  };
  place('shop', buildShop);
  place('teaStall', buildTeaStall);
  place('temple', buildTemple);
  place('school', buildSchool);
  place('busStop', buildBusStop);
  charpai(context, new Frame(context, -4.2, 18.2), 0, 0);

  buildPoles(context);
  buildHandpump(context);
  buildChabutra(context);
  const vegetation = buildVegetation(context);
  buildLooseProps(context);
  const lamps = buildLamps(context);
  const driver = buildStreetLife(context, assets);
  const water = createWater(scene, environment.uniforms);
  environment.onNight.push((night) => lamps.setNight(night));

  context.batcher.build(scene);

  let settings = preset;
  const frustum = new THREE.Frustum();
  const view = new THREE.Matrix4();
  return {
    driver,
    setPreset(next) {
      settings = next;
    },
    update(camera, focus) {
      camera.updateMatrixWorld();
      frustum.setFromProjectionMatrix(view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      vegetation.update(frustum, camera.position, settings);
      water.update(focus);
    },
  };
}
