import { TILE_TYPE } from './constants.js';

/**
 * Signed area via Green's theorem / Shoelace formula.
 * Positive/negative sign indicates CW vs CCW winding on screen coordinates.
 */
export function computeSignedArea(points) {
  if (!points || points.length < 3) return 0;

  const isClosed =
    points[0].gx === points[points.length - 1].gx &&
    points[0].gy === points[points.length - 1].gy;
  const len = isClosed ? points.length - 1 : points.length;
  if (len < 3) return 0;

  let sum = 0;
  for (let i = 0; i < len; i++) {
    const a = points[i];
    const b = points[(i + 1) % len];
    sum += a.gx * b.gy - b.gx * a.gy;
  }
  return sum * 0.5;
}

/**
 * Computes exact enclosed territory area in square grid units.
 */
export function computeShoelaceArea(points) {
  return Math.abs(computeSignedArea(points));
}

/**
 * Checks whether two grid vertices are separated by a single orthogonal unit step.
 */
export function isOrthogonalStep(a, b) {
  const dx = Math.abs(a.gx - b.gx);
  const dy = Math.abs(a.gy - b.gy);
  return dx + dy === 1;
}

/**
 * Checks whether a polygon vertex list closes back on its origin without
 * interior self-intersections.
 */
export function isValidSimpleClosedLoop(points) {
  if (!points || points.length < 5) return false; // Min 4 edges + closing vertex
  const first = points[0];
  const last = points[points.length - 1];
  if (first.gx !== last.gx || first.gy !== last.gy) return false;

  const seen = new Set();
  for (let i = 0; i < points.length - 1; i++) {
    const key = `${points[i].gx},${points[i].gy}`;
    if (seen.has(key)) return false;
    seen.add(key);
  }
  return computeShoelaceArea(points) > 0;
}

/**
 * Checks whether a grid vertex (gx, gy) lies inside bounds and is not
 * completely surrounded by solid ridge obstacles.
 */
