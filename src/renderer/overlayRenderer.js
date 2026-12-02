import { CANVAS_HEIGHT, CANVAS_WIDTH, GAME_PHASE, PALETTE } from '../constants.js';

function drawOverlayButton(ctx, rect, label, primary = true, accent = PALETTE.emeraldExact) {
  ctx.save();
  ctx.fillStyle = primary ? accent : 'rgba(18, 38, 33, 0.96)';
  ctx.strokeStyle = primary ? '#ffffff' : accent;
  ctx.lineWidth = primary ? 1.5 : 1.6;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = primary ? '#091713' : PALETTE.textPrimary;
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, rect.x + rect.w / 2, rect.y + rect.h / 2 + 1);
  ctx.restore();
}

function drawStatRow(ctx, x, y, w, label, value) {
  ctx.fillStyle = PALETTE.textMuted;
  ctx.font = '13px "Segoe UI", sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(label, x, y);

  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = 'bold 13px "Segoe UI", sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(value, x + w, y);
}

/**
 * Renders state-driven modal overlays for Title, Pause, Level 1 Complete,
 * Level 2 Victory, and Game Over, registering clickable action buttons.
 */
export function renderOverlay(ctx, state) {
  state.hud.overlayButtons = {};
  if (state.phase === GAME_PHASE.PLAYING) return;

  ctx.save();
  ctx.fillStyle = 'rgba(6, 14, 12, 0.74)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  const cardW = 500;
  const cardH = 340;
  const cardX = (CANVAS_WIDTH - cardW) / 2;
  const cardY = (CANVAS_HEIGHT - cardH) / 2;

  let accent = PALETTE.brass;
  let heading = '';
  let subtext = '';
  let primaryLabel = '';
  let secondaryLabel = '';

  if (state.phase === GAME_PHASE.TITLE) {
    accent = PALETTE.goldGlow;
    heading = 'G1515: MONSOON PLANIMETER';
    subtext =
      'Trace boundary wheels around terrace-sluice nodes to enclose exact territory areas while rotating 45° mirror panels to align beams and deflect overflowing monsoon runoff.';
    primaryLabel = 'Start Level 1 (Enter)';
    secondaryLabel = 'Play Level 2 (2)';
  } else if (state.phase === GAME_PHASE.PAUSED) {
    accent = PALETTE.beamCyan;
    heading = 'SURVEY PAUSED';
    subtext = 'Inspect your terrace routes and 45° mirror angles before resuming.';
    primaryLabel = 'Resume (P)';
    secondaryLabel = 'Instant Restart (R)';
  } else if (state.phase === GAME_PHASE.LEVEL_COMPLETE) {
    accent = PALETTE.emeraldExact;
    heading = 'LEVEL 1 COMPLETE!';
    subtext =
      'Calm Terrace Sluices calibrated. Next: Level 2 introduces multi-node enclosures, coupled 45° deflectors, and active monsoon surges.';
    primaryLabel = 'Advance to Level 2 (Enter)';
    secondaryLabel = 'Replay Level 1 (R)';
  } else if (state.phase === GAME_PHASE.VICTORY) {
    accent = PALETTE.goldGlow;
    heading = 'MONSOON CASCADE MASTERED!';
    subtext =
      'All multi-node terrace territories locked cleanly despite overflowing monsoon runoff!';
    primaryLabel = 'Replay Level 2 (Enter / R)';
    secondaryLabel = 'Level 1 (1)';
  } else if (state.phase === GAME_PHASE.GAME_OVER) {
    accent = PALETTE.dangerRed;
    heading = 'TERRACE BREACH — RUN FAILED';
    subtext = state.loseReason || 'Monsoon runoff overwhelmed the terrace sluice.';
    primaryLabel = 'Instant Restart (R / Enter)';
    secondaryLabel = state.levelId === 2 ? 'Switch to Level 1 (1)' : 'Continue Trying';
  }

  // Modal panel
  ctx.fillStyle = '#0e201b';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.stroke();

  // Heading
  ctx.fillStyle = accent;
  ctx.font = 'bold 24px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(heading, CANVAS_WIDTH / 2, cardY + 46);

  // Wrapped description
  ctx.fillStyle = PALETTE.textPrimary;
  ctx.font = '14px "Segoe UI", sans-serif';
  const words = subtext.split(/\s+/);
  let line = '';
  let lineY = cardY + 84;
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > cardW - 64 && line) {
      ctx.fillText(line, CANVAS_WIDTH / 2, lineY);
      line = w;
      lineY += 20;
    } else {
      line = test;
    }
  }
  if (line) ctx.fillText(line, CANVAS_WIDTH / 2, lineY);

  // Metrics box
  const statsY = cardY + 158;
  ctx.fillStyle = 'rgba(8, 17, 14, 0.85)';
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.25)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(cardX + 34, statsY, cardW - 68, 92, 8);
  ctx.fill();
  ctx.stroke();

  const lockedCount = state.nodes.filter((n) => n.completed).length;
  const mins = Math.floor(state.elapsed / 60);
  const secs = Math.floor(state.elapsed % 60);
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  drawStatRow(ctx, cardX + 52, statsY + 24, cardW - 104, 'Nodes Locked', `${lockedCount} / ${state.nodes.length}`);
  drawStatRow(
    ctx,
    cardX + 52,
    statsY + 46,
    cardW - 104,
    'Wheel Integrity / Overflow',
    `${Math.round(state.wheel.integrity)}%  /  ${Math.round(state.runoff.overflow)}%`
  );
  drawStatRow(
    ctx,
    cardX + 52,
    statsY + 68,
    cardW - 104,
    'Elapsed Time / Score',
    `${timeStr}  /  ${state.score}`
  );

  // Action buttons
  const btnW = 205;
  const btnH = 42;
  const btnY = cardY + cardH - 64;
  const primaryRect = { x: CANVAS_WIDTH / 2 - btnW - 10, y: btnY, w: btnW, h: btnH };
  const secondaryRect = { x: CANVAS_WIDTH / 2 + 10, y: btnY, w: btnW, h: btnH };

  state.hud.overlayButtons = {
    primary: primaryRect,
    secondary: secondaryRect,
  };

  drawOverlayButton(ctx, primaryRect, primaryLabel, true, accent);
  drawOverlayButton(ctx, secondaryRect, secondaryLabel, false, accent);

  ctx.restore();
}
