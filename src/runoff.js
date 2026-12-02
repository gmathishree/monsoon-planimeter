import { DIR_8, PALETTE, TILE_TYPE } from './constants.js';
import { reflectVectorByMirror } from './mirrors.js';

/**
 * Spawns a burst of monsoon runoff droplets from a sluice gate.
 */
export function spawnGateBurst(state, gate) {
  const dir = DIR_8[gate.dirStep];
  for (let i = 0; i < gate.burstCount; i++) {
    const stagger = i * 0.28;
    state.runoff.droplets.push({
      x: gate.gx - dir.dx * stagger,
      y: gate.gy - dir.dy * stagger,
      vx: dir.dx * gate.speed,
      vy: dir.dy * gate.speed,
      radius: 0.24,
      life: 12,
      lastMirrorId: null,
      mirrorCooldown: 0,
      deflected: false,
      enteredGrid: false,
    });
  }
}

/**
 * Emits visual water splash particles in grid coordinates.
 */
export function emitSplash(state, gx, gy, count = 6, color = PALETTE.runoffFoam) {
  for (let i = 0; i < count; i++) {
    const angle = (Math.PI * 2 * i) / count + Math.random() * 0.4;
    const speed = 1.2 + Math.random() * 1.8;
    state.runoff.splashes.push({
      x: gx,
      y: gy,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.42,
      maxLife: 0.42,
      color,
    });
  }
}

/**
 * Advances monsoon runoff gates, droplet trajectories, 45-degree mirror deflections,
 * paddy flood accumulation, and valley drain absorption.
 */
export function updateRunoff(state, dt) {
  const events = {
    surgeStarted: false,
    deflectedCount: 0,
    drainedCount: 0,
    overflowTriggered: false,
  };

  const { grid, runoff, mirrors } = state;

  // 1. Update runoff gates and telegraph warnings
  let telegraphCount = 0;
  for (const gate of runoff.gates) {
    gate.timer -= dt * runoff.surgeRate;
    gate.telegraphing = gate.timer <= gate.telegraphDuration && gate.timer > 0;
    if (gate.telegraphing) telegraphCount += 1;

    if (gate.timer <= 0) {
      gate.timer = gate.interval;
      gate.telegraphing = false;
      spawnGateBurst(state, gate);
      events.surgeStarted = true;
    }
  }
  runoff.activeSurgeBanner = telegraphCount > 0 ? 'MONSOON SURGE INCOMING' : '';

  // 2. Gradually drain waterlogged paddy cells & gentle baseline relief
  let floodedCellCount = 0;
  for (let r = 0; r < grid.rows; r++) {
    for (let c = 0; c < grid.cols; c++) {
      if (grid.floodedCells[r][c] > 0) {
        grid.floodedCells[r][c] = Math.max(0, grid.floodedCells[r][c] - 0.22 * dt);
        if (grid.floodedCells[r][c] > 0.25) {
          floodedCellCount += 1;
        }
      }
    }
  }

  if (floodedCellCount > 0) {
    runoff.overflow = Math.min(
      runoff.maxOverflow,
      runoff.overflow + floodedCellCount * 0.28 * runoff.surgeRate * dt
    );
  } else if (runoff.overflow > 0 && runoff.overflow < runoff.maxOverflow) {
    runoff.overflow = Math.max(0, runoff.overflow - 0.65 * dt);
  }

  // 3. Advance runoff droplets & deflect off 45-degree mirror panels
  const surviving = [];
  for (const drop of runoff.droplets) {
    drop.life -= dt;
    if (drop.life <= 0) continue;

    if (drop.mirrorCooldown > 0) {
      drop.mirrorCooldown = Math.max(0, drop.mirrorCooldown - dt);
    }

    drop.x += drop.vx * dt;
    drop.y += drop.vy * dt;

    const inside =
      drop.x >= 0 && drop.y >= 0 && drop.x < grid.cols && drop.y < grid.rows;
    if (inside) {
      drop.enteredGrid = true;
    } else if (drop.enteredGrid) {
      // Exited grid edge -> small overflow spillage if not drained
      runoff.overflow = Math.min(runoff.maxOverflow, runoff.overflow + 0.5 * runoff.surgeRate);
      continue;
    }

    // Check 45-degree mirror panel deflection
    for (const mirror of mirrors) {
      if (drop.mirrorCooldown > 0 && drop.lastMirrorId === mirror.id) continue;
      const dist = Math.hypot(drop.x - mirror.gx, drop.y - mirror.gy);
      if (dist <= 0.34) {
        const res = reflectVectorByMirror(drop.vx, drop.vy, mirror.angleStep);
        if (res.reflected) {
          drop.vx = res.vx;
          drop.vy = res.vy;
          drop.x = mirror.gx + Math.sign(res.vx) * 0.12;
          drop.y = mirror.gy + Math.sign(res.vy) * 0.12;
          drop.lastMirrorId = mirror.id;
          drop.mirrorCooldown = 0.24;
          drop.deflected = true;
          mirror.flashTimer = Math.max(mirror.flashTimer, 0.22);
          emitSplash(state, mirror.gx, mirror.gy, 5, PALETTE.runoffFoam);
          events.deflectedCount += 1;
        }
        break;
      }
    }

    if (inside) {
      const cx = Math.floor(drop.x);
      const cy = Math.floor(drop.y);
      const tile = grid.tiles[cy]?.[cx];

      if (tile === TILE_TYPE.DRAIN) {
        emitSplash(state, cx + 0.5, cy + 0.5, 6, PALETTE.emeraldExact);
        runoff.overflow = Math.max(0, runoff.overflow - 1.1);
        events.drainedCount += 1;
        continue;
      }

      if (tile === TILE_TYPE.RIDGE) {
        emitSplash(state, drop.x, drop.y, 4, PALETTE.runoffCore);
        continue;
      }

      if (tile === TILE_TYPE.PADDY) {
        grid.floodedCells[cy][cx] = Math.min(1, grid.floodedCells[cy][cx] + 1.45 * dt);
      }
    }

    surviving.push(drop);
  }
  runoff.droplets = surviving;

  // 4. Update splash particles
  const liveSplashes = [];
  for (const sp of runoff.splashes) {
    sp.life -= dt;
    if (sp.life <= 0) continue;
    sp.x += sp.vx * dt;
    sp.y += sp.vy * dt;
    liveSplashes.push(sp);
  }
  runoff.splashes = liveSplashes;

  if (runoff.overflow >= runoff.maxOverflow) {
    events.overflowTriggered = true;
  }

  return events;
}
