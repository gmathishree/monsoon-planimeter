import { ANGLE_STEPS, DIR_8, RAD_PER_STEP, TILE_TYPE, TUNING } from './constants.js';

/**
 * Returns the unit tangent and unit normal vectors for a mirror at `angleStep` (0..7).
 */
export function getMirrorAxes(angleStep) {
  const step = ((angleStep % ANGLE_STEPS) + ANGLE_STEPS) % ANGLE_STEPS;
  const dir = DIR_8[step];
  return {
    tx: dir.dx,
    ty: dir.dy,
    nx: -dir.dy,
    ny: dir.dx,
    deg: step * 45,
  };
}

/**
 * Reflects a 2D velocity/direction vector off a mirror panel oriented at `angleStep * 45°`.
 * If the incoming vector is parallel to the mirror plane, it passes unobstructed.
 */
export function reflectVectorByMirror(vx, vy, angleStep) {
  const { nx, ny } = getMirrorAxes(angleStep);
  const dot = vx * nx + vy * ny;
  if (Math.abs(dot) < 1e-6) {
    return { vx, vy, reflected: false };
  }
  return {
    vx: vx - 2 * dot * nx,
    vy: vy - 2 * dot * ny,
    reflected: true,
  };
}

/**
 * Maps an arbitrary non-zero 2D vector to the closest discrete 8-direction index (0..7).
 */
export function vectorToDir8Step(vx, vy) {
  let bestStep = 0;
  let bestDot = -Infinity;
  for (let i = 0; i < ANGLE_STEPS; i++) {
    const dot = vx * DIR_8[i].dx + vy * DIR_8[i].dy;
    if (dot > bestDot) {
      bestDot = dot;
      bestStep = i;
    }
  }
  return bestStep;
}

/**
 * Computes exact half-grid step deltas (-0.5, 0, +0.5) for a discrete 8-way direction.
 */
export function getHalfGridStep(dirStep) {
  const step = ((dirStep % ANGLE_STEPS) + ANGLE_STEPS) % ANGLE_STEPS;
  const dir = DIR_8[step];
  return {
    sx: Math.sign(Math.round(dir.dx * 10)) * 0.5,
    sy: Math.sign(Math.round(dir.dy * 10)) * 0.5,
  };
}

/**
 * Traces the optical planimeter calibration beam from `state.beamEmitter`
 * across grid-aligned 45° mirrors, updating `state.beams` and each node's `beamAligned`.
 */
export function updateSurveyBeams(state) {
  for (const node of state.nodes) {
    node.beamAligned = !node.requireBeam;
  }

  if (!state.beamEmitter) {
    state.beams = [];
    return state.beams;
  }

  const { grid, mirrors, nodes, beamEmitter } = state;
  const mirrorLookup = new Map();
  for (const m of mirrors) {
    mirrorLookup.set(`${m.gx.toFixed(1)},${m.gy.toFixed(1)}`, m);
  }

  const nodeLookup = new Map();
  for (const n of nodes) {
    nodeLookup.set(`${n.gx.toFixed(1)},${n.gy.toFixed(1)}`, n);
  }

  const segments = [];
  let curX = beamEmitter.gx;
  let curY = beamEmitter.gy;
  let dirStep = ((beamEmitter.dirStep % ANGLE_STEPS) + ANGLE_STEPS) % ANGLE_STEPS;
  let segStart = { x: curX, y: curY };

  const visitedStates = new Set();
  const maxSteps = (grid.cols + grid.rows) * 6;

  for (let i = 0; i < maxSteps; i++) {
    const stateKey = `${curX.toFixed(1)},${curY.toFixed(1)},${dirStep}`;
    if (visitedStates.has(stateKey)) break;
    visitedStates.add(stateKey);

    const { sx, sy } = getHalfGridStep(dirStep);
    const nextX = curX + sx;
    const nextY = curY + sy;

    // Out of playfield bounds
    if (nextX < 0 || nextY < 0 || nextX > grid.cols || nextY > grid.rows) {
      segments.push({ x1: segStart.x, y1: segStart.y, x2: nextX, y2: nextY, hitType: 'bounds' });
      break;
    }

    // Check if hitting a solid ridge tile center or interior
    const cellX = Math.floor(nextX);
    const cellY = Math.floor(nextY);
    const isCellCenter = Math.abs((nextX % 1) - 0.5) < 0.05 && Math.abs((nextY % 1) - 0.5) < 0.05;
    if (isCellCenter && grid.tiles[cellY]?.[cellX] === TILE_TYPE.RIDGE) {
      segments.push({ x1: segStart.x, y1: segStart.y, x2: nextX, y2: nextY, hitType: 'ridge' });
      break;
    }

    curX = nextX;
    curY = nextY;

    // Energize any Planimeter Node the beam passes directly through
    const hitNode = nodeLookup.get(`${curX.toFixed(1)},${curY.toFixed(1)}`);
    if (hitNode) {
      hitNode.beamAligned = true;
    }

    // Reflect off any mirror panel positioned at this coordinate
    const hitMirror = mirrorLookup.get(`${curX.toFixed(1)},${curY.toFixed(1)}`);
    if (hitMirror) {
      const dirVec = DIR_8[dirStep];
      const reflected = reflectVectorByMirror(dirVec.dx, dirVec.dy, hitMirror.angleStep);
      if (reflected.reflected) {
        segments.push({
          x1: segStart.x,
          y1: segStart.y,
          x2: curX,
          y2: curY,
          hitType: 'mirror',
          mirrorId: hitMirror.id,
        });
        segStart = { x: curX, y: curY };
        dirStep = vectorToDir8Step(reflected.vx, reflected.vy);
      }
    }
  }

  // Push trailing segment if still marching without hitting wall
  if (segments.length === 0 || segments[segments.length - 1].x2 !== curX || segments[segments.length - 1].y2 !== curY) {
    if (curX !== segStart.x || curY !== segStart.y) {
      segments.push({ x1: segStart.x, y1: segStart.y, x2: curX, y2: curY, hitType: 'end' });
    }
  }

  state.beams = segments;
  return segments;
}

