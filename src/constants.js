export const CANVAS_WIDTH = 1120;
export const CANVAS_HEIGHT = 680;

export const HUD_TOP_HEIGHT = 86;
export const HUD_RIGHT_WIDTH = 270;
export const PLAYFIELD_PADDING = 24;

export const GAME_PHASE = Object.freeze({
  TITLE: 'TITLE',
  PLAYING: 'PLAYING',
  PAUSED: 'PAUSED',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  VICTORY: 'VICTORY',
  GAME_OVER: 'GAME_OVER',
});

export const TILE_TYPE = Object.freeze({
  PADDY: 'paddy',
  SLUICE: 'sluice',
  BUND: 'bund',
  RIDGE: 'ridge',
  DRAIN: 'drain',
});

/**
 * 8 discrete 45-degree orientations (index 0..7 -> 0..315 deg).
 * Angle 0 points East (+x, 0), increasing clockwise in screen space.
 */
export const ANGLE_STEPS = 8;
export const DEG_PER_STEP = 45;
export const RAD_PER_STEP = Math.PI / 4;

export const DIR_8 = Object.freeze([
  { dx: 1, dy: 0, label: 'E', deg: 0 },
  { dx: Math.SQRT1_2, dy: Math.SQRT1_2, label: 'SE', deg: 45 },
  { dx: 0, dy: 1, label: 'S', deg: 90 },
  { dx: -Math.SQRT1_2, dy: Math.SQRT1_2, label: 'SW', deg: 135 },
  { dx: -1, dy: 0, label: 'W', deg: 180 },
  { dx: -Math.SQRT1_2, dy: -Math.SQRT1_2, label: 'NW', deg: 225 },
  { dx: 0, dy: -1, label: 'N', deg: 270 },
  { dx: Math.SQRT1_2, dy: -Math.SQRT1_2, label: 'NE', deg: 315 },
]);

export const CARDINAL_DIRS = Object.freeze({
  UP: { dx: 0, dy: -1 },
  DOWN: { dx: 0, dy: 1 },
  LEFT: { dx: -1, dy: 0 },
  RIGHT: { dx: 1, dy: 0 },
});

export const TUNING = Object.freeze({
  WHEEL_MAX_INTEGRITY: 100,
  RUNOFF_DROPLET_DAMAGE: 18,
  FLOOD_TILE_DPS: 14,
  WHEEL_INVULN_SECONDS: 0.75,
  MAX_OVERFLOW: 100,
  MIRROR_ROTATE_SPEED: 10.5, // radians/sec visual interpolation
  STEP_REPEAT_DELAY: 0.13,
  WHEEL_LERP_SPEED: 18,
  SWITCH_COOLDOWN: 0.2,
});

export const PALETTE = Object.freeze({
  bgDeep: '#0a1613',
  bgPanel: '#11241f',
  bgPanelBorder: '#2f594d',
  paddyLight: '#285c47',
  paddyMid: '#204b3a',
  paddyDark: '#17382b',
  sluiceChannel: '#143844',
  bundStone: '#5a635e',
  ridgeEarth: '#3d3328',
  drainTeal: '#1e5f6b',
  brass: '#d8b05c',
  brassDark: '#8b6a2b',
  copper: '#d97b43',
  emeraldExact: '#4be39a',
  goldGlow: '#ffd466',
  runoffCore: '#45d7ff',
  runoffFoam: '#d9f8ff',
  floodOverlay: 'rgba(38, 178, 224, 0.42)',
  dangerRed: '#ff5d6c',
  warnAmber: '#ffb84d',
  beamCyan: '#7ef9ff',
  beamGold: '#ffe380',
  textPrimary: '#ecf5ef',
  textMuted: '#99b8aa',
});
