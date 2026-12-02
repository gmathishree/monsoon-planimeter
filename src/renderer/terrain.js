import { PALETTE, TILE_TYPE } from '../constants.js';

function getPaddyColor(elevation) {
  if (elevation >= 4) return PALETTE.paddyLight;
  if (elevation === 3) return '#245441';
  if (elevation === 2) return PALETTE.paddyMid;
  return PALETTE.paddyDark;
}

/**
 * Renders the hillside paddy terrace grid, elevation contours, sluice channels,
 * valley drains, flooded cell overlays, and ambient monsoon rain streaks.
 */
export function renderTerrain(ctx, state) {
  const { metrics, grid, elapsed, hud } = state;
  const { originX, originY, cellSize, boardW, boardH, cols, rows } = metrics;

  // Outer terrace stone plinth
  ctx.save();
  ctx.fillStyle = '#0c1c18';
  ctx.strokeStyle = 'rgba(201, 164, 92, 0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(originX - 8, originY - 8, boardW + 16, boardH + 16, 10);
  ctx.fill();
  ctx.stroke();

  // Render individual terrace cells
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = originX + c * cellSize;
      const y = originY + r * cellSize;
      const tile = grid.tiles[r][c];
      const elev = grid.elevations[r][c];

      if (tile === TILE_TYPE.PADDY) {
        ctx.fillStyle = getPaddyColor(elev);
        ctx.fillRect(x, y, cellSize, cellSize);

        // Top terrace contour lip
        ctx.fillStyle = 'rgba(255, 255, 255, 0.05)';
        ctx.fillRect(x, y, cellSize, 3);

        // Subtle rice-shoot texture lines
        ctx.strokeStyle = 'rgba(134, 219, 169, 0.16)';
        ctx.lineWidth = 1;
        const sway = Math.sin(elapsed * 2.1 + c * 0.7 + r * 0.5) * 2;
        ctx.beginPath();
        ctx.moveTo(x + cellSize * 0.25, y + cellSize * 0.65);
        ctx.lineTo(x + cellSize * 0.28 + sway, y + cellSize * 0.35);
        ctx.moveTo(x + cellSize * 0.65, y + cellSize * 0.72);
        ctx.lineTo(x + cellSize * 0.68 + sway, y + cellSize * 0.42);
        ctx.stroke();
      } else if (tile === TILE_TYPE.SLUICE) {
        ctx.fillStyle = PALETTE.sluiceChannel;
        ctx.fillRect(x, y, cellSize, cellSize);

        // Animated water channel shimmer
        ctx.strokeStyle = 'rgba(126, 249, 255, 0.22)';
        ctx.lineWidth = 1.5;
        const offset = ((elapsed * 26) % cellSize);
        ctx.beginPath();
        ctx.moveTo(x + 6, y + ((offset + 8) % cellSize));
        ctx.lineTo(x + cellSize - 6, y + ((offset + 8) % cellSize));
        ctx.stroke();
      } else if (tile === TILE_TYPE.BUND) {
        ctx.fillStyle = PALETTE.paddyMid;
        ctx.fillRect(x, y, cellSize, cellSize);
        ctx.fillStyle = PALETTE.bundStone;
        ctx.beginPath();
        ctx.roundRect(x + 6, y + cellSize * 0.32, cellSize - 12, cellSize * 0.36, 5);
        ctx.fill();
      } else if (tile === TILE_TYPE.RIDGE) {
        ctx.fillStyle = PALETTE.ridgeEarth;
        ctx.fillRect(x, y, cellSize, cellSize);
        ctx.fillStyle = '#4e4234';
        ctx.beginPath();
        ctx.roundRect(x + 4, y + 4, cellSize - 8, cellSize - 10, 6);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.45)';
        ctx.lineWidth = 1.5;
        ctx.strokeRect(x + 4, y + 4, cellSize - 8, cellSize - 10);
      } else if (tile === TILE_TYPE.DRAIN) {
        ctx.fillStyle = PALETTE.drainTeal;
        ctx.fillRect(x, y, cellSize, cellSize);

        const cx = x + cellSize / 2;
        const cy = y + cellSize / 2;
        const pulse = 0.65 + 0.35 * Math.sin(elapsed * 4 + c);
        const rippleFrac = (elapsed * 0.9 + c * 0.23) % 1;
        ctx.strokeStyle = `rgba(126, 249, 255, ${(1 - rippleFrac) * 0.45})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * (0.16 + 0.24 * rippleFrac), 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(75, 227, 154, ${0.45 + 0.35 * pulse})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.28, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = '#092328';
        ctx.beginPath();
        ctx.arc(cx, cy, cellSize * 0.14, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = 'rgba(217, 248, 255, 0.75)';
        ctx.font = 'bold 9px "Segoe UI", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('DRAIN', cx, y + cellSize - 5);
      }

      // Waterlogged / flooded paddy overlay
      const flood = grid.floodedCells[r][c];
      if (flood > 0.02) {
        ctx.fillStyle = `rgba(56, 189, 232, ${Math.min(0.62, flood * 0.58)})`;
        ctx.fillRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
        if (flood > 0.5) {
          ctx.strokeStyle = 'rgba(217, 248, 255, 0.45)';
          ctx.lineWidth = 1.2;
          const waveY = y + cellSize * 0.5 + Math.sin(elapsed * 6 + c) * 3;
          ctx.beginPath();
          ctx.moveTo(x + 6, waveY);
          ctx.lineTo(x + cellSize - 6, waveY);
          ctx.stroke();
        }
      }
    }
  }

  // Crisp grid boundary rails (paths where the Boundary Wheel traces)
  ctx.strokeStyle = 'rgba(220, 240, 228, 0.17)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let c = 0; c <= cols; c++) {
    const x = originX + c * cellSize;
    ctx.moveTo(x, originY);
    ctx.lineTo(x, originY + boardH);
  }
  for (let r = 0; r <= rows; r++) {
    const y = originY + r * cellSize;
    ctx.moveTo(originX, y);
    ctx.lineTo(originX + boardW, y);
  }
  ctx.stroke();

  // Subtle vertex rivets at grid intersections
  ctx.fillStyle = 'rgba(216, 176, 92, 0.24)';
  for (let r = 0; r <= rows; r++) {
    for (let c = 0; c <= cols; c++) {
      const vx = originX + c * cellSize;
      const vy = originY + r * cellSize;
      ctx.fillRect(vx - 1.5, vy - 1.5, 3, 3);
    }
  }

  // Mouse hover vertex highlight
  if (hud.hoverVertex) {
    const hx = originX + hud.hoverVertex.gx * cellSize;
    const hy = originY + hud.hoverVertex.gy * cellSize;
    ctx.strokeStyle = 'rgba(255, 212, 102, 0.75)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(hx, hy, 8, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Ambient monsoon rain streaks across playfield
  const rainCount = state.levelId >= 2 ? 26 : 10;
  ctx.strokeStyle = state.levelId >= 2 ? 'rgba(180, 232, 255, 0.16)' : 'rgba(180, 232, 255, 0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < rainCount; i++) {
    const rx = originX + (((i * 97 + elapsed * 140) % boardW));
    const ry = originY + (((i * 61 + elapsed * 260) % boardH));
    ctx.moveTo(rx, ry);
    ctx.lineTo(rx - 5, ry + 12);
  }
  ctx.stroke();

  ctx.restore();
}
