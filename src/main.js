import { GAME_PHASE } from './constants.js';
import { createGameSession } from './game.js';
import { attachInputController } from './input.js';
import { configureCanvasHiDpi, renderGame } from './renderer/index.js';

const canvas = document.getElementById('game-canvas');
if (canvas) {
  let ctx = configureCanvasHiDpi(canvas);
  const session = createGameSession({
    initialLevel: 1,
    startPhase: GAME_PHASE.TITLE,
  });

  const input = attachInputController(canvas, session.getState, session);

  window.addEventListener('resize', () => {
    ctx = configureCanvasHiDpi(canvas);
  });

  // Expose debug handle for automated inspection without affecting gameplay
  window.__MONSOON_PLANIMETER__ = session;

  let lastTime = performance.now();
  function frame(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    input.updateHold(dt);
    session.update(dt);
    renderGame(ctx, session.getState());

    requestAnimationFrame(frame);
  }

  requestAnimationFrame(frame);
}
