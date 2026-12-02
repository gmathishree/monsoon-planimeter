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

  function loadLevel(levelId, phase = GAME_PHASE.PLAYING) {
    const keepMuted = state.muted;
    state = createLevelState(getLevelConfig(levelId), { keepMuted, startPhase: phase });
    updateSurveyBeams(state);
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
