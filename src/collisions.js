import { GAME_PHASE, PALETTE, TUNING } from './constants.js';
import { emitSplash } from './runoff.js';

/**
 * Adds a short-lived floating feedback label in grid coordinates.
 */
export function addFloatingText(state, gx, gy, text, color = PALETTE.goldGlow) {
  state.fx.floatingTexts.push({
    x: gx,
    y: gy,
    text,
    color,
    life: 1.05,
    maxLife: 1.05,
  });
}

/**
 * Smoothly moves the rendered Boundary Wheel sprite toward its target grid vertex
 * and ticks visual timers (invulnerability, hit flash, camera shake, floating texts).
 */
export function updateWheelAndFx(state, dt) {
  const { wheel, metrics, fx } = state;
  const targetPx = metrics.originX + wheel.gx * metrics.cellSize;
  const targetPy = metrics.originY + wheel.gy * metrics.cellSize;
  const alpha = Math.min(1, TUNING.WHEEL_LERP_SPEED * dt);

  wheel.px += (targetPx - wheel.px) * alpha;
  wheel.py += (targetPy - wheel.py) * alpha;

  if (wheel.invulnTimer > 0) {
    wheel.invulnTimer = Math.max(0, wheel.invulnTimer - dt);
  }
  if (wheel.hitFlash > 0) {
    wheel.hitFlash = Math.max(0, wheel.hitFlash - dt);
  }
  if (fx.shakeTimer > 0) {
    fx.shakeTimer = Math.max(0, fx.shakeTimer - dt);
  }

  const nextTexts = [];
  for (const ft of fx.floatingTexts) {
    ft.life -= dt;
    if (ft.life <= 0) continue;
    ft.y -= 0.48 * dt;
    nextTexts.push(ft);
  }
  fx.floatingTexts = nextTexts;
}

/**
 * Performs sprite collision checks between the Boundary Wheel and active runoff
 * droplets as well as deeply flooded paddy cells.
 */
export function checkRunoffCollisions(state, dt) {
  const { wheel, metrics, grid, runoff, fx } = state;
  const wx = (wheel.px - metrics.originX) / metrics.cellSize;
  const wy = (wheel.py - metrics.originY) / metrics.cellSize;
  const wheelHitRadius = 0.27;

  let hitDroplet = false;
  const remainingDroplets = [];

  for (const drop of runoff.droplets) {
    const dist = Math.hypot(drop.x - wx, drop.y - wy);
    if (dist <= wheelHitRadius + drop.radius && wheel.invulnTimer <= 0 && !hitDroplet) {
      hitDroplet = true;
      wheel.integrity = Math.max(0, wheel.integrity - TUNING.RUNOFF_DROPLET_DAMAGE);
      wheel.invulnTimer = TUNING.WHEEL_INVULN_SECONDS;
      wheel.hitFlash = 0.35;
      fx.shakeTimer = 0.25;
      fx.shakeIntensity = 6;
      state.stats.collisionsTaken += 1;
      state.hud.statusBanner = 'Runoff surge impact! Reposition wheel or rotate 45° deflectors!';
      emitSplash(state, wx, wy, 10, PALETTE.dangerRed);
      addFloatingText(state, wx, wy - 0.3, `-${TUNING.RUNOFF_DROPLET_DAMAGE}`, PALETTE.dangerRed);
      continue;
    }
    remainingDroplets.push(drop);
  }
  runoff.droplets = remainingDroplets;

  // Check if wheel is standing adjacent to deeply flooded paddy water
  let maxLocalFlood = 0;
  for (const [ox, oy] of [
    [-1, -1],
    [0, -1],
    [-1, 0],
    [0, 0],
  ]) {
    const cx = wheel.gx + ox;
    const cy = wheel.gy + oy;
    if (cx >= 0 && cy >= 0 && cx < grid.cols && cy < grid.rows) {
      maxLocalFlood = Math.max(maxLocalFlood, grid.floodedCells[cy][cx]);
    }
  }

  let floodWear = false;
  if (maxLocalFlood >= 0.72) {
    wheel.integrity = Math.max(0, wheel.integrity - TUNING.FLOOD_TILE_DPS * dt);
    floodWear = true;
  }

  return { hitDroplet, floodWear };
}

/**
 * Evaluates win and lose conditions and transitions `state.phase` cleanly.
 */
export function evaluateWinLoseState(state) {
  if (state.phase !== GAME_PHASE.PLAYING) return state.phase;

  if (state.wheel.integrity <= 0) {
    state.wheel.integrity = 0;
    state.phase = GAME_PHASE.GAME_OVER;
    state.loseReason = 'Boundary Wheel swept away by overflowing monsoon runoff!';
    return state.phase;
  }

  if (state.runoff.overflow >= state.runoff.maxOverflow) {
    state.runoff.overflow = state.runoff.maxOverflow;
    state.phase = GAME_PHASE.GAME_OVER;
    state.loseReason = 'Hillside terrace overflowed! Rotate 45° mirror panels to route runoff to drains.';
    return state.phase;
  }

  const allLocked = state.nodes.length > 0 && state.nodes.every((n) => n.completed);
  if (allLocked) {
    const bonus = Math.round(state.wheel.integrity * 5 + (100 - state.runoff.overflow) * 3);
    state.score += bonus;
    state.phase = state.levelId === 1 ? GAME_PHASE.LEVEL_COMPLETE : GAME_PHASE.VICTORY;
    return state.phase;
  }

  return state.phase;
}
