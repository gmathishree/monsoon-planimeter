import { GAME_PHASE, PALETTE } from './constants.js';
import { getLevelConfig } from './levels.js';
import { createLevelState } from './state.js';
import {
  armTraceAtNode,
  cancelActiveTrace,
  stepBoundaryWheel,
} from './planimeter.js';
import { toggleSwitch, updateMirrorVisuals, updateSurveyBeams } from './mirrors.js';
import { updateRunoff } from './runoff.js';
import {
  addFloatingText,
  checkRunoffCollisions,
  evaluateWinLoseState,
  updateWheelAndFx,
} from './collisions.js';
import { soundEngine } from './audio.js';

/**
 * Creates a self-contained Monsoon Planimeter game session usable both in
 * the browser Canvas loop and in headless Node simulation tests.
 */
export function createGameSession({
  initialLevel = 1,
  startPhase = GAME_PHASE.TITLE,
  audio = soundEngine,
} = {}) {
  let state = createLevelState(getLevelConfig(initialLevel), { startPhase });
  updateSurveyBeams(state);
  updateGuidedHints(state);

  function updateGuidedHints(targetState) {
    if (!targetState.isGuided) {
      targetState.hud.guidedTarget = null;
      const m3 = targetState.mirrors.find((m) => m.id === 'M3');
      const m4 = targetState.mirrors.find((m) => m.id === 'M4');
      const nodeB = targetState.nodes.find((n) => n.id === 'L2-B');
      const nodeC = targetState.nodes.find((n) => n.id === 'L2-C');
      const deflectorsAligned = m3 && m4 && m3.angleStep === 7 && m4.angleStep === 1;

      if (!deflectorsAligned && targetState.runoff.overflow > 16) {
        targetState.hud.hintText =
          'Overflow rising! Toggle S3 (5,6) to rotate M3 & M4 45° and divert runoff into drains.';
      } else if ((nodeB && !nodeB.beamAligned) || (nodeC && !nodeC.beamAligned)) {
        targetState.hud.hintText =
          'Toggle S1 (4,3) -> M1 45° for Node B, S2 (8,4) -> M2 225° for Node C, and S3 for runoff drains.';
      } else {
        targetState.hud.hintText =
          'Beams & deflectors aligned! Reposition rapidly between sluice surges to lock remaining nodes.';
      }
      return;
    }

    const nodeA = targetState.nodes[0];
    const nodeB = targetState.nodes[1];
    const sw1 = targetState.switches[0];

    if (nodeA && !nodeA.completed) {
      targetState.hud.hintText =
        'Guided 1/3: From Node A (2,2), trace a 3×2 loop (6 sq) and return to Node A to lock.';
      targetState.hud.guidedTarget = {
        gx: nodeA.gx,
        gy: nodeA.gy,
        sampleBox: { x: 2, y: 2, w: 3, h: 2 },
      };
    } else if (nodeB && !nodeB.beamAligned && sw1) {
      targetState.hud.hintText =
        'Guided 2/3: Move to Switch S1 (5,3) and press Space (or click S1) to rotate M1 by 45°.';
      targetState.hud.guidedTarget = {
        gx: sw1.gx,
        gy: sw1.gy,
        sampleBox: null,
      };
    } else if (nodeB && !nodeB.completed) {
      targetState.hud.hintText =
        'Guided 3/3: Beam aligned! Move to Node B (7,5) and trace a 2×2 loop (4 sq) to finish.';
      targetState.hud.guidedTarget = {
        gx: nodeB.gx,
        gy: nodeB.gy,
        sampleBox: { x: 7, y: 5, w: 2, h: 2 },
      };
    } else {
      targetState.hud.guidedTarget = null;
    }
  }

  function loadLevel(levelId, phase = GAME_PHASE.PLAYING) {
    const keepMuted = state.muted;
    state = createLevelState(getLevelConfig(levelId), { keepMuted, startPhase: phase });
    updateSurveyBeams(state);
    updateGuidedHints(state);
    return state;
  }

  function restartLevel() {
    const prevRestarts = state.stats.restarts;
    loadLevel(state.levelId, GAME_PHASE.PLAYING);
    state.stats.restarts = prevRestarts + 1;
    return state;
  }

  function togglePause() {
    if (state.phase === GAME_PHASE.PLAYING) {
      state.phase = GAME_PHASE.PAUSED;
    } else if (state.phase === GAME_PHASE.PAUSED) {
      state.phase = GAME_PHASE.PLAYING;
    }
    return state.phase;
  }

  function toggleMute() {
    state.muted = !state.muted;
    audio.setMuted(state.muted);
    return state.muted;
  }

  function stepWheel(dx, dy) {
    if (state.phase !== GAME_PHASE.PLAYING) return { moved: false, event: 'inactive' };
    const prevPhase = state.phase;
    const res = stepBoundaryWheel(state, dx, dy);

    if (res.event === 'backtrack') {
      audio.playBacktrack();
    } else if (res.event === 'trace_step' || res.event === 'armed' || res.event === 'moved') {
      audio.playStep(state.hud.exactMatch);
    } else if (res.event === 'area_mismatch' || res.event === 'beam_unaligned') {
      audio.playMismatch();
      addFloatingText(state, state.wheel.gx, state.wheel.gy - 0.35, 'RETRY LOOP', PALETTE.warnAmber);
    } else if (res.event === 'node_locked') {
      audio.playNodeLocked();
      addFloatingText(
        state,
        res.node.gx,
        res.node.gy - 0.4,
        `LOCKED ${res.enclosedArea} SQ!`,
        PALETTE.emeraldExact
      );
      const nextPhase = evaluateWinLoseState(state);
      updateGuidedHints(state);
      if (prevPhase === GAME_PHASE.PLAYING && nextPhase !== GAME_PHASE.PLAYING) {
        audio.playWin();
      }
    }

    return res;
  }

  function toggleSwitchById(switchId) {
    if (state.phase !== GAME_PHASE.PLAYING) return { toggled: false };
    const res = toggleSwitch(state, switchId);
    if (res.toggled) {
      audio.playSwitchAndMirror();
      updateGuidedHints(state);
      for (const rm of res.rotatedMirrors) {
        const m = state.mirrors.find((item) => item.id === rm.id);
        if (m) {
          addFloatingText(state, m.gx, m.gy - 0.35, `${rm.deg}°`, PALETTE.beamCyan);
        }
      }
    }
    return res;
  }

  function armOrToggleTrace() {
    if (state.phase !== GAME_PHASE.PLAYING) return;
    const { wheel, nodes } = state;
    if (!wheel.isTracing) {
      const node = nodes.find((n) => !n.completed && n.gx === wheel.gx && n.gy === wheel.gy);
      if (node) {
        armTraceAtNode(state, node);
        audio.playStep(false);
      } else {
        state.hud.statusBanner = 'Move to an uncompleted Planimeter Node or near a Sluice Switch.';
      }
    } else if (wheel.tracePoints.length <= 1) {
      cancelActiveTrace(state, 'Trace cancelled.');
    }
  }

  function cancelTrace() {
    if (state.phase !== GAME_PHASE.PLAYING) return;
    if (state.wheel.isTracing) {
      cancelActiveTrace(state, 'Trace cleared — free repositioning active.');
      audio.playBacktrack();
    }
  }

  function update(rawDt) {
    const dt = Math.min(0.05, Math.max(0, rawDt));
    if (state.phase !== GAME_PHASE.PLAYING) return state.phase;

    state.elapsed += dt;
    updateMirrorVisuals(state, dt);
    updateRunoff(state, dt);
    updateWheelAndFx(state, dt);

    const collision = checkRunoffCollisions(state, dt);
    if (collision.hitDroplet) {
      audio.playHit();
    }
    if (!state.isGuided) {
      updateGuidedHints(state);
    }

    const prevPhase = state.phase;
    const nextPhase = evaluateWinLoseState(state);
    if (prevPhase === GAME_PHASE.PLAYING && nextPhase !== prevPhase) {
      if (nextPhase === GAME_PHASE.GAME_OVER) {
        audio.playLose();
      } else {
        audio.playWin();
      }
    }

    return nextPhase;
  }

  return {
    getState: () => state,
    loadLevel,
    restartLevel,
    togglePause,
    toggleMute,
    stepWheel,
    toggleSwitchById,
    armOrToggleTrace,
    cancelTrace,
    update,
  };
}
