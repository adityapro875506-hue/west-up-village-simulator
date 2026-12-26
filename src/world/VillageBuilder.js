import { buildBusStop, buildHouse, buildSchool, buildShop, buildTeaStall, buildTemple, charpai } from './Buildings.js';
import { Frame } from './Frame.js';
import { buildChabutra, buildDrains, buildHandpump, buildLooseProps, buildPoles } from './Props.js';
import { StaticBatcher } from './StaticBatcher.js';
import { buildTerrain } from './Terrain.js';
import { buildVegetation } from './Vegetation.js';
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
      main ? materials.concrete : materials.paving,
      [road.maxX - road.minX, 0.04, road.maxZ - road.minZ],
      [(road.minX + road.maxX) / 2, y, (road.minZ + road.maxZ) / 2],
      0xffffff,
      { castShadow: false },
    );
  }
}

export function buildVillage({ scene, physics, materials, preset }) {
  const context = { scene, physics, materials, batcher: new StaticBatcher() };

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

  context.batcher.build(scene);
  vegetation.setDensity(preset.vegetationDensity);
  return vegetation;
}
