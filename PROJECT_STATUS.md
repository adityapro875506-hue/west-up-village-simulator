# Project status

Last updated: 2026-12-26

## Repository audit (before Phase 1)

`main` held a single commit (`006eeb2`, "Initial commit") with `README.md` and an MIT
`LICENSE`. There was no source code, build configuration, asset or CI workflow, so there
was nothing broken and nothing to preserve beyond those two files.

## How things were tested

GitHub Actions installs the real libraries, runs the unit tests, builds with Vite and drives
the built game in headless Chrome (`tests/browser/smoke.mjs`). That machine has no GPU, so
it proves behaviour, not speed. **Nothing has been tested on a physical Android phone yet,
and nobody has reviewed how the scene looks on a real screen.**

## Implemented and tested in CI

- Boots, builds the village and draws it, with no console errors
- Player stands on terrain, walks (touch and keyboard), jumps and lands
- House walls stop the player; the camera pulls in and does not pass through them
- A loose pot can be pushed; loose objects do not fall through the ground
- Terrain collision follows the pond bed
- Pause menu pauses; no touch buttons on desktop
- Unit tests: maths, fixed-step loop, joystick, player motion, saved settings, village
  layout rules (no overlapping buildings, fields, pond or roads)

## Implemented, not tested

- Run button and camera drag/pinch with the real libraries (checked only with stand-in
  libraries during development: run and drag passed, pinch was not exercised)
- Changing camera speed, saving settings, "Return to start point" (same: stand-ins only)
- Fullscreen and landscape lock on phones, safe-area layout on notched screens
- The GitHub Pages deploy job (runs only after a merge into `main`)

## Partially implemented

- Village: exteriors only. No interiors, doors do not open, shops are not usable.
- Character: procedural stand-in figure with procedural walk and run animation.
- Saving: settings only, not position or world state.
- Water: a flat pond surface, with no interaction or effects.

## Planned

NPCs, animals, vehicles, weather, day and night, audio, interactions, economy, farming, map.
See [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md).

## Blocked

Nothing. Waiting on the owner: enable GitHub Pages and merge the Phase 1 pull request.

## Next milestone

Phone test of Phase 1 (checklist in [KNOWN_ISSUES.md](KNOWN_ISSUES.md)), then Phase 2.
