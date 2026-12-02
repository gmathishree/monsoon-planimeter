import { CANVAS_HEIGHT, CANVAS_WIDTH, GAME_PHASE, TUNING } from './constants.js';
import { findSwitchNear } from './mirrors.js';

function hitRect(rect, x, y) {
  return rect && x >= rect.x && x <= rect.x + rect.w && y >= rect.y && y <= rect.y + rect.h;
}

function clientToLogical(canvas, clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: ((clientX - rect.left) / rect.width) * CANVAS_WIDTH,
    y: ((clientY - rect.top) / rect.height) * CANVAS_HEIGHT,
  };
}

function getNearestVertex(state, lx, ly) {
  const { metrics } = state;
  const gx = Math.round((lx - metrics.originX) / metrics.cellSize);
  const gy = Math.round((ly - metrics.originY) / metrics.cellSize);
  if (gx < 0 || gy < 0 || gx > metrics.cols || gy > metrics.rows) return null;

  const vx = metrics.originX + gx * metrics.cellSize;
  const vy = metrics.originY + gy * metrics.cellSize;
  if (Math.hypot(lx - vx, ly - vy) > metrics.cellSize * 0.45) return null;
  return { gx, gy };
}

function keyToDirection(key) {
  const k = key.toLowerCase();
  if (k === 'arrowup' || k === 'w') return { dx: 0, dy: -1, code: 'up' };
  if (k === 'arrowdown' || k === 's') return { dx: 0, dy: 1, code: 'down' };
  if (k === 'arrowleft' || k === 'a') return { dx: -1, dy: 0, code: 'left' };
  if (k === 'arrowright' || k === 'd') return { dx: 1, dy: 0, code: 'right' };
  return null;
}

/**
 * Attaches keyboard and mouse listeners to drive the game via an actions adapter.
 * Returns `{ updateHold(dt), destroy() }`.
 */
