import test from 'node:test';
import assert from 'node:assert/strict';

import {
  getMirrorAxes,
  reflectVectorByMirror,
  toggleSwitch,
  updateSurveyBeams,
  vectorToDir8Step,
} from '../src/mirrors.js';
import { createLevelState } from '../src/state.js';
import { getLevelConfig } from '../src/levels.js';

test('reflectVectorByMirror reflects cardinal and diagonal rays across 45-degree mirror orientations', () => {
  // East (1, 0) hitting 45° (\, step 1) -> South (0, 1)
  const r1 = reflectVectorByMirror(1, 0, 1);
  assert.equal(r1.reflected, true);
  assert.equal(vectorToDir8Step(r1.vx, r1.vy), 2);

  // East (1, 0) hitting 135° (/, step 3) -> North (0, -1)
  const r2 = reflectVectorByMirror(1, 0, 3);
  assert.equal(r2.reflected, true);
  assert.equal(vectorToDir8Step(r2.vx, r2.vy), 6);

  // East (1, 0) passing parallel along 0° (—, step 0)
  const r3 = reflectVectorByMirror(1, 0, 0);
  assert.equal(r3.reflected, false);
  assert.equal(vectorToDir8Step(r3.vx, r3.vy), 0);

  // SE (1/sqrt2, 1/sqrt2) hitting 0° (—, step 0) -> NE (step 7)
  const r4 = reflectVectorByMirror(Math.SQRT1_2, Math.SQRT1_2, 0);
  assert.equal(r4.reflected, true);
  assert.equal(vectorToDir8Step(r4.vx, r4.vy), 7);

  // South (0, 1) hitting 45° (\, step 1) -> East (step 0)
  const r5 = reflectVectorByMirror(0, 1, 1);
  assert.equal(r5.reflected, true);
  assert.equal(vectorToDir8Step(r5.vx, r5.vy), 0);

  assert.equal(getMirrorAxes(7).deg, 315);
});

test('toggleSwitch rotates linked mirrors by 45 degrees and aligns Level 2 beams', () => {
  const state = createLevelState(getLevelConfig(2));
  updateSurveyBeams(state);

  const nodeA = state.nodes.find((n) => n.id === 'L2-A');
  const nodeB = state.nodes.find((n) => n.id === 'L2-B');
  const nodeC = state.nodes.find((n) => n.id === 'L2-C');

  assert.equal(nodeA.beamAligned, true);
  assert.equal(nodeB.beamAligned, false);
  assert.equal(nodeC.beamAligned, false);

  // Toggle S1 -> M1 rotates 0° -> 45° -> beam reaches Node B
  const t1 = toggleSwitch(state, 'S1');
  assert.equal(t1.toggled, true);
  assert.equal(t1.rotatedMirrors[0].deg, 45);
  assert.equal(nodeB.beamAligned, true);
  assert.equal(nodeC.beamAligned, false);

  // Toggle S2 -> M2 rotates 180° -> 225° -> beam reaches Node C
  const t2 = toggleSwitch(state, 'S2');
  assert.equal(t2.toggled, true);
  assert.equal(t2.rotatedMirrors[0].deg, 225);
  assert.equal(nodeC.beamAligned, true);

  // Cooldown prevents instant double-toggle on S2 within cooldown window
  const t2Repeat = toggleSwitch(state, 'S2');
  assert.equal(t2Repeat.toggled, false);
});

test('Level 2 S3 rotates both runoff deflector mirrors M3 and M4 by 45 degrees into drain angles', () => {
  const state = createLevelState(getLevelConfig(2));
  const m3 = state.mirrors.find((m) => m.id === 'M3');
  const m4 = state.mirrors.find((m) => m.id === 'M4');

  assert.equal(m3.angleStep, 0);
  assert.equal(m4.angleStep, 2);

  toggleSwitch(state, 'S3');
  assert.equal(m3.angleStep, 7); // 315°: East runoff -> North into Drain (3,0)
  assert.equal(m4.angleStep, 1); // 45°: South runoff -> East into Drain (13,3)

  const m3Deflect = reflectVectorByMirror(1, 0, m3.angleStep);
  assert.equal(vectorToDir8Step(m3Deflect.vx, m3Deflect.vy), 6); // North

  const m4Deflect = reflectVectorByMirror(0, 1, m4.angleStep);
  assert.equal(vectorToDir8Step(m4Deflect.vx, m4Deflect.vy), 0); // East
});
