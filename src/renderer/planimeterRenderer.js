import { PALETTE } from '../constants.js';

function toScreen(metrics, gx, gy) {
  return {
    x: metrics.originX + gx * metrics.cellSize,
    y: metrics.originY + gy * metrics.cellSize,
  };
}

/**
 * Draws a hinged two-segment mechanical planimeter arm between the anchor node
 * and the moving Boundary Wheel sprite.
 */
function drawPlanimeterArm(ctx, anchorPt, wheelPt) {
  const dx = wheelPt.x - anchorPt.x;
  const dy = wheelPt.y - anchorPt.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4) return;

  const midX = (anchorPt.x + wheelPt.x) * 0.5;
  const midY = (anchorPt.y + wheelPt.y) * 0.5;
  const nx = -dy / dist;
  const ny = dx / dist;
  const bend = Math.min(36, Math.max(12, dist * 0.18));
  const elbowX = midX + nx * bend;
  const elbowY = midY + ny * bend;

  ctx.save();
  ctx.strokeStyle = 'rgba(216, 176, 92, 0.55)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(anchorPt.x, anchorPt.y);
  ctx.lineTo(elbowX, elbowY);
  ctx.lineTo(wheelPt.x, wheelPt.y);
  ctx.stroke();

  // Elbow brass hinge pin
  ctx.fillStyle = PALETTE.brass;
  ctx.beginPath();
  ctx.arc(elbowX, elbowY, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Renders locked territories, live planimeter trace polygon preview,
 * anchor nodes, and the rotating Boundary Wheel sprite.
 */
export function renderPlanimeterLayer(ctx, state) {
  const { metrics, nodes, wheel, hud, elapsed } = state;

  ctx.save();

  // 0. Guided Level 1 starter outline & pulsing target beacon
  if (state.isGuided && hud.guidedTarget) {
    const gt = hud.guidedTarget;
    const pulseAlpha = 0.35 + 0.3 * Math.sin(elapsed * 4);
    if (gt.sampleBox) {
      const sb = gt.sampleBox;
      const topLeft = toScreen(metrics, sb.x, sb.y);
      ctx.save();
      ctx.setLineDash([7, 6]);
      ctx.strokeStyle = `rgba(75, 227, 154, ${pulseAlpha})`;
      ctx.lineWidth = 2;
      ctx.strokeRect(
        topLeft.x,
        topLeft.y,
        sb.w * metrics.cellSize,
        sb.h * metrics.cellSize
      );
      ctx.restore();
    }
    const gp = toScreen(metrics, gt.gx, gt.gy);
    ctx.save();
    ctx.strokeStyle = `rgba(255, 212, 102, ${pulseAlpha + 0.25})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(gp.x, gp.y, 22 + Math.sin(elapsed * 5) * 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 1. Completed locked node polygons
  for (const node of nodes) {
    if (!node.completed || !node.enclosedPolygon) continue;
    ctx.beginPath();
    node.enclosedPolygon.forEach((pt, idx) => {
      const sp = toScreen(metrics, pt.gx, pt.gy);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.closePath();
    ctx.fillStyle = 'rgba(75, 227, 154, 0.24)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.emeraldExact;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // 2. Active tracing polygon preview & survey ribbon
  if (wheel.isTracing && wheel.tracePoints.length >= 1) {
    const activeNode = nodes.find((n) => n.id === wheel.activeNodeId);
    const originPt = toScreen(metrics, wheel.tracePoints[0].gx, wheel.tracePoints[0].gy);

    if (wheel.tracePoints.length >= 3) {
      ctx.beginPath();
      wheel.tracePoints.forEach((pt, idx) => {
        const sp = toScreen(metrics, pt.gx, pt.gy);
        if (idx === 0) ctx.moveTo(sp.x, sp.y);
        else ctx.lineTo(sp.x, sp.y);
      });
      ctx.lineTo(wheel.px, wheel.py);
      ctx.closePath();

      if (hud.exactMatch) {
        ctx.fillStyle = 'rgba(75, 227, 154, 0.26)';
      } else if (hud.currentArea > hud.targetArea) {
        ctx.fillStyle = 'rgba(255, 93, 108, 0.22)';
      } else {
        ctx.fillStyle = 'rgba(255, 212, 102, 0.16)';
      }
      ctx.fill();

      // Ghost closing line back to anchor node
      ctx.save();
      ctx.setLineDash([6, 5]);
      ctx.strokeStyle = hud.exactMatch ? PALETTE.emeraldExact : 'rgba(255, 212, 102, 0.55)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(wheel.px, wheel.py);
      ctx.lineTo(originPt.x, originPt.y);
      ctx.stroke();
      ctx.restore();
    }

    // Solid traced ribbon path
    ctx.beginPath();
    wheel.tracePoints.forEach((pt, idx) => {
      const sp = toScreen(metrics, pt.gx, pt.gy);
      if (idx === 0) ctx.moveTo(sp.x, sp.y);
      else ctx.lineTo(sp.x, sp.y);
    });
    ctx.lineTo(wheel.px, wheel.py);
    ctx.strokeStyle = hud.exactMatch ? PALETTE.emeraldExact : PALETTE.goldGlow;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();

    // Corner trace pins
    ctx.fillStyle = PALETTE.goldGlow;
    for (const pt of wheel.tracePoints) {
      const sp = toScreen(metrics, pt.gx, pt.gy);
      ctx.beginPath();
      ctx.arc(sp.x, sp.y, 4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mechanical planimeter arm from anchor node to wheel
    if (activeNode) {
      drawPlanimeterArm(ctx, originPt, { x: wheel.px, y: wheel.py });
    }
  }

  // 3. Planimeter Anchor Nodes
  for (const node of nodes) {
    const sp = toScreen(metrics, node.gx, node.gy);
    const isActive = wheel.isTracing && wheel.activeNodeId === node.id;
    const pulse = 1 + 0.14 * Math.sin(elapsed * 4.5);

    // Outer calibration ring
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 16 * (isActive ? pulse : 1), 0, Math.PI * 2);
    if (node.completed) {
      ctx.fillStyle = 'rgba(75, 227, 154, 0.25)';
      ctx.strokeStyle = PALETTE.emeraldExact;
    } else if (node.requireBeam && !node.beamAligned) {
      ctx.fillStyle = 'rgba(255, 184, 77, 0.14)';
      ctx.strokeStyle = PALETTE.warnAmber;
    } else {
      ctx.fillStyle = 'rgba(126, 249, 255, 0.18)';
      ctx.strokeStyle = node.color;
    }
    ctx.lineWidth = isActive ? 3 : 2;
    ctx.fill();
    ctx.stroke();

    // Brass hub
    ctx.fillStyle = node.completed ? PALETTE.emeraldExact : PALETTE.brass;
    ctx.beginPath();
    ctx.arc(sp.x, sp.y, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#10221c';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Target area badge pill
    const badgeText = node.completed
      ? `${node.label} ✓ ${node.enclosedArea}`
      : node.requireBeam && !node.beamAligned
      ? `${node.label}: ${node.targetArea} (Beam)`
      : `${node.label}: ${node.targetArea}`;
    ctx.font = 'bold 11px "Segoe UI", sans-serif';
    const textW = ctx.measureText(badgeText).width + 12;
    const bx = sp.x - textW / 2;
    const by = sp.y - 34;

    ctx.fillStyle = 'rgba(11, 24, 20, 0.9)';
    ctx.strokeStyle = node.completed
      ? PALETTE.emeraldExact
      : node.requireBeam && !node.beamAligned
      ? PALETTE.warnAmber
      : node.color;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bx, by, textW, 18, 5);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = PALETTE.textPrimary;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(badgeText, sp.x, by + 9.5);
  }

  // 4. Boundary Wheel Sprite
  ctx.save();
  ctx.translate(wheel.px, wheel.py);

  // Invulnerability blink / shield ring
  if (wheel.invulnTimer > 0) {
    ctx.strokeStyle =
      Math.floor(elapsed * 16) % 2 === 0 ? 'rgba(255, 93, 108, 0.85)' : 'rgba(255, 255, 255, 0.5)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, wheel.radius + 6, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Drop shadow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
  ctx.beginPath();
  ctx.arc(2, 3, wheel.radius, 0, Math.PI * 2);
  ctx.fill();

  // Rotating wheel body
  ctx.rotate(wheel.spinAngle);
  ctx.fillStyle = wheel.hitFlash > 0 ? PALETTE.dangerRed : '#223b33';
  ctx.strokeStyle = wheel.hitFlash > 0 ? '#ffd0d5' : PALETTE.brass;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.arc(0, 0, wheel.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Planimeter wheel spokes
  ctx.strokeStyle = PALETTE.goldGlow;
  ctx.lineWidth = 1.8;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 4;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * -wheel.radius * 0.78, Math.sin(a) * -wheel.radius * 0.78);
    ctx.lineTo(Math.cos(a) * wheel.radius * 0.78, Math.sin(a) * wheel.radius * 0.78);
    ctx.stroke();
  }

  // Center axle cap
  ctx.fillStyle = hud.exactMatch ? PALETTE.emeraldExact : PALETTE.brass;
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  ctx.restore();
}