export function attachInputController(canvas, getState, actions) {
  const heldDirStack = [];
  let holdTimer = 0;
  let pointerDown = false;

  function stepStraightToward(state, targetGx, targetGy) {
    const dxTotal = targetGx - state.wheel.gx;
    const dyTotal = targetGy - state.wheel.gy;
    if (dxTotal !== 0 && dyTotal !== 0) return;

    const steps = Math.abs(dxTotal) + Math.abs(dyTotal);
    if (steps === 0 || steps > 8) return;

    const sx = Math.sign(dxTotal);
    const sy = Math.sign(dyTotal);
    for (let i = 0; i < steps; i++) {
      const res = actions.stepWheel(sx, sy);
      if (!res || !res.moved || res.event === 'node_locked' || res.event === 'area_mismatch' || res.event === 'beam_unaligned') {
        break;
      }
    }
  }

  function handleOverlayAction(slot) {
    const state = getState();
    if (state.phase === GAME_PHASE.TITLE) {
      actions.loadLevel(slot === 'secondary' ? 2 : 1);
    } else if (state.phase === GAME_PHASE.PAUSED) {
      if (slot === 'primary') actions.togglePause();
      else actions.restartLevel();
    } else if (state.phase === GAME_PHASE.LEVEL_COMPLETE) {
      if (slot === 'primary') actions.loadLevel(2);
      else actions.restartLevel();
    } else if (state.phase === GAME_PHASE.VICTORY) {
      if (slot === 'primary') actions.restartLevel();
      else actions.loadLevel(1);
    } else if (state.phase === GAME_PHASE.GAME_OVER) {
      if (slot === 'primary') actions.restartLevel();
      else if (state.levelId === 2) actions.loadLevel(1);
      else actions.restartLevel();
    }
  }

  function onKeyDown(e) {
    const state = getState();
    const k = e.key.toLowerCase();

    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) {
      e.preventDefault();
    }

    if (k === 'r') {
      actions.restartLevel();
      return;
    }
    if (k === '1') {
      actions.loadLevel(1);
      return;
    }
    if (k === '2') {
      actions.loadLevel(2);
      return;
    }
    if (k === 'm') {
      actions.toggleMute();
      return;
    }
    if (k === 'p') {
      actions.togglePause();
      return;
    }

    if (state.phase !== GAME_PHASE.PLAYING) {
      if (k === 'enter' || k === ' ') {
        handleOverlayAction('primary');
      }
      return;
    }

    if (k === 'escape' || k === 'c') {
      actions.cancelTrace();
      return;
    }

    if (k === ' ' || k === 'e') {
      const nearbySwitch = findSwitchNear(state, state.wheel.gx, state.wheel.gy, 0.85);
      if (nearbySwitch) {
        actions.toggleSwitchById(nearbySwitch.id);
      } else {
        actions.armOrToggleTrace();
      }
      return;
    }

    const dir = keyToDirection(e.key);
    if (dir && !e.repeat) {
      // Remove duplicate if already present, push latest to front
      const idx = heldDirStack.findIndex((d) => d.code === dir.code);
      if (idx !== -1) heldDirStack.splice(idx, 1);
      heldDirStack.push(dir);
      holdTimer = TUNING.STEP_REPEAT_DELAY * 1.45;
      actions.stepWheel(dir.dx, dir.dy);
    }
  }

  function onKeyUp(e) {
    const dir = keyToDirection(e.key);
    if (!dir) return;
    const idx = heldDirStack.findIndex((d) => d.code === dir.code);
    if (idx !== -1) heldDirStack.splice(idx, 1);
  }

  function onMouseMove(e) {
    const state = getState();
    const { x, y } = clientToLogical(canvas, e.clientX, e.clientY);
    const { metrics, switches, mirrors } = state;

    state.hud.hoverVertex = getNearestVertex(state, x, y);

    state.hud.hoverSwitchId = null;
    for (const sw of switches) {
      const sx = metrics.originX + sw.gx * metrics.cellSize;
      const sy = metrics.originY + sw.gy * metrics.cellSize;
      if (Math.hypot(x - sx, y - sy) <= 20) {
        state.hud.hoverSwitchId = sw.id;
        break;
      }
    }

    state.hud.hoverMirrorId = null;
    for (const m of mirrors) {
      const mx = metrics.originX + m.gx * metrics.cellSize;
      const my = metrics.originY + m.gy * metrics.cellSize;
      if (Math.hypot(x - mx, y - my) <= 24) {
        state.hud.hoverMirrorId = m.id;
        break;
      }
    }

    const btns = state.hud.buttonRects || {};
    const ov = state.hud.overlayButtons || {};
    const overButton =
      hitRect(btns.level1, x, y) ||
      hitRect(btns.level2, x, y) ||
      hitRect(btns.restart, x, y) ||
      hitRect(btns.mute, x, y) ||
      (state.phase !== GAME_PHASE.PLAYING && (hitRect(ov.primary, x, y) || hitRect(ov.secondary, x, y)));
    canvas.style.cursor = overButton || state.hud.hoverSwitchId ? 'pointer' : 'crosshair';

    if (pointerDown && state.phase === GAME_PHASE.PLAYING && state.hud.hoverVertex) {
      const hv = state.hud.hoverVertex;
      const dx = hv.gx - state.wheel.gx;
      const dy = hv.gy - state.wheel.gy;
      if (Math.abs(dx) + Math.abs(dy) === 1) {
        actions.stepWheel(dx, dy);
      }
    }
  }

  function onMouseDown(e) {
    pointerDown = true;
    const state = getState();
    const { x, y } = clientToLogical(canvas, e.clientX, e.clientY);

    // Top HUD buttons always clickable
    const btns = state.hud.buttonRects || {};
    if (hitRect(btns.level1, x, y)) {
      actions.loadLevel(1);
      return;
    }
    if (hitRect(btns.level2, x, y)) {
      actions.loadLevel(2);
      return;
    }
    if (hitRect(btns.restart, x, y)) {
      actions.restartLevel();
      return;
    }
    if (hitRect(btns.mute, x, y)) {
      actions.toggleMute();
      return;
    }

    // Modal overlay buttons
    if (state.phase !== GAME_PHASE.PLAYING) {
      const ov = state.hud.overlayButtons || {};
      if (hitRect(ov.primary, x, y)) {
        handleOverlayAction('primary');
      } else if (hitRect(ov.secondary, x, y)) {
        handleOverlayAction('secondary');
      }
      return;
    }

    // Direct switch click on playfield
    if (state.hud.hoverSwitchId) {
      actions.toggleSwitchById(state.hud.hoverSwitchId);
      return;
    }

    // Click grid vertex to step along straight grid path
    const hv = getNearestVertex(state, x, y);
    if (hv) {
      stepStraightToward(state, hv.gx, hv.gy);
    }
  }

  function onMouseUp() {
    pointerDown = false;
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('mousedown', onMouseDown);
  window.addEventListener('mouseup', onMouseUp);

  return {
    updateHold(dt) {
      const state = getState();
      if (state.phase !== GAME_PHASE.PLAYING || heldDirStack.length === 0) return;
      holdTimer -= dt;
      if (holdTimer <= 0) {
        holdTimer = TUNING.STEP_REPEAT_DELAY;
        const activeDir = heldDirStack[heldDirStack.length - 1];
        actions.stepWheel(activeDir.dx, activeDir.dy);
      }
    },
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('mousedown', onMouseDown);
      window.removeEventListener('mouseup', onMouseUp);
    },
  };
}
