# Project status

Last updated: 2026-12-28. Phase 2 is in a pull request for review; it is **not** declared complete.

## Completed (implemented and tested in CI)

- Rendering through Three.js r187 (`WebGLRenderer`, `Scene`, `PerspectiveCamera`); no separate
  WebGL drawing code
- Rapier: world, fixed and loose bodies, colliders, fixed-step updates, meshes following bodies
- Phase 1 play: walking (touch and keyboard), jumping, walls, camera collision, pond bed, pause
- Poly Haven photo textures, rigged villager model (kurta-pajama player) with idle and walk blending, leafy trees and crops
- Day and night with street lamps; Low and Medium stay inside the draw budgets
- Toward the owner's target picture: villagers (walking, standing, sitting), tractor with
  driver, motorcycle, car, buffalo and cow, kirana store front, flag, mustard fence, temple
  spire, water tower, fuller trees, sunnier sky, new title card

## Implemented, checked only by screenshot

Villagers and their poses, vehicles, cattle, shop, temple, water tower, pond water and steps,
terrain detail, sky, clouds, golden hour.

## Implemented, not tested

Run animation blend, High and Ultra looks on real hardware, dust particles, wind motion,
ripples while wading, adaptive resolution, changing graphics or time of day from the menu by
touch, fullscreen and safe areas, the Pages deploy job (runs only after a merge).

## Partially implemented

- Character: a stylised low-poly model, not a realistic final character; no jump clip
- Level of detail for trees and crops only; no model or texture GPU compression

## Not done

SSAO, cascaded shadows, contact shadows, god rays, planar reflections, interiors.

## Blocked

Frame rate, heat and memory on a real Android phone: only the owner can measure them.

## Tests

`npm test` (unit), `npm run build`, `tests/browser/smoke.mjs` (play, rendering, physics,
budgets) and `tests/browser/shots.mjs` (before/after views). CI has no GPU: it proves
behaviour, not speed.

## Modified files (Phase 2)

- New: `src/assets/`, `src/rendering/` (surface, materials, daylight, Sky, Dust), `src/world/`
  (Water, Lamps, CulledInstances, StreetLife, vegetation/), `src/npc/`,
  `src/player/CharacterModel.js`,
  `scripts/fetch-assets.mjs`, `scripts/assets.json`, `assets/models/villager.glb`,
  `tests/browser/shots.mjs`
- Changed: `core/`, `player/`, `rendering/`, `world/`, `save/SettingsStore.js`, `ui/HUD.js`,
  tests, the workflow, documents
- Before Phase 1, `main` held only `README.md` and `LICENSE`.

## Next task

Phone test (checklist in [KNOWN_ISSUES.md](KNOWN_ISSUES.md)), then fix what it shows. After
that: more varied people (women, children), vehicles that can be driven, animals that move.

## 2026-12-28: new player character

Implemented and CI-tested (PR #3): dhoti model with Mixamo idle, walk, run. 27/27 browser checks pass, including transitions on a phone-sized viewport. Medium 101 draw calls / 266k triangles; some High views reach 340k (over the 300k target). Not tested: physical phone. Next: owner phone test.

## Houses and roads pass (2026-12-29, PR #4, not merged)

- **Implemented and tested in CI:** rebuilt house facades (`src/world/House.js`), asphalt main road and brick lanes with wear and puddles (`src/rendering/road.js`), wall streaks, night haze, lamp shafts. 21 unit tests pass; Medium 111 draw calls / 289,470 triangles, Low 72 / 169,776.
- **Partially implemented:** shop, tea stall, temple and school are unchanged. Medium has about 10,000 triangles of headroom left.
- **Not tested:** physical Android phone (FPS, heat, memory).
