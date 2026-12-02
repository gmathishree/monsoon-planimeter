import test from 'node:test';
import assert from 'node:assert/strict';

import { GAME_PHASE } from '../src/constants.js';
import { createGameSession } from '../src/game.js';

function walk(session, moves) {
  for (const [dx, dy] of moves) {
    session.stepWheel(dx, dy);
  }
}

test('Level 1 full guided playthrough reaches LEVEL_COMPLETE', () => {
  const session = createGameSession({ initialLevel: 1, startPhase: GAME_PHASE.TITLE });
  assert.equal(session.getState().phase, GAME_PHASE.TITLE);

  session.loadLevel(1);
  assert.equal(session.getState().phase, GAME_PHASE.PLAYING);
  assert.match(session.getState().hud.hintText, /Guided 1\/3/);

  // 1. Lock Node A (2,2) with 3x2 = 6 sq units
  walk(session, [
    [1, 0], [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(session.getState().nodes[0].completed, true);
  assert.match(session.getState().hud.hintText, /Guided 2\/3/);

  // 2. Move to Switch S1 (5,3) and toggle to rotate M1 +45°
  walk(session, [
    [1, 0], [1, 0], [1, 0],
    [0, 1],
  ]);
  const swRes = session.toggleSwitchById('S1');
  assert.equal(swRes.toggled, true);
  assert.equal(session.getState().nodes[1].beamAligned, true);
  assert.match(session.getState().hud.hintText, /Guided 3\/3/);

  // 3. Move to Node B (7,5) and lock 2x2 = 4 sq units
  walk(session, [
    [1, 0], [1, 0],
    [0, 1], [0, 1],
  ]);
  walk(session, [
    [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);

  const finalState = session.getState();
  assert.equal(finalState.nodes[1].completed, true);
  assert.equal(finalState.phase, GAME_PHASE.LEVEL_COMPLETE);
  assert.ok(finalState.score > 500);
});

test('Level 2 multi-node playthrough with 45-degree mirrors and runoff simulation reaches VICTORY', () => {
  const session = createGameSession({ initialLevel: 2, startPhase: GAME_PHASE.PLAYING });
  let state = session.getState();
  assert.equal(state.nodes.length, 3);
  assert.equal(state.mirrors.length, 4);
  assert.equal(state.switches.length, 3);

  // Lock Node A (2,2) area 6
  walk(session, [
    [1, 0], [1, 0], [1, 0],
    [0, 1], [0, 1],
    [-1, 0], [-1, 0], [-1, 0],
    [0, -1], [0, -1],
  ]);
  assert.equal(state.nodes[0].completed, true);

  // Toggle S1, S2, S3 to calibrate Node B & Node C beams and deflect runoff into drains
  session.toggleSwitchById('S1');
  session.toggleSwitchById('S2');
  session.toggleSwitchById('S3');
  assert.equal(state.nodes[1].beamAligned, true);
  assert.equal(state.nodes[2].beamAligned, true);

  // Step simulation forward to trigger runoff gates and verify droplets spawn & deflect
  for (let i = 0; i < 120; i++) {
    session.update(0.04);
  }
  assert.equal(session.getState().phase, GAME_PHASE.PLAYING);

  // Move to Node B (7,4) and lock 3x3 = 9 sq units
  walk(session, [
    [1, 0], [1, 0], [1, 0], [1, 0], [1, 0],
    [0, 1], [0, 1],
  ]);
  walk(session, [
    [1, 0], [1, 0], [1, 0],
    [0, -1], [0, -1], [0, -1],
    [-1, 0], [-1, 0], [-1, 0],
    [0, 1], [0, 1], [0, 1],
  ]);
  assert.equal(state.nodes[1].completed, true);

  // Move to Node C (10,7) and lock 2x2 = 4 sq units
  walk(session, [
    [1, 0], [1, 0], [1, 0],
    [0, 1], [0, 1], [0, 1],
  ]);
  walk(session, [
    [1, 0], [1, 0],
    [0, -1], [0, -1],
    [-1, 0], [-1, 0],
    [0, 1], [0, 1],
  ]);

  state = session.getState();
  assert.equal(state.nodes[2].completed, true);
  assert.equal(state.phase, GAME_PHASE.VICTORY);
});

test('Runoff droplet collision reduces integrity, triggers GAME_OVER, and instant restart resets state', () => {
  const session = createGameSession({ initialLevel: 2, startPhase: GAME_PHASE.PLAYING });
  let state = session.getState();

  // Inject repeated collisions directly on wheel coordinate
  for (let hit = 0; hit < 6; hit++) {
    state.wheel.invulnTimer = 0;
    state.runoff.droplets.push({
      x: state.wheel.gx,
      y: state.wheel.gy,
      vx: 0,
      vy: 0,
      radius: 0.24,
      life: 2,
      lastMirrorId: null,
      mirrorCooldown: 0,
    });
    session.update(0.02);
    if (session.getState().phase === GAME_PHASE.GAME_OVER) break;
  }

  state = session.getState();
  assert.equal(state.phase, GAME_PHASE.GAME_OVER);
  assert.equal(state.wheel.integrity, 0);
  assert.match(state.loseReason, /Boundary Wheel/);

  // Instant restart
  session.restartLevel();
  state = session.getState();
  assert.equal(state.phase, GAME_PHASE.PLAYING);
  assert.equal(state.wheel.integrity, 100);
  assert.equal(state.runoff.overflow, 0);
  assert.equal(state.stats.restarts, 1);
  assert.equal(state.nodes.every((n) => !n.completed), true);
});

test('Basin overflow reaching 100% triggers GAME_OVER', () => {
  const session = createGameSession({ initialLevel: 2, startPhase: GAME_PHASE.PLAYING });
  const state = session.getState();
  state.runoff.overflow = 100;
  session.update(0.016);
  assert.equal(session.getState().phase, GAME_PHASE.GAME_OVER);
  assert.match(session.getState().loseReason, /overflowed/);
});
