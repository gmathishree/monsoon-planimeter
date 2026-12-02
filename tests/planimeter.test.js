import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cancelActiveTrace,
  computeShoelaceArea,
  computeSignedArea,
  getEnclosedCells,
  isEdgeWalkable,
  isValidSimpleClosedLoop,
  stepBoundaryWheel,
} from '../src/planimeter.js';
import { createLevelState } from '../src/state.js';
import { getLevelConfig } from '../src/levels.js';
import { updateSurveyBeams, toggleSwitch } from '../src/mirrors.js';

function walkPath(state, steps) {
  let lastResult = null;
  for (const [dx, dy] of steps) {
    lastResult = stepBoundaryWheel(state, dx, dy);
  }
  return lastResult;
}

test('computeShoelaceArea computes exact areas for rectangles and concave L-shapes', () => {
  const rect = [
    { gx: 2, gy: 2 },
    { gx: 5, gy: 2 },
    { gx: 5, gy: 4 },
    { gx: 2, gy: 4 },
    { gx: 2, gy: 2 },
  ];
  assert.equal(computeShoelaceArea(rect), 6);

  // 3x3 square minus 1x2 notch = 7 sq units
  const lShape = [
    { gx: 0, gy: 0 },
    { gx: 3, gy: 0 },
    { gx: 3, gy: 1 },
    { gx: 1, gy: 1 },
    { gx: 1, gy: 3 },
    { gx: 0, gy: 3 },
  ];
  assert.equal(computeShoelaceArea(lShape), 5);
  assert.ok(computeSignedArea(lShape) > 0);
  assert.ok(computeSignedArea([...lShape].reverse()) < 0);
});

test('isValidSimpleClosedLoop validates closed simple loops and rejects self-intersections', () => {
  assert.equal(
    isValidSimpleClosedLoop([
      { gx: 1, gy: 1 },
      { gx: 3, gy: 1 },
      { gx: 3, gy: 3 },
      { gx: 1, gy: 3 },
      { gx: 1, gy: 1 },
    ]),
    true
  );

  // Open loop
  assert.equal(
    isValidSimpleClosedLoop([
      { gx: 1, gy: 1 },
      { gx: 3, gy: 1 },
      { gx: 3, gy: 3 },
      { gx: 1, gy: 3 },
    ]),
    false
  );

  // Repeated interior vertex
  assert.equal(
    isValidSimpleClosedLoop([
      { gx: 1, gy: 1 },
      { gx: 2, gy: 1 },
      { gx: 2, gy: 2 },
      { gx: 2, gy: 1 },
      { gx: 1, gy: 1 },
    ]),
    false
  );
});

test('isEdgeWalkable blocks edges between ridge tiles and permits open paddy edges', () => {
  const state = createLevelState(getLevelConfig(1));
  // Level 1 has RIDGE at (0,0), (1,0), (0,1)
  assert.equal(isEdgeWalkable(state.grid, 0, 0, 1, 0), false);
  assert.equal(isEdgeWalkable(state.grid, 2, 2, 3, 2), true);
});

test('stepBoundaryWheel supports backtracking, rejects wrong areas, and locks exact area on Level 1', () => {
  const state = createLevelState(getLevelConfig(1));
  updateSurveyBeams(state);

  // Step out from Node A (2,2) and backtrack
  const r1 = stepBoundaryWheel(state, 1, 0);
  assert.equal(r1.moved, true);
  assert.equal(state.wheel.isTracing, true);
  assert.equal(state.wheel.tracePoints.length, 2);

  const rBack = stepBoundaryWheel(state, -1, 0);
  assert.equal(rBack.event, 'backtrack');
  assert.equal(state.wheel.tracePoints.length, 1);

  // Trace 2x2 (area 4 != target 6) -> mismatch
  const mismatch = walkPath(state, [
    [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(mismatch.event, 'area_mismatch');
  assert.equal(mismatch.enclosedArea, 4);
  assert.equal(state.nodes[0].completed, false);

  // Trace 3x2 (area 6 == target 6) -> node_locked
  const locked = walkPath(state, [
    [1, 0], [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(locked.event, 'node_locked');
  assert.equal(state.nodes[0].completed, true);
  assert.equal(getEnclosedCells(state.nodes[0].enclosedPolygon, state.grid.cols, state.grid.rows).length, 6);
});

test('stepBoundaryWheel enforces optical beam alignment before locking Node B on Level 1', () => {
  const state = createLevelState(getLevelConfig(1));
  updateSurveyBeams(state);

  // Move to Node B (7,5) from (2,2), cancelling Node A's auto-trace along the way
  stepBoundaryWheel(state, 0, 1);
  cancelActiveTrace(state);
  walkPath(state, [
    [0, 1], [0, 1],
    [1, 0], [1, 0], [1, 0], [1, 0], [1, 0],
  ]);
  // Wheel is now armed at Node B (7,5); trace 2x2 (area 4) without toggling S1
  const unalignedResult = walkPath(state, [
    [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(unalignedResult.event, 'beam_unaligned');
  assert.equal(state.nodes[1].completed, false);

  // Toggle S1 -> M1 rotates 45 degrees -> Node B beam aligns -> lock 2x2!
  toggleSwitch(state, 'S1');
  assert.equal(state.nodes[1].beamAligned, true);

  const alignedResult = walkPath(state, [
    [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(alignedResult.event, 'node_locked');
  assert.equal(state.nodes[1].completed, true);
});
