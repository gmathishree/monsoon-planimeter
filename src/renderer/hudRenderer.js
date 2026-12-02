import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  HUD_RIGHT_WIDTH,
  HUD_TOP_HEIGHT,
  PALETTE,
} from '../constants.js';

function drawButton(ctx, rect, label, active = false, accent = PALETTE.brass) {
  ctx.save();
  ctx.fillStyle = active ? 'rgba(216, 176, 92, 0.25)' : 'rgba(17, 36, 31, 0.95)';
  ctx.strokeStyle = active ? PALETTE.goldGlow : accent;
  ctx.lineWidth = active ? 2 : 1.3;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = active ? PALETTE.goldGlow : PALETTE.textPrimary;
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 0.5);
  ctx.restore();
}

function drawGaugeBar(ctx, x, y, w, h, label, value, maxVal, fillColor, warnInverse = false) {
  const pct = Math.max(0, Math.min(1, value / Math.max(1, maxVal)));
  ctx.save();
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y - 5);

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(pct * 100)}%`, x + w, y - 5);

  ctx.fillStyle = '#091512';
  ctx.strokeStyle = PALETTE.bgPanelBorder;
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 5);
  ctx.fill();
  ctx.stroke();

  let barColor = fillColor;
  if (!warnInverse) {
    if (pct < 0.3) barColor = PALETTE.dangerRed;
    else if (pct < 0.6) barColor = PALETTE.warnAmber;
  } else {
    if (pct > 0.75) barColor = PALETTE.dangerRed;
    else if (pct > 0.45) barColor = PALETTE.warnAmber;
  }

  if (pct > 0.01) {
    ctx.fillStyle = barColor;
    ctx.beginPath();
    ctx.roundRect(x + 1.5, y + 1.5, Math.max(4, (w - 3) * pct), h - 3, 4);
    ctx.fill();
  }
  ctx.restore();
}

function drawPlanimeterDial(ctx, cx, cy, r, hud) {
  ctx.save();
  ctx.fillStyle = '#0c1d19';
  ctx.strokeStyle = hud.exactMatch ? PALETTE.emeraldExact : PALETTE.brass;
  ctx.lineWidth = hud.exactMatch ? 3 : 2;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Dial ticks
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI * 0.75 + (i / 10) * Math.PI * 1.5;
    ctx.strokeStyle = i === 10 ? PALETTE.emeraldExact : 'rgba(236, 245, 239, 0.3)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * (r - 8), cy + Math.sin(a) * (r - 8));
    ctx.lineTo(cx + Math.cos(a) * (r - 3), cy + Math.sin(a) * (r - 3));
    ctx.stroke();
  }

  // Needle
  const ratio = hud.targetArea > 0 ? Math.min(1.25, hud.currentArea / hud.targetArea) : 0;
  const needleAngle = Math.PI * 0.75 + Math.min(1, ratio) * Math.PI * 1.5;
  ctx.strokeStyle = hud.exactMatch
    ? PALETTE.emeraldExact
    : hud.currentArea > hud.targetArea
    ? PALETTE.dangerRed
    : PALETTE.goldGlow;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(needleAngle) * (r - 10), cy + Math.sin(needleAngle) * (r - 10));
  ctx.stroke();

  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`${hud.currentArea} / ${hud.targetArea}`, cx, cy + r - 9);
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(/\s+/);
  let line = '';
  let lineIndex = 0;

  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      ctx.fillText(line, x, y + lineIndex * lineHeight);
      line = word;
      lineIndex += 1;
      if (lineIndex >= maxLines - 1) break;
    } else {
      line = test;
    }
  }
  if (line && lineIndex < maxLines) {
    ctx.fillText(line, x, y + lineIndex * lineHeight);
  }
}

/**
 * Renders the integrated Canvas HUD: top header bar with level/action buttons
 * and right tactical sidebar with live Planimeter Dial, meters, nodes, and controls.
 */
export function renderHud(ctx, state) {
  const { hud, wheel, runoff, nodes, mirrors, levelId, levelTitle, elapsed, score } = state;

  ctx.save();

  // --- TOP HEADER BAR ---
  ctx.fillStyle = 'rgba(13, 28, 24, 0.96)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, HUD_TOP_HEIGHT);
  ctx.strokeStyle = PALETTE.bgPanelBorder;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(0, HUD_TOP_HEIGHT);
  ctx.lineTo(CANVAS_WIDTH, HUD_TOP_HEIGHT);
  ctx.stroke();

  // Title & timer/score
  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('G1515  •  MONSOON PLANIMETER', 20, 22);

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = 'bold 17px "Segoe UI", sans-serif';
  ctx.fillText(levelTitle, 20, 44);

  const mins = Math.floor(elapsed / 60);
  const secs = Math.floor(elapsed % 60);
  const clockStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText(`Time: ${clockStr}   |   Score: ${score}`, 20, 66);

  // Live Status Banner
  const bannerX = 355;
  const bannerW = 455;
  ctx.fillStyle = runoff.activeSurgeBanner ? 'rgba(92, 34, 28, 0.85)' : 'rgba(9, 22, 18, 0.85)';
  ctx.strokeStyle = runoff.activeSurgeBanner ? PALETTE.warnAmber : 'rgba(201, 164, 92, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.roundRect(bannerX, 14, bannerW, 56, 7);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = runoff.activeSurgeBanner ? PALETTE.warnAmber : PALETTE.emeraldExact;
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.fillText(
    runoff.activeSurgeBanner || (hud.exactMatch ? 'EXACT AREA MATCH — RETURN TO NODE!' : 'SURVEYOR LOG'),
    bannerX + 12,
    31
  );

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = '12px "Segoe UI", sans-serif';
  wrapText(ctx, hud.statusBanner, bannerX + 12, 49, bannerW - 24, 15, 2);

  // Top-right interactive buttons
  const btnL1 = { x: 830, y: 14, w: 62, h: 28 };
  const btnL2 = { x: 898, y: 14, w: 62, h: 28 };
  const btnRestart = { x: 966, y: 14, w: 72, h: 28 };
  const btnMute = { x: 1044, y: 14, w: 58, h: 28 };

  hud.buttonRects = {
    level1: btnL1,
    level2: btnL2,
    restart: btnRestart,
    mute: btnMute,
  };

  drawButton(ctx, btnL1, 'Lvl 1', levelId === 1);
  drawButton(ctx, btnL2, 'Lvl 2', levelId === 2);
  drawButton(ctx, btnRestart, 'Reset (R)', false, PALETTE.emeraldExact);
  drawButton(ctx, btnMute, state.muted ? 'Muted' : 'Audio', !state.muted, PALETTE.beamCyan);

  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '11px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText('Click canvas or use WASD / Arrows + Space', CANVAS_WIDTH - 18, 66);

  // --- RIGHT SIDEBAR ---
  const sideX = CANVAS_WIDTH - HUD_RIGHT_WIDTH;
  ctx.fillStyle = 'rgba(13, 28, 24, 0.94)';
  ctx.fillRect(sideX, HUD_TOP_HEIGHT, HUD_RIGHT_WIDTH, CANVAS_HEIGHT - HUD_TOP_HEIGHT);
  ctx.strokeStyle = PALETTE.bgPanelBorder;
  ctx.beginPath();
  ctx.moveTo(sideX, HUD_TOP_HEIGHT);
  ctx.lineTo(sideX, CANVAS_HEIGHT);
  ctx.stroke();

  const padX = sideX + 16;
  const innerW = HUD_RIGHT_WIDTH - 32;

  // Planimeter Dial Section
  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('TERRACE PLANIMETER DIAL', padX, HUD_TOP_HEIGHT + 22);

  drawPlanimeterDial(ctx, padX + 44, HUD_TOP_HEIGHT + 74, 38, hud);

  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText('Enclosed Area:', padX + 98, HUD_TOP_HEIGHT + 52);
  ctx.fillStyle = hud.exactMatch ? PALETTE.emeraldExact : PALETTE.textPrimary;
  ctx.font = 'bold 18px "Segoe UI", sans-serif';
  ctx.fillText(`${hud.currentArea} sq`, padX + 98, HUD_TOP_HEIGHT + 72);

  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '12px "Segoe UI", sans-serif';
  ctx.fillText(`Target: ${hud.targetArea} sq`, padX + 98, HUD_TOP_HEIGHT + 92);

  // Integrity & Overflow Gauges
  drawGaugeBar(
    ctx,
    padX,
    HUD_TOP_HEIGHT + 144,
    innerW,
    13,
    'BOUNDARY WHEEL INTEGRITY',
    wheel.integrity,
    wheel.maxIntegrity,
    PALETTE.emeraldExact,
    false
  );

  drawGaugeBar(
    ctx,
    padX,
    HUD_TOP_HEIGHT + 186,
    innerW,
    13,
    'MONSOON BASIN OVERFLOW',
    runoff.overflow,
    runoff.maxOverflow,
    PALETTE.runoffCore,
    true
  );

  // Multi-node checklist
  let nodeY = HUD_TOP_HEIGHT + 224;
  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('PLANIMETER NODES', padX, nodeY);
  nodeY += 12;

  for (const node of nodes) {
    ctx.fillStyle = node.completed ? 'rgba(75, 227, 154, 0.14)' : 'rgba(9, 22, 18, 0.78)';
    ctx.strokeStyle = node.completed
      ? PALETTE.emeraldExact
      : node.requireBeam && !node.beamAligned
      ? PALETTE.warnAmber
      : 'rgba(201, 164, 92, 0.3)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(padX, nodeY, innerW, 34, 6);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = node.completed ? PALETTE.emeraldExact : node.color;
    ctx.font = 'bold 12px "Segoe UI", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`${node.label}  (${node.gx},${node.gy})`, padX + 10, nodeY + 15);

    ctx.fillStyle = PALETTE.textMuted;
    ctx.font = '11px "Segoe UI", sans-serif';
    const sub = node.completed
      ? `Locked ${node.enclosedArea} sq`
      : node.requireBeam && !node.beamAligned
      ? `Need ${node.targetArea} sq • Align Beam`
      : `Target: ${node.targetArea} sq`;
    ctx.fillText(sub, padX + 10, nodeY + 28);

    ctx.textAlign = 'right';
    ctx.fillStyle = node.completed ? PALETTE.emeraldExact : PALETTE.textPrimary;
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.fillText(node.completed ? '✓ DONE' : `${node.targetArea} sq`, padX + innerW - 10, nodeY + 21);

    nodeY += 40;
  }

  // Mirror angles summary
  const mirrorY = Math.max(nodeY + 8, HUD_TOP_HEIGHT + 362);
  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('45° MIRROR PANELS', padX, mirrorY);

  const pillW = Math.floor((innerW - 8) / 2);
  mirrors.forEach((m, idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const px = padX + col * (pillW + 8);
    const py = mirrorY + 8 + row * 24;

    ctx.fillStyle = 'rgba(9, 22, 18, 0.85)';
    ctx.strokeStyle = 'rgba(126, 249, 255, 0.3)';
    ctx.beginPath();
    ctx.roundRect(px, py, pillW, 20, 4);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = m.color;
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${m.label}: ${m.angleStep * 45}°`, px + pillW / 2, py + 13.5);
  });

  // Field Guide / Controls card
  const hintBoxY = CANVAS_HEIGHT - 122;
  ctx.fillStyle = 'rgba(9, 22, 18, 0.9)';
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.28)';
  ctx.beginPath();
  ctx.roundRect(padX, hintBoxY, innerW, 108, 6);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = PALETTE.goldGlow;
  ctx.font = 'bold 11px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(state.isGuided ? 'GUIDED FIELD NOTE' : 'TACTICAL NOTE', padX + 10, hintBoxY + 17);

  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '11px "Segoe UI", sans-serif';
  wrapText(ctx, hud.hintText, padX + 10, hintBoxY + 34, innerW - 20, 14, 3);

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = '10.5px "Segoe UI", sans-serif';
  ctx.fillText('WASD/Arrows: Trace  •  Space/E: Switch', padX + 10, hintBoxY + 84);
  ctx.fillText('Esc: Clear Trace  •  R: Instant Restart', padX + 10, hintBoxY + 99);

  ctx.restore();
}
