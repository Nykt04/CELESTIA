# CELESTIA // N-Body Gravity Sandbox & Astrophysics Study Guide

An interactive Three.js 3D Solar System, Newtonian gravity physics sandbox, and student astrophysics study tool featuring real pairwise N-body orbital mechanics, NASA planetary textures, complete 5-tab scientific dossiers (including the Sun), an interactive Study Guide with live lab experiments & quiz, and procedural Web Audio scientific background music.

## Features
- **Student Study Guide (`STUDY GUIDE` / `G`)**:
  - **Laws & Equations**: Clear explanations of Newton's Law of Universal Gravitation, Kepler's Three Laws, circular vs. escape velocity, specific orbital energy (`ε`), eccentricity, and 3D vector color keys.
  - **Interactive Live Labs**: One-click 3D experiments for Zero Gravity (Newton's 1st Law), 1.4× Solar Mass (Keplerian Ellipses), and Earth Escape Velocity (`ε ≥ 0`).
  - **Clickable Solar Atlas**: Side-by-side comparison table of the Sun and all 8 planets — click any row to jump directly to that body and inspect its dossier.
  - **Quick Quiz**: 5-question astrophysics & orbital mechanics self-check with instant explanations and score tracking.
- **Complete 5-Tab Scientific Dossiers**: Every Solar System body (Sun + Mercury–Neptune) includes live physics & contextual law notes, stellar/planetary interior geology, physical specs, atmospheric/elemental breakdown, and real space missions.
- **Procedural Scientific Ambient Music (`audio.js`)**: Zero-dependency Web Audio API space-documentary soundtrack with a breathing D-Lydian synth pad, warm sub-bass, and shimmering crystalline arpeggios routed through stereo feedback delay, with volume control and mute toggle (`M`).
- **Velocity Verlet N-Body Gravity (`physics.js`)**: Symplectic, sub-stepped pairwise Newtonian gravity with momentum-conserving collision merges (or pass-through), dynamic orbit trails (`TRAILS`), live 3D velocity & acceleration vectors (`VECTORS` / `V`), and a 1,800-body gravity-reactive asteroid belt.
- **Add Bodies & Tweak Mass / Velocity**: Spawn Rocky planets, Gas Giants, Comets, or emissive Rogue Stars via coordinates, auto-circular orbit, or click-and-drag slingshot placement (`+ ADD` / `A`), and tweak any body's mass, `(Vx, Vy, Vz)` velocity, or pin state live.

## Files
- `index.html` — Three.js scene, lighting, animation loop, vector arrows, Study Guide, dossiers, and sandbox HUD.
- `physics.js` — Pure ES module for 3D vector math, pairwise gravity, Velocity Verlet integration, collision merges, and orbital metrics.
- `audio.js` — Pure ES module Web Audio API scientific ambient music engine.
- `physics.test.js` & `audio.test.js` — Node built-in unit tests.
- `textures/` — Local NASA planetary surface, bump, specular, cloud, and ring maps.

## Running Locally & Testing
Serve the folder with any static HTTP server (ES modules require HTTP rather than `file://`):

```bash
npx serve .
```

Run the unit tests (Node 18+):

```bash
node --test physics.test.js audio.test.js
```

## Hotkeys
- `0–8` Target Sun (`0`) or Mercury–Neptune (`1–8`)
- `G` Open / Close Study Guide
- `M` Toggle Scientific Background Music
- `Space` Play / Pause
- `A` Open / Close Add Body Sandbox
- `V` Toggle 3D Velocity & Gravity Vectors
- `L` Toggle Observatory Fill Light
- `C` Toggle Cinematic Tour
- `R` Reset Simulation · `O` Reset Camera · `Esc` Close / Exit