export function isVertexWalkable(grid, gx, gy) {
  if (gx < 0 || gy < 0 || gx > grid.cols || gy > grid.rows) return false;

  const adjacentOffsets = [
    [-1, -1],
    [0, -1],
    [-1, 0],
    [0, 0],
  ];

  for (const [ox, oy] of adjacentOffsets) {
    const cx = gx + ox;
    const cy = gy + oy;
    if (cx >= 0 && cy >= 0 && cx < grid.cols && cy < grid.rows) {
      if (grid.tiles[cy][cx] !== TILE_TYPE.RIDGE) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Checks whether stepping along a grid edge from (ax, ay) to (bx, by)
 * does not slice between two impassable ridge tiles.
 */
export function isEdgeWalkable(grid, ax, ay, bx, by) {
  if (!isVertexWalkable(grid, bx, by)) return false;
  if (Math.abs(ax - bx) + Math.abs(ay - by) !== 1) return false;

  if (ax === bx) {
    // Vertical edge at column boundary ax, between min(ay, by)
    const cy = Math.min(ay, by);
    const leftBlocked = ax - 1 < 0 || grid.tiles[cy]?.[ax - 1] === TILE_TYPE.RIDGE;
    const rightBlocked = ax >= grid.cols || grid.tiles[cy]?.[ax] === TILE_TYPE.RIDGE;
    return !(leftBlocked && rightBlocked);
  }

  // Horizontal edge at row boundary ay, between min(ax, bx)
  const cx = Math.min(ax, bx);
  const topBlocked = ay - 1 < 0 || grid.tiles[ay - 1]?.[cx] === TILE_TYPE.RIDGE;
  const bottomBlocked = ay >= grid.rows || grid.tiles[ay]?.[cx] === TILE_TYPE.RIDGE;
  return !(topBlocked && bottomBlocked);
}

/**
 * Ray-casting point-in-polygon check using cell center coordinates.
 */
export function isPointInPolygon(px, py, polygon) {
  if (!polygon || polygon.length < 3) return false;
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i].gx;
    const yi = polygon[i].gy;
    const xj = polygon[j].gx;
    const yj = polygon[j].gy;

    const intersect =
      yi > py !== yj > py &&
      px < ((xj - xi) * (py - yi)) / (yj - yi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

/**
 * Returns grid cell coordinates enclosed by a polygon.
 */
export function getEnclosedCells(polygon, cols, rows) {
  const cells = [];
  for (let cy = 0; cy < rows; cy++) {
    for (let cx = 0; cx < cols; cx++) {
      if (isPointInPolygon(cx + 0.5, cy + 0.5, polygon)) {
        cells.push({ cx, cy });
      }
    }
  }
  return cells;
}

/**
 * Updates live HUD area readout from the current wheel trace.
 */
export function updateLiveAreaHud(state) {
  const { wheel, nodes, hud } = state;
  const activeNode = nodes.find((n) => n.id === wheel.activeNodeId) || nodes.find((n) => !n.completed) || nodes[0];

  if (!wheel.isTracing || wheel.tracePoints.length < 3) {
    hud.currentArea = 0;
    hud.targetArea = activeNode ? activeNode.targetArea : 0;
    hud.exactMatch = false;
    return;
  }

  const area = computeShoelaceArea(wheel.tracePoints);
  hud.currentArea = area;
  hud.targetArea = activeNode ? activeNode.targetArea : 0;
  hud.exactMatch = activeNode ? area === activeNode.targetArea : false;
}

/**
 * Starts or cancels tracing at the player's current grid vertex if standing on an uncompleted node.
 */
export function armTraceAtNode(state, node) {
  state.wheel.isTracing = true;
  state.wheel.activeNodeId = node.id;
  state.wheel.tracePoints = [{ gx: node.gx, gy: node.gy }];
  state.hud.statusBanner = `Tracing ${node.label}: Enclose exactly ${node.targetArea} sq units and return to ${node.label}.`;
  updateLiveAreaHud(state);
}

/**
 * Cancels the active trace without damaging the wheel.
 */
export function cancelActiveTrace(state, reason = 'Trace cleared.') {
  state.wheel.isTracing = false;
  state.wheel.activeNodeId = null;
  state.wheel.tracePoints = [];
  state.hud.statusBanner = reason;
  updateLiveAreaHud(state);
}

/**
 * Attempts to step the boundary wheel one orthogonal vertex and evaluate
 * planimeter trace state (start, backtrack, extend, or close loop).
 */
export function stepBoundaryWheel(state, dx, dy) {
  const { wheel, grid, nodes } = state;
  const nextGx = wheel.gx + dx;
  const nextGy = wheel.gy + dy;

  if (!isEdgeWalkable(grid, wheel.gx, wheel.gy, nextGx, nextGy)) {
    return { moved: false, event: 'blocked' };
  }

  // If standing on an uncompleted node and not yet tracing, auto-arm trace before stepping out
  if (!wheel.isTracing) {
    const startNode = nodes.find((n) => !n.completed && n.gx === wheel.gx && n.gy === wheel.gy);
    if (startNode) {
      armTraceAtNode(state, startNode);
    }
  }

  wheel.gx = nextGx;
  wheel.gy = nextGy;
  wheel.spinAngle += (dx + dy) * (Math.PI / 2);

  // If newly arrived onto an uncompleted node while idle, arm trace
  if (!wheel.isTracing) {
    const arrivedNode = nodes.find((n) => !n.completed && n.gx === nextGx && n.gy === nextGy);
    if (arrivedNode) {
      armTraceAtNode(state, arrivedNode);
      return { moved: true, event: 'armed', node: arrivedNode };
    }
    updateLiveAreaHud(state);
    return { moved: true, event: 'moved' };
  }

  const trace = wheel.tracePoints;

  // Backtrack 1 vertex if stepping back onto the previous point
  if (trace.length >= 2) {
    const prev = trace[trace.length - 2];
    if (prev.gx === nextGx && prev.gy === nextGy) {
      trace.pop();
      updateLiveAreaHud(state);
      return { moved: true, event: 'backtrack' };
    }
  }

  const origin = trace[0];

  // Closing the loop back on the active node
  if (nextGx === origin.gx && nextGy === origin.gy && trace.length >= 4) {
    const closedLoop = [...trace, { gx: nextGx, gy: nextGy }];
    const enclosedArea = computeShoelaceArea(closedLoop);
    const activeNode = nodes.find((n) => n.id === wheel.activeNodeId);

    if (!activeNode) {
      cancelActiveTrace(state);
      return { moved: true, event: 'moved' };
    }

    if (enclosedArea !== activeNode.targetArea) {
      state.hud.statusBanner = `${activeNode.label}: Enclosed ${enclosedArea} sq units, need exactly ${activeNode.targetArea}!`;
      wheel.tracePoints = [{ gx: activeNode.gx, gy: activeNode.gy }];
      updateLiveAreaHud(state);
      return { moved: true, event: 'area_mismatch', enclosedArea, targetArea: activeNode.targetArea };
    }

    if (activeNode.requireBeam && !activeNode.beamAligned) {
      state.hud.statusBanner = `${activeNode.label}: Area ${enclosedArea} exact, but 45° mirror beam must reach ${activeNode.label}!`;
      wheel.tracePoints = [{ gx: activeNode.gx, gy: activeNode.gy }];
      updateLiveAreaHud(state);
      return { moved: true, event: 'beam_unaligned', node: activeNode };
    }

    // Exact area & calibration verified -> lock territory!
    activeNode.completed = true;
    activeNode.enclosedArea = enclosedArea;
    activeNode.enclosedPolygon = closedLoop;
    state.stats.nodesLocked += 1;
    state.score += 250 + enclosedArea * 25;
    wheel.isTracing = false;
    wheel.activeNodeId = null;
    wheel.tracePoints = [];
    updateLiveAreaHud(state);

    const remaining = nodes.filter((n) => !n.completed).length;
    state.hud.statusBanner =
      remaining > 0
        ? `${activeNode.label} locked (${enclosedArea} sq)! ${remaining} node(s) remaining.`
        : `All terrace planimeter nodes locked!`;

    return { moved: true, event: 'node_locked', node: activeNode, enclosedArea, remaining };
  }

  // Prevent crossing own active trace ribbon
  const hitsOwnBody = trace.some((pt) => pt.gx === nextGx && pt.gy === nextGy);
  if (hitsOwnBody) {
    state.hud.statusBanner = 'Avoid crossing your own trace ribbon — backtrack or return to node.';
    // Undo coordinate move so wheel stays at valid tail
    wheel.gx -= dx;
    wheel.gy -= dy;
    return { moved: false, event: 'self_intersection' };
  }

  trace.push({ gx: nextGx, gy: nextGy });
  updateLiveAreaHud(state);
  return { moved: true, event: 'trace_step', area: state.hud.currentArea };
}
