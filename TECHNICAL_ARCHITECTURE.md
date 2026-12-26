# Technical architecture

JavaScript ES modules, Three.js 0.187.0 (WebGL2), `@dimforge/rapier3d-compat` 0.19, Vite 8.4.

## Modules (`src/`)

| Folder | Responsibility |
| --- | --- |
| `core/` | `Game` wires systems together, `GameLoop` runs the fixed step, `Config` holds tuning |
| `rendering/` | Renderer, sky, lights, fog, procedural materials |
| `physics/` | Rapier world: static colliders, loose bodies, ray queries |
| `player/` | Capsule controller, motion rules, model, animation, orbit camera |
| `input/` | One `InputManager`; touch and desktop controls feed it |
| `world/` | Layout as plain data, then builders that turn it into meshes and colliders |
| `ui/` | Start card, pause menu, performance readout |
| `save/` | Versioned settings with safe fallbacks |

Rules that keep it maintainable:

- Gameplay reads `InputManager` actions, never raw events.
- Placement data (`villageLayout.js`) has no rendering imports, so it can be unit tested.
- Each builder adds visuals and their colliders together, so they cannot drift apart.

## Loop and physics

Physics and movement run at a fixed 60 Hz (at most 5 steps per frame); rendering
interpolates between steps. The player is a kinematic capsule on Rapier's character
controller (auto-step 0.35 m, ground snap 0.3 m, climbs up to 48°). The camera casts five
rays to keep a small volume around the lens clear.

## Skill utilization plan

| Area | Skill | When |
| --- | --- | --- |
| Scene, renderer, loop | `threejs-scene-setup` | Used in Phase 1 |
| Lights, materials, shadows | `threejs-materials-lighting` | Used in Phase 1, again in Phase 2 |
| Physics | `threejs-impl-physics` | Used in Phase 1; vehicles in Phase 5 |
| Camera and input | `camera-systems`, `input-systems` | Used in Phase 1 |
| Reference starter patterns | `threejs-game` | Consulted in Phase 1 |
| Models | `threejs-gltf-loading`, `free-3d-models`, `create-game-assets` | Phase 2 |
| Interface | `game-ui-ux` | Phase 2 and 7 |
| NPCs and animals | `game-ai`, `ai-behavior-trees-utility-ai` | Phases 3 and 4 |
| Weather, water, sound | `shader-programming`, `game-visuals`, `audio-design` | Phase 6 |
| Save and progression | `save-systems` | Phase 7 |
| Testing | `web-game-playtest` | Every phase |

Where skills disagreed with the project rules, the project rules won: Rapier rather than
cannon-es, and our own module layout with a realistic direction rather than a low-poly kit.

## Android performance strategy

In place:

- Three quality presets (resolution, antialiasing, shadows, shadow map size, crop density,
  view distance). Phones start on low or medium depending on memory and CPU cores.
- Static geometry merged by material and 48 m map cell, so off-screen cells are culled.
- Trees and crops are instanced.
- Capped fixed-step loop, so a slow frame cannot spiral.
- On-screen counter (pause menu → "Show performance numbers").

Measured in CI at the start point, draw calls including the shadow pass:

| Preset | Draw calls | Triangles |
| --- | --- | --- |
| Low | 85 | 152k |
| Medium | 139 | 262k |
| High | 139 | 294k |

Also: 9 physics bodies and 260 colliders. Frame rate on phones is **not yet measured**.

Working budgets: medium at most 150 draw calls and 300k triangles; low at most 100 and
170k. Medium is already close, so Phase 2 must add level of detail and distance culling
before adding detailed models.

Planned: LOD, KTX2 texture and Meshopt mesh compression, adaptive resolution, AI updated by
distance, region streaming when the world grows.

## Delivery

`.github/workflows/deploy.yml` tests and builds every pull request. Pushes to `main` also
publish `dist/` to GitHub Pages. Failures are copied into the check's annotations.
