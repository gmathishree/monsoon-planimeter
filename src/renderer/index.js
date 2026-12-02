import { CANVAS_HEIGHT, CANVAS_WIDTH, PALETTE } from '../constants.js';
import { renderTerrain } from './terrain.js';
import { renderMirrorLayer } from './mirrorRenderer.js';
import { renderPlanimeterLayer } from './planimeterRenderer.js';
import { renderRunoffLayer } from './runoffRenderer.js';
import { renderHud } from './hudRenderer.js';
import { renderOverlay } from './overlayRenderer.js';

/**
 * Configures the HTML5 Canvas backing store for crisp HiDPI rendering while
 * maintaining a consistent 1120x680 logical coordinate system.
 */
export function configureCanvasHiDpi(canvas) {
  const dpr = typeof window !== 'undefined' ? Math.min(2, window.devicePixelRatio || 1) : 1;
  canvas.width = CANVAS_WIDTH * dpr;
  canvas.height = CANVAS_HEIGHT * dpr;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/**
 * Renders one full frame of G1515: Monsoon Planimeter in layered order.
 */
export function renderGame(ctx, state) {
  ctx.save();

  // Base backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  bg.addColorStop(0, '#0d1f1b');
  bg.addColorStop(1, PALETTE.bgDeep);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Apply playfield camera shake on runoff impacts
  ctx.save();
  if (state.fx.shakeTimer > 0) {
    const mag = state.fx.shakeIntensity * (state.fx.shakeTimer / 0.25);
    const ox = (Math.random() * 2 - 1) * mag;
    const oy = (Math.random() * 2 - 1) * mag;
    ctx.translate(ox, oy);
  }

  renderTerrain(ctx, state);
  renderMirrorLayer(ctx, state);
  renderPlanimeterLayer(ctx, state);
  renderRunoffLayer(ctx, state);
  ctx.restore();

  // Keep HUD and overlays steady during shake
  renderHud(ctx, state);
  renderOverlay(ctx, state);

  ctx.restore();
}
