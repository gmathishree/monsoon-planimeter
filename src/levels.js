import { TILE_TYPE } from './constants.js';

function createBaseGrid(cols, rows, defaultTile = TILE_TYPE.PADDY) {
  const tiles = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => defaultTile)
  );
  const elevations = Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, () => Math.max(1, Math.ceil((rows - r) / 2)))
  );
  return { tiles, elevations };
}

function buildLevel1() {
  const cols = 12;
  const rows = 8;
  const { tiles, elevations } = createBaseGrid(cols, rows, TILE_TYPE.PADDY);

  // Hillside ridges framing upper-left corner
  tiles[0][0] = TILE_TYPE.RIDGE;
  tiles[0][1] = TILE_TYPE.RIDGE;
  tiles[1][0] = TILE_TYPE.RIDGE;

  // Calm eastern sluice channel & drain
  for (let r = 0; r < rows - 1; r++) {
    tiles[r][10] = TILE_TYPE.SLUICE;
  }
  tiles[rows - 1][10] = TILE_TYPE.DRAIN;

  // Decorative stone bunds marking terrace contour
  tiles[4][1] = TILE_TYPE.BUND;
  tiles[4][2] = TILE_TYPE.BUND;

  return {
    id: 1,
    title: 'Level 1: Calm Terrace Sluices',
    subtitle: 'Guided starter stage — trace exact paddy areas & rotate the 45° mirror',
    isGuided: true,
    cols,
    rows,
    tiles,
    elevations,
    startVertex: { gx: 2, gy: 2 },
    surgeRate: 0.45,
    initialBanner: 'Guided Stage: Move to Node A (2,2), trace a loop of area 6, and return to lock.',
    initialHint: 'Step 1: Trace a 3×2 (area 6) loop from Node A. Step 2: Toggle Switch S1 to align the 45° mirror to Node B!',
    nodes: [
      {
        id: 'L1-A',
        label: 'Node A',
        gx: 2,
        gy: 2,
        targetArea: 6,
        requireBeam: false,
        color: '#4be39a',
      },
      {
        id: 'L1-B',
        label: 'Node B',
        gx: 7,
        gy: 5,
        targetArea: 4,
        requireBeam: true,
        color: '#ffd466',
      },
    ],
    beamEmitter: {
      gx: 3.5,
      gy: 1.5,
      dirStep: 1, // SE (45°) -> hits Mirror M1 at (5.5, 3.5) -> continues to Node B (7, 5)
    },
    mirrors: [
      {
        id: 'M1',
        label: 'M1',
        gx: 5.5,
        gy: 3.5,
        initialStep: 4, // 180° (deflects SE -> NE). Toggle once (+45°) -> 225° (passes SE to Node B!)
        color: '#7ef9ff',
      },
    ],
    switches: [
      {
        id: 'S1',
        label: 'S1',
        gx: 5,
        gy: 3,
        mirrorIds: ['M1'],
        stepDelta: 1, // +45 degrees per toggle
        color: '#ffb84d',
      },
    ],
    runoffGates: [
      {
        id: 'G1',
        gx: 10.5,
        gy: 0.5,
        dirStep: 2, // South down calm eastern sluice channel
        interval: 4.4,
        initialDelay: 2.0,
        telegraphDuration: 1.3,
        burstCount: 2,
        speed: 1.85,
      },
    ],
  };
}

