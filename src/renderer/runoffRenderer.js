import { DIR_8, PALETTE } from '../constants.js';

function toScreen(metrics, gx, gy) {
  return {
    x: metrics.originX + gx * metrics.cellSize,
    y: metrics.originY + gy * metrics.cellSize,
  };
}

/**
 * Renders hillside sluice runoff gates, surge telegraph warning chevrons,
 * flowing runoff droplets with motion wakes, splash particles, and floating popups.
 */
export function renderRunoffLayer(ctx, state) {
  const { metrics, runoff, fx, elapsed } = state;

  ctx.save();

  // 1. Runoff Sluice Gates & Surge Telegraph Warnings
  for (const gate of runoff.gates) {
    const pos = toScreen(metrics, gate.gx, gate.gy);
    const dir = DIR_8[gate.dirStep];
    const angle = Math.atan2(dir.dy, dir.dx);

    // Pulsing telegraph lane when surge is imminent
    if (gate.telegraphing) {
      const pulse = 0.4 + 0.55 * Math.abs(Math.sin(elapsed * 14));
      ctx.save();
      ctx.translate(pos.x, pos.y);
      ctx.rotate(angle);

      ctx.strokeStyle = `rgba(255, 184, 77, ${pulse * 0.75})`;
      ctx.lineWidth = 2.5;
      for (let step = 1; step <= 3; step++) {
        const cx = step * metrics.cellSize * 0.55;
        ctx.beginPath();
        ctx.moveTo(cx - 7, -8);
        ctx.lineTo(cx + 4, 0);
        ctx.lineTo(cx - 7, 8);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Sluice gate stone nozzle
    ctx.save();
    ctx.translate(pos.x, pos.y);
    ctx.rotate(angle);

    ctx.fillStyle = gate.telegraphing ? '#6b3228' : '#243a40';
    ctx.strokeStyle = gate.telegraphing ? PALETTE.warnAmber : PALETTE.runoffCore;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(-12, -10, 22, 20, 4);
    ctx.fill();
    ctx.stroke();

    // Nozzle lip
    ctx.fillStyle = gate.telegraphing ? PALETTE.warnAmber : PALETTE.runoffFoam;
    ctx.fillRect(8, -6, 5, 12);
    ctx.restore();
  }

  // 2. Overflowing Monsoon Runoff Droplets
  for (const drop of runoff.droplets) {
    const pos = toScreen(metrics, drop.x, drop.y);
    const r = drop.radius * metrics.cellSize;
    const speed = Math.hypot(drop.vx, drop.vy) || 1;
    const nx = drop.vx / speed;
    const ny = drop.vy / speed;

    // Directional foam wake
    ctx.strokeStyle = 'rgba(69, 215, 255, 0.45)';
    ctx.lineWidth = r * 1.15;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pos.x - nx * r * 1.9, pos.y - ny * r * 1.9);
    ctx.lineTo(pos.x, pos.y);
    ctx.stroke();

    // Droplet body
    const grad = ctx.createRadialGradient(
      pos.x - r * 0.25,
      pos.y - r * 0.25,
      r * 0.15,
      pos.x,
      pos.y,
      r
    );
    grad.addColorStop(0, PALETTE.runoffFoam);
    grad.addColorStop(0.55, PALETTE.runoffCore);
    grad.addColorStop(1, 'rgba(18, 120, 165, 0.85)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // 3. Water Splash Particles
  for (const sp of runoff.splashes) {
    const pos = toScreen(metrics, sp.x, sp.y);
    const alpha = Math.max(0, sp.life / sp.maxLife);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = sp.color;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, 3.2 * alpha + 1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // 4. Floating Feedback Popups
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const ft of fx.floatingTexts) {
    const pos = toScreen(metrics, ft.x, ft.y);
    const alpha = Math.max(0, Math.min(1, ft.life / ft.maxLife));
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.lineWidth = 3;
    ctx.strokeText(ft.text, pos.x, pos.y);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, pos.x, pos.y);
  }
  ctx.globalAlpha = 1;

  ctx.restore();
}
