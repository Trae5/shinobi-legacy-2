# Shinobi Legacy 2 — Remastered (Main Project)

**Role:** Main/live development repository for Shinobi Legacy Remastered.  
**Status:** Main project · default branch: `main`

This repository is the primary home for the Remastered game. Test changes should be validated in the separate **shinobi-legacy-2-test** repository before being promoted here.

## Project notes
- The README currently documents a pre-alpha Three.js character/camera slice; verify this overview against the current playable build when updating it.
- Three.js r160 is vendored in `/lib` (no CDN dependency), according to the existing project notes.
- Controls documented in the existing notes: WASD movement, drag orbit, scroll zoom, camera presets 1/2/3 (follow, shoulder, cinematic).
- The archived build is described as playable under `/classic`.

## Repository workflow
1. Keep this repository as the main project.
2. Test risky or experimental changes in **shinobi-legacy-2-test** first.
3. Promote only verified changes to the main project.
4. Keep release/version notes current and distinguish test builds from live builds.

## Related repositories
- [Test build](https://github.com/Trae5/shinobi-legacy-2-test) — experimental validation only.
- [Legacy archive](https://github.com/Trae5/shinobi-legacy) — older project archive.
- [Legacy source/server archive](https://github.com/Trae5/shinobi-legacy-game) — older source snapshot and server/build tooling.

Studio Ashfall · Shinobi Saga