function buildLevel2() {
  const cols = 14;
  const rows = 9;
  const { tiles, elevations } = createBaseGrid(cols, rows, TILE_TYPE.PADDY);

  // Upper hillside ridge outcrops
  tiles[0][0] = TILE_TYPE.RIDGE;
  tiles[0][1] = TILE_TYPE.RIDGE;
  tiles[0][13] = TILE_TYPE.RIDGE;
  tiles[8][0] = TILE_TYPE.RIDGE;

  // Sluice channels carrying active monsoon runoff across terraces
  for (let c = 1; c <= 12; c++) {
    tiles[5][c] = TILE_TYPE.SLUICE;
  }
  for (let r = 0; r <= 7; r++) {
    tiles[r][11] = TILE_TYPE.SLUICE;
  }
  for (let c = 5; c <= 13; c++) {
    tiles[4][c] = TILE_TYPE.SLUICE;
  }

  // Valley drains that safely absorb deflected monsoon runoff
  tiles[0][3] = TILE_TYPE.DRAIN;
  tiles[3][13] = TILE_TYPE.DRAIN;
  tiles[8][11] = TILE_TYPE.DRAIN;
  tiles[4][0] = TILE_TYPE.DRAIN;

  // Terrace stone bunds
  tiles[1][2] = TILE_TYPE.BUND;
  tiles[7][1] = TILE_TYPE.BUND;

  return {
    id: 2,
    title: 'Level 2: Monsoon Cascade Terraces',
    subtitle: 'Multi-node planimeter calibration under active overflowing runoff',
    isGuided: false,
    cols,
    rows,
    tiles,
    elevations,
    startVertex: { gx: 2, gy: 2 },
    surgeRate: 1.15,
    initialBanner: 'Lock Nodes A (6), B (9), C (4)! Toggle switches to rotate 45° mirrors & divert runoff.',
    initialHint: 'Align S1 & S2 for beam calibration on Nodes B & C; toggle S3 to deflect eastern/southern runoff into drains!',
    nodes: [
      {
        id: 'L2-A',
        label: 'Node A',
        gx: 2,
        gy: 2,
        targetArea: 6,
        requireBeam: false,
        color: '#4be39a',
      },
      {
        id: 'L2-B',
        label: 'Node B',
        gx: 7,
        gy: 4,
        targetArea: 9,
        requireBeam: true,
        color: '#ffd466',
      },
      {
        id: 'L2-C',
        label: 'Node C',
        gx: 10,
        gy: 7,
        targetArea: 4,
        requireBeam: true,
        color: '#7ef9ff',
      },
    ],
    beamEmitter: {
      gx: 3.5,
      gy: 0.5,
      dirStep: 1, // SE (45°) -> M1 (5.5, 2.5) -> Node B (7, 4) -> M2 (8.5, 5.5) -> Node C (10, 7)
    },
    mirrors: [
      {
        id: 'M1',
        label: 'M1',
        gx: 5.5,
        gy: 2.5,
        initialStep: 0, // 0° deflects SE -> NE. +45° (step 1) aligns SE -> Node B (7,4)
        color: '#ffd466',
      },
      {
        id: 'M2',
        label: 'M2',
        gx: 8.5,
        gy: 5.5,
        initialStep: 4, // 180° deflects SE -> NE. +45° (step 5) aligns SE -> Node C (10,7)
        color: '#7ef9ff',
      },
      {
        id: 'M3',
        label: 'M3',
        gx: 3.5,
        gy: 5.5,
        initialStep: 0, // 0° lets East runoff pass! -45° (step 7) deflects East runoff North -> Drain (3,0)
        color: '#4be39a',
      },
      {
        id: 'M4',
        label: 'M4',
        gx: 11.5,
        gy: 3.5,
        initialStep: 2, // 90° lets South runoff pass! -45° (step 1) deflects South runoff East -> Drain (13,3)
        color: '#ffb84d',
      },
    ],
    switches: [
      {
        id: 'S1',
        label: 'S1',
        gx: 4,
        gy: 3,
        mirrorIds: ['M1'],
        stepDelta: 1,
        color: '#ffd466',
      },
      {
        id: 'S2',
        label: 'S2',
        gx: 8,
        gy: 4,
        mirrorIds: ['M2'],
        stepDelta: 1,
        color: '#7ef9ff',
      },
      {
        id: 'S3',
        label: 'S3',
        gx: 5,
        gy: 6,
        mirrorIds: ['M3', 'M4'],
        stepDelta: -1, // Rotates both runoff deflectors 45° simultaneously!
        color: '#4be39a',
      },
    ],
    runoffGates: [
      {
        id: 'G-WEST',
        gx: 0.5,
        gy: 5.5,
        dirStep: 0, // East across row 5 toward M3
        interval: 2.9,
        initialDelay: 1.0,
        telegraphDuration: 1.05,
        burstCount: 3,
        speed: 3.1,
      },
      {
        id: 'G-NORTH',
        gx: 11.5,
        gy: 0.5,
        dirStep: 2, // South down col 11 toward M4 and Node C zone
        interval: 3.3,
        initialDelay: 2.1,
        telegraphDuration: 1.05,
        burstCount: 3,
        speed: 2.95,
      },
      {
        id: 'G-EAST',
        gx: 13.5,
        gy: 4.5,
        dirStep: 4, // West across row 4 forcing rapid repositioning
        interval: 4.1,
        initialDelay: 3.0,
        telegraphDuration: 1.15,
        burstCount: 2,
        speed: 2.75,
      },
    ],
  };
}

export const LEVELS = [buildLevel1(), buildLevel2()];

export function getLevelConfig(levelId) {
  return LEVELS.find((lvl) => lvl.id === levelId) || LEVELS[0];
}
