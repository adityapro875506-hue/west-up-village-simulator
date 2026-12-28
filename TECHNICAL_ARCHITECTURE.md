# Technical architecture

JavaScript ES modules, Three.js 0.187.0 (WebGL2), `@dimforge/rapier3d-compat` 0.19, Vite 8.4.

## Modules (`src/`)

| Folder | Responsibility |
| --- | --- |
| `core/` | `Game` wires systems together, `GameLoop` runs the fixed step, `Config` holds tuning |
| `assets/` | Loads textures and GLB files; anything missing falls back |
| `rendering/` | Renderer, sky, day cycle, lights, fog, materials, dust |
| `npc/` | Villagers: one-mesh recoloured characters, walking paths, sitting pose |
| `physics/` | Rapier world: static colliders, loose bodies, ray queries |
| `player/` | Capsule controller, motion rules, GLB or fallback figure, animation, orbit camera |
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

- Four presets (Low, Medium, High, Ultra). Phones start on Low or Medium by memory and cores.
- Resolution drops down to 64% when the frame rate is low.
- Static geometry merged by material into one village-wide cell (culling finer cells cost more
  draw calls than it saved).
- Each person is one skinned mesh (one draw call); animation stops beyond view range.
- Props and cattle are baked into the static batch, adding no draw calls.
- Instanced plants with per-cell frustum and distance culling; near and far versions of trees.
- Capped fixed-step loop, and an on-screen counter in the pause menu.

Measured in CI at the start point, draw calls including the shadow pass:

| Preset | Draw calls | Triangles |
| --- | --- | --- |
| Low | 55 | 137k |
| Medium | 85 | 245k |
| High | 89 | 257k |
| Ultra | 89 | 274k |

Budgets checked by the browser test: Low 130 calls and 220k triangles, Medium 150 and 300k.
Frame rate on phones is **not yet measured**.

Planned: KTX2 textures, Meshopt-compressed models, distance-based AI, region streaming.

## Delivery

`.github/workflows/deploy.yml` tests and builds every pull request, and uploads browser-test and
before/after screenshots as workflow artifacts. A separate `preview` job may create check runs
(small screenshot copies for review tools); no job can write to the repository's contents.
Tone mapping is Khronos Neutral, which keeps sunny colours better than ACES did. Pushes to `main` also
publish `dist/` to GitHub Pages. Failures are copied into the check's annotations.
