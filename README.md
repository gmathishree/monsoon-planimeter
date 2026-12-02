# G1515: Monsoon Planimeter

**Genre:** Strategy | **Difficulty:** Medium | **Core Mechanic:** Terrace-Sluice Planimeter (Trace-Driven Strategy)

In hillside paddy sluices, trace **Boundary Wheels** around **terrace-sluice planimeter** mechanisms to enclose exact territory areas on a grid as **mirror panels rotate 45°** whenever a switch is toggled—aligning calibration beams and diverting overflowing **monsoon runoff** away from your survey path.

---

## Key Features & Mechanics

- **Exact Terrace Planimeter Math:** Uses Green's theorem / the Shoelace polygon area formula to compute live enclosed territory area in square grid units as you trace simple closed loops around Planimeter Anchor Nodes (with single-step backtracking and live area dial feedback).
- **45° Rotating Mirror Panels & Sluice Switches:** Toggling a sluice switch rotates its linked mirror panel(s) in exact **45° increments**, simultaneously redirecting:
  1. **Optical Planimeter Calibration Beams** required to energize downstream nodes (`Node B`, `Node C`).
  2. **Overflowing Monsoon Runoff Currents** away from paddy terraces and into valley **Drains**.
- **Active Monsoon Runoff & Sprite Collisions:** Sluice gates telegraph incoming surges with warning chevrons before firing droplets across the terrace. Direct droplet hits and standing in deeply flooded paddy cells drain **Boundary Wheel Integrity**, while uncontained paddy flooding raises **Monsoon Basin Overflow**.
- **Single-Screen 2D HTML5 Canvas Scene:** Custom `1120×680` HiDPI Canvas renderer with integrated HUD (live Planimeter Dial, Integrity & Overflow meters, multi-node checklist, 45° mirror readouts, surveyor log, and tactical/guided hints), procedural Web Audio sound effects, clear Win/Lose overlays, and instant restart.

---

## Stages

### Level 1: Calm Terrace Sluices (Guided Starter Stage)
- **Grid:** `12 × 8` hillside paddy section with a calm eastern sluice trickle.
- **Goal:** Practice tracing exact areas and rotating a 45° mirror panel with live 3-step guided cues:
  1. Lock **Node A** `(2,2)` with an enclosed area of **6 sq units**.
  2. Toggle **Switch S1** `(5,3)` to rotate **Mirror M1** by **45°** (`180° → 225°`), aligning the survey beam onto **Node B**.
  3. Lock **Node B** `(7,5)` with an enclosed area of **4 sq units**.

### Level 2: Monsoon Cascade Terraces (Advanced Multi-Node Stage)
- **Grid:** `14 × 9` multi-terrace basin under active monsoon surges from three sluice gates (`G-WEST`, `G-NORTH`, `G-EAST`).
- **Goal:** Enclose exact territory areas across **3 Planimeter Nodes** while rapidly repositioning and rotating 45° mirror panels:
  - **Node A** `(2,2)` — Target area **6 sq units**
  - **Node B** `(7,4)` — Target area **9 sq units** (requires beam alignment via **S1 → M1**)
  - **Node C** `(10,7)` — Target area **4 sq units** (requires beam alignment via **S2 → M2**)
  - **Switch S3** `(5,6)` rotates runoff deflectors **M3** & **M4** by **45°** simultaneously to channel surging runoff safely into valley drains.

---

## Controls

| Action | Keyboard | Mouse |
| :--- | :--- | :--- |
| Move / Trace Boundary Wheel | `WASD` or `Arrow Keys` | Click vertex along straight path or click-and-drag |
| Toggle Nearby Sluice Switch (`±45°`) | `Space` or `E` | Click directly on a Sluice Switch |
| Clear Active Trace Ribbon | `Esc` or `C` | — |
| Instant Restart | `R` | Click `Reset (R)` in top HUD or Restart button |
| Switch Level 1 / Level 2 | `1` / `2` | Click `Lvl 1` / `Lvl 2` in top HUD |
| Pause / Mute Audio | `P` / `M` | Click `Audio` button in top HUD |

---

## Running Locally

Zero external runtime dependencies are required—only a static HTTP server and a modern browser:

```bash
npm run serve
# or: python -m http.server 8080
```

Then open `http://localhost:8080` in your browser.

---

## Running Tests

Requires **Node.js 18+** (uses built-in `node:test` and `node:assert`):

```bash
npm test
```

The test suite verifies:
- `tests/planimeter.test.js` — Shoelace area math, simple closed-loop validation, walkability, backtracking, and beam-gated node locking.
- `tests/mirrors.test.js` — 8-direction 45° specular reflection, switch cooldowns, Level 2 beam routing, and runoff deflector rotation.
- `tests/simulation.test.js` — Full Level 1 & Level 2 headless playthroughs, runoff collision integrity loss, 100% overflow breach, and instant restart.

---

## Project Structure

```text
├── index.html                      # Single-screen Canvas host page
├── styles.css                      # Responsive viewport layout & accessibility focus styles
├── package.json                    # Scripts for serving and running Node tests
├── src/
│   ├── main.js                     # Canvas HiDPI setup & requestAnimationFrame loop
│   ├── game.js                     # Game session state machine & action handlers
│   ├── constants.js                # Grid layout, 45° direction vectors, palette & tuning
│   ├── state.js                    # Level state factory & grid metrics
│   ├── levels.js                   # Level 1 (guided) & Level 2 (multi-node) definitions
│   ├── planimeter.js               # Shoelace area engine, loop validation & wheel stepping
│   ├── mirrors.js                  # 45° mirror rotation, optical beam raycast & reflection
│   ├── runoff.js                   # Monsoon gate surges, droplet propagation & drain physics
│   ├── collisions.js               # Sprite collisions, integrity wear & win/lose evaluation
│   ├── audio.js                    # Procedural Web Audio API sound synthesizer
│   ├── input.js                    # Keyboard & mouse input controller
│   └── renderer/
│       ├── index.js                # Layered Canvas compositor & impact camera shake
│       ├── terrain.js              # Terraced paddy grid, drains, sluices & flood overlays
│       ├── planimeterRenderer.js   # Nodes, mechanical linkage arm, trace & Boundary Wheel
│       ├── mirrorRenderer.js       # 45° mirror panels, switches, hover tips & survey beams
│       ├── runoffRenderer.js       # Surge telegraphs, droplets, splashes & popups
│       ├── hudRenderer.js          # Top bar, Planimeter Dial, gauges & node checklist
│       └── overlayRenderer.js      # Title, Pause, Level Complete, Victory & Game Over modals
└── tests/
    ├── planimeter.test.js
    ├── mirrors.test.js
    └── simulation.test.js
```
