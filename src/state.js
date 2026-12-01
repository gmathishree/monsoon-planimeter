import {
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  HUD_TOP_HEIGHT,
  HUD_RIGHT_WIDTH,
  PLAYFIELD_PADDING,
  GAME_PHASE,
  RAD_PER_STEP,
  TUNING,
} from './constants.js';

/**
 * Computes playfield layout metrics so any grid dimensions fit crisply
 * inside the single-screen 1120x680 HTML5 Canvas.
 */
export function computeGridMetrics(cols, rows) {
  const availW = CANVAS_WIDTH - HUD_RIGHT_WIDTH - PLAYFIELD_PADDING * 2;
  const availH = CANVAS_HEIGHT - HUD_TOP_HEIGHT - PLAYFIELD_PADDING * 2;
  const cellSize = Math.floor(Math.min(availW / cols, availH / rows));
  const boardW = cellSize * cols;
  const boardH = cellSize * rows;
  const originX = Math.floor(PLAYFIELD_PADDING + (availW - boardW) / 2);
  const originY = Math.floor(HUD_TOP_HEIGHT + PLAYFIELD_PADDING + (availH - boardH) / 2);

  return {
    cols,
    rows,
    cellSize,
    boardW,
    boardH,
    originX,
    originY,
  };
}

/**
 * Creates a fresh custom game state object for a given level configuration.
 * All mutable gameplay, collision, runoff, and HUD state lives here.
 */
export function createLevelState(levelConfig, options = {}) {
  const { keepMuted = false, startPhase = GAME_PHASE.PLAYING } = options;
  const metrics = computeGridMetrics(levelConfig.cols, levelConfig.rows);

  const startGx = levelConfig.startVertex.gx;
  const startGy = levelConfig.startVertex.gy;

  const floodedCells = Array.from({ length: levelConfig.rows }, () =>
    Array.from({ length: levelConfig.cols }, () => 0)
  );

  const nodes = levelConfig.nodes.map((node) => ({
    id: node.id,
    label: node.label,
    gx: node.gx,
    gy: node.gy,
    targetArea: node.targetArea,
    requireBeam: Boolean(node.requireBeam),
    beamAligned: !node.requireBeam,
    completed: false,
    enclosedArea: 0,
    enclosedPolygon: null,
    color: node.color || '#ffd466',
  }));

  const mirrors = levelConfig.mirrors.map((mirror) => ({
    id: mirror.id,
    label: mirror.label || mirror.id,
    gx: mirror.gx,
    gy: mirror.gy,
    angleStep: ((mirror.initialStep % 8) + 8) % 8,
    visualAngle: (((mirror.initialStep % 8) + 8) % 8) * RAD_PER_STEP,
    color: mirror.color || '#7ef9ff',
    flashTimer: 0,
  }));

  const switches = levelConfig.switches.map((sw) => ({
    id: sw.id,
    label: sw.label,
    gx: sw.gx,
    gy: sw.gy,
    mirrorIds: [...sw.mirrorIds],
    stepDelta: sw.stepDelta ?? 1, // +1 = 45 degrees clockwise per toggle
    color: sw.color || '#ffb84d',
    toggledCount: 0,
    cooldown: 0,
  }));

  const gates = levelConfig.runoffGates.map((gate, index) => ({
    id: gate.id || `gate-${index + 1}`,
    gx: gate.gx,
    gy: gate.gy,
    dirStep: ((gate.dirStep % 8) + 8) % 8,
    interval: gate.interval,
    timer: gate.initialDelay ?? gate.interval * 0.5,
    telegraphDuration: gate.telegraphDuration ?? 1.2,
    burstCount: gate.burstCount ?? 3,
    speed: gate.speed ?? 2.6,
    telegraphing: false,
  }));

  return {
    levelId: levelConfig.id,
    levelTitle: levelConfig.title,
    levelSubtitle: levelConfig.subtitle,
    isGuided: Boolean(levelConfig.isGuided),
    phase: startPhase,
    elapsed: 0,
    muted: keepMuted,
    score: 0,
    loseReason: '',
    metrics,
    grid: {
      cols: levelConfig.cols,
      rows: levelConfig.rows,
      tiles: levelConfig.tiles.map((row) => [...row]),
      elevations: levelConfig.elevations.map((row) => [...row]),
      floodedCells,
    },
    wheel: {
      gx: startGx,
      gy: startGy,
      px: metrics.originX + startGx * metrics.cellSize,
      py: metrics.originY + startGy * metrics.cellSize,
      radius: Math.max(10, Math.floor(metrics.cellSize * 0.24)),
      spinAngle: 0,
      integrity: TUNING.WHEEL_MAX_INTEGRITY,
      maxIntegrity: TUNING.WHEEL_MAX_INTEGRITY,
      invulnTimer: 0,
      hitFlash: 0,
      isTracing: false,
      activeNodeId: null,
      tracePoints: [],
    },
    nodes,
    mirrors,
    switches,
    beamEmitter: levelConfig.beamEmitter ? { ...levelConfig.beamEmitter } : null,
    beams: [],
    runoff: {
      gates,
      droplets: [],
      splashes: [],
      overflow: 0,
      maxOverflow: TUNING.MAX_OVERFLOW,
      surgeRate: levelConfig.surgeRate ?? 1.0,
      activeSurgeBanner: '',
    },
    hud: {
      statusBanner: levelConfig.initialBanner || 'Move wheel to a Planimeter Node to begin tracing.',
      hintText: levelConfig.initialHint || '',
      currentArea: 0,
      targetArea: nodes[0] ? nodes[0].targetArea : 0,
      exactMatch: false,
      hoverVertex: null,
      hoverSwitchId: null,
      hoverMirrorId: null,
      buttonRects: {},
    },
    fx: {
      shakeTimer: 0,
      shakeIntensity: 0,
      floatingTexts: [],
    },
    stats: {
      switchesToggled: 0,
      nodesLocked: 0,
      collisionsTaken: 0,
      restarts: 0,
    },
  };
}
