# west-up-village-simulator
A realistic 3D open-world rural Western Uttar Pradesh village simulator.

Built with Three.js, Rapier.js and Vite. Android phones first, desktop browsers second.

**Current stage:** Phase 2, realism and visuals. See [PROJECT_STATUS.md](PROJECT_STATUS.md).

## Play

After GitHub Pages is enabled (Settings → Pages → Source: **GitHub Actions**), every change
merged into `main` is published at:

https://adityapro875506-hue.github.io/west-up-village-simulator/

## Controls

| Action | Phone | Desktop |
| --- | --- | --- |
| Walk | Left side of the screen: drag | W A S D or arrow keys |
| Run | **Run** button (on/off) | Hold Shift |
| Jump | **Jump** button | Space |
| Look | Right side of the screen: drag | Mouse (click to capture) or drag |
| Zoom | Pinch on the right side | Mouse wheel |
| Pause | Pause button | Esc or P |

## Develop

Needs Node 22.12 or newer.

```bash
npm install
npm run dev      # local server
npm test         # unit tests
npm run build    # production build in dist/
```

## Screenshots

Each pull request run uploads `before-after` and `smoke-shots` artifacts: open the pull
request → **Checks** → **Summary** → **Artifacts**.

## Project documents

- [PROJECT_STATUS.md](PROJECT_STATUS.md): what is done, tested and pending
- [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md): structure, skills, performance strategy
- [DEVELOPMENT_ROADMAP.md](DEVELOPMENT_ROADMAP.md): milestones
- [ASSET_LICENSES.md](ASSET_LICENSES.md): assets, libraries and licensing rules
- [KNOWN_ISSUES.md](KNOWN_ISSUES.md): limitations and the Android test checklist

MIT licensed. See [LICENSE](LICENSE).