/**
 * Finds a sluice switch within interaction distance of grid coordinates (gx, gy).
 */
export function findSwitchNear(state, gx, gy, maxDist = 0.85) {
  let closest = null;
  let bestDist = maxDist;
  for (const sw of state.switches) {
    const dist = Math.hypot(sw.gx - gx, sw.gy - gy);
    if (dist <= bestDist) {
      bestDist = dist;
      closest = sw;
    }
  }
  return closest;
}

/**
 * Toggles a sluice switch, rotating all linked mirror panels by 45 degrees (stepDelta).
 */
export function toggleSwitch(state, switchId) {
  const sw = state.switches.find((s) => s.id === switchId);
  if (!sw || sw.cooldown > 0) {
    return { toggled: false, rotatedMirrors: [] };
  }

  sw.toggledCount += 1;
  sw.cooldown = TUNING.SWITCH_COOLDOWN;
  state.stats.switchesToggled += 1;

  const rotatedMirrors = [];
  for (const mirrorId of sw.mirrorIds) {
    const mirror = state.mirrors.find((m) => m.id === mirrorId);
    if (mirror) {
      mirror.angleStep = (mirror.angleStep + sw.stepDelta + ANGLE_STEPS) % ANGLE_STEPS;
      mirror.flashTimer = 0.35;
      rotatedMirrors.push({
        id: mirror.id,
        label: mirror.label,
        deg: mirror.angleStep * 45,
      });
    }
  }

  updateSurveyBeams(state);

  const summary = rotatedMirrors.map((m) => `${m.label}->${m.deg}°`).join(', ');
  state.hud.statusBanner = summary
    ? `Switch ${sw.label} toggled (+45°): ${summary}`
    : `Switch ${sw.label} toggled.`;

  return { toggled: true, switchObj: sw, rotatedMirrors };
}

/**
 * Smoothly animates mirror panel visual angles toward their discrete 45-degree target
 * and decrements switch/mirror timers.
 */
export function updateMirrorVisuals(state, dt) {
  for (const sw of state.switches) {
    if (sw.cooldown > 0) {
      sw.cooldown = Math.max(0, sw.cooldown - dt);
    }
  }

  for (const mirror of state.mirrors) {
    if (mirror.flashTimer > 0) {
      mirror.flashTimer = Math.max(0, mirror.flashTimer - dt);
    }

    const targetAngle = mirror.angleStep * RAD_PER_STEP;
    let diff = targetAngle - mirror.visualAngle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;

    const maxStep = TUNING.MIRROR_ROTATE_SPEED * dt;
    if (Math.abs(diff) <= maxStep) {
      mirror.visualAngle = targetAngle;
    } else {
      mirror.visualAngle += Math.sign(diff) * maxStep;
    }
  }
}
