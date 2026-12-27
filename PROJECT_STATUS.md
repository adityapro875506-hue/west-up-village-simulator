# Project status

Last updated: 2026-12-28. Phase 2 is in a pull request for review; it is **not** declared complete.

## Completed (implemented and tested in CI)

- Rendering through Three.js r187 (`WebGLRenderer`, `Scene`, `PerspectiveCamera`); no separate
  WebGL drawing code
- Rapier: world, fixed and loose bodies, colliders, fixed-step updates, meshes following bodies
- Phase 1 play: walking (touch and keyboard), jumping, walls, camera collision, pond bed, pause
- Poly Haven photo textures, rigged farmer with idle and walk blending, leafy trees and crops
- Day and night with street lamps; Low and Medium stay inside the draw budgets

## Implemented, checked only by screenshot

Richer house, shop, temple and terrain detail, pond water, reeds, sky, clouds, golden hour.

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
  (Water, Lamps, CulledInstances, vegetation/), `src/player/CharacterModel.js`,
  `scripts/fetch-assets.mjs`, `scripts/assets.json`, `assets/models/villager.glb`,
  `tests/browser/shots.mjs`
- Changed: `core/`, `player/`, `rendering/`, `world/`, `save/SettingsStore.js`, `ui/HUD.js`,
  tests, the workflow, documents
- Before Phase 1, `main` held only `README.md` and `LICENSE`.

## Next task

Phone test (checklist in [KNOWN_ISSUES.md](KNOWN_ISSUES.md)), then fix what it shows.
