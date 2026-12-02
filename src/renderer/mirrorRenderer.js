import { DIR_8, PALETTE } from '../constants.js';

function toScreen(metrics, gx, gy) {
  return {
    x: metrics.originX + gx * metrics.cellSize,
    y: metrics.originY + gy * metrics.cellSize,
  };
}

/**
 * Renders switch-to-mirror linkage filaments, the optical calibration emitter
 * and reflected survey beams, 45-degree rotating mirror panels, and sluice switches.
 */
export function renderMirrorLayer(ctx, state) {
  const { metrics, mirrors, switches, beamEmitter, beams, wheel, hud, elapsed } = state;

  ctx.save();

  // 1. Switch-to-mirror linkage lines
  for (const sw of switches) {
    const swPos = toScreen(metrics, sw.gx, sw.gy);
    const isNearOrHover =
      hud.hoverSwitchId === sw.id || Math.hypot(sw.gx - wheel.gx, sw.gy - wheel.gy) <= 0.85;

    for (const mirrorId of sw.mirrorIds) {
      const m = mirrors.find((item) => item.id === mirrorId);
      if (!m) continue;
      const mPos = toScreen(metrics, m.gx, m.gy);

      ctx.save();
      ctx.setLineDash([4, 5]);
      ctx.strokeStyle = isNearOrHover ? sw.color : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = isNearOrHover ? 2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(swPos.x, swPos.y);
      ctx.lineTo(mPos.x, mPos.y);
      ctx.stroke();
      ctx.restore();
    }
  }

  // 2. Optical Planimeter Survey Beam Emitter & Reflected Segments
  if (beamEmitter) {
    const emPos = toScreen(metrics, beamEmitter.gx, beamEmitter.gy);
    const dir = DIR_8[beamEmitter.dirStep];

    // Beam segments
    for (const seg of beams) {
      const p1 = toScreen(metrics, seg.x1, seg.y1);
      const p2 = toScreen(metrics, seg.x2, seg.y2);

      // Outer cyan bloom
      ctx.strokeStyle = 'rgba(126, 249, 255, 0.25)';
      ctx.lineWidth = 8;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Inner crisp core
      ctx.strokeStyle = PALETTE.beamCyan;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();

      // Traveling optical pulse dashes
      ctx.save();
      ctx.setLineDash([7, 11]);
      ctx.lineDashOffset = -elapsed * 65;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.stroke();
      ctx.restore();
    }

    // Emitter prism housing
    ctx.save();
    ctx.translate(emPos.x, emPos.y);
    ctx.rotate(Math.atan2(dir.dy, dir.dx));
    ctx.fillStyle = '#1b363c';
    ctx.strokeStyle = PALETTE.beamCyan;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(-8, -8);
    ctx.lineTo(-8, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 3. 45-Degree Rotating Mirror Panels
  for (const mirror of mirrors) {
    const pos = toScreen(metrics, mirror.gx, mirror.gy);
    const radius = metrics.cellSize * 0.36;
    const isFlash = mirror.flashTimer > 0;
    const isHover = hud.hoverMirrorId === mirror.id;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    // Turntable base with 8 discrete 45-degree tick marks
    ctx.fillStyle = 'rgba(14, 30, 27, 0.85)';
    ctx.strokeStyle = isFlash ? PALETTE.goldGlow : 'rgba(216, 176, 92, 0.45)';
    ctx.lineWidth = isFlash ? 2.5 : 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1;
    for (let s = 0; s < 8; s++) {
      const a = (s * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * (radius - 4), Math.sin(a) * (radius - 4));
      ctx.lineTo(Math.cos(a) * radius, Math.sin(a) * radius);
      ctx.stroke();
    }

    // Rotating mirror blade
    ctx.save();
    ctx.rotate(mirror.visualAngle);

    const bladeHalfLen = radius * 0.92;
    // Flash aura
    if (isFlash || isHover) {
      ctx.strokeStyle = isFlash ? 'rgba(255, 212, 102, 0.65)' : 'rgba(126, 249, 255, 0.45)';
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-bladeHalfLen, 0);
      ctx.lineTo(bladeHalfLen, 0);
      ctx.stroke();
    }

    // Brass spine
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-bladeHalfLen, 0);
    ctx.lineTo(bladeHalfLen, 0);
    ctx.stroke();

    // Reflective glass core
    ctx.strokeStyle = mirror.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-bladeHalfLen + 2, 0);
    ctx.lineTo(bladeHalfLen - 2, 0);
    ctx.stroke();

    // Pivot pin
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Label + exact 45° angle pill
    const deg = mirror.angleStep * 45;
    const label = `${mirror.label} ${deg}°`;
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    const tw = ctx.measureText(label).width + 8;
    ctx.fillStyle = 'rgba(10, 22, 19, 0.88)';
    ctx.beginPath();
    ctx.roundRect(-tw / 2, radius + 3, tw, 14, 4);
    ctx.fill();
    ctx.fillStyle = mirror.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, 0, radius + 10);

    if (isHover) {
      const controller = switches.find((sw) => sw.mirrorIds.includes(mirror.id));
      const tip = controller
        ? `Controlled by ${controller.label} (${controller.stepDelta > 0 ? '+45°' : '-45°'})`
        : `${deg}° Mirror`;
      ctx.font = 'bold 10px "Segoe UI", sans-serif';
      const tipW = ctx.measureText(tip).width + 12;
      ctx.fillStyle = 'rgba(10, 22, 19, 0.94)';
      ctx.strokeStyle = mirror.color;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(-tipW / 2, -radius - 22, tipW, 16, 4);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.textPrimary;
      ctx.fillText(tip, 0, -radius - 14);
    }

    ctx.restore();
  }

  // 4. Interactive Sluice Toggle Switches
  for (const sw of switches) {
    const pos = toScreen(metrics, sw.gx, sw.gy);
    const isNear = Math.hypot(sw.gx - wheel.gx, sw.gy - wheel.gy) <= 0.85;
    const isHover = hud.hoverSwitchId === sw.id;

    ctx.save();
    ctx.translate(pos.x, pos.y);

    if (isNear || isHover) {
      const pulse = 1 + 0.12 * Math.sin(elapsed * 7);
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 17 * pulse, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Octagonal switch pad
    ctx.fillStyle = '#1b2b27';
    ctx.strokeStyle = sw.color;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.roundRect(-11, -11, 22, 22, 5);
    ctx.fill();
    ctx.stroke();

    // Lever indicator flips each toggle
    const leverAngle = sw.toggledCount % 2 === 0 ? -0.45 : 0.45;
    ctx.save();
    ctx.rotate(leverAngle);
    ctx.strokeStyle = '#ecf5ef';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(0, 4);
    ctx.lineTo(0, -6);
    ctx.stroke();
    ctx.fillStyle = sw.color;
    ctx.beginPath();
    ctx.arc(0, -6, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Switch label
    ctx.font = 'bold 10px "Segoe UI", sans-serif';
    ctx.fillStyle = sw.color;
    ctx.textAlign = 'center';
    ctx.fillText(sw.label, 0, 21);

    if (isNear || isHover) {
      ctx.fillStyle = 'rgba(10, 22, 19, 0.92)';
      ctx.beginPath();
      ctx.roundRect(-34, -30, 68, 15, 4);
      ctx.fill();
      ctx.fillStyle = PALETTE.goldGlow;
      ctx.font = 'bold 9px "Segoe UI", sans-serif';
      ctx.fillText('SPACE +45°', 0, -20);
    }

    ctx.restore();
  }

  ctx.restore();
}
