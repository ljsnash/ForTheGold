import { repairLegacyFill, pathsBounds, rectangle } from './geometry.js';

// Fill belongs to a shape's area, even when the user selected one of its edges.
// Stroke edits can still operate on an extracted piece in the editor.
export function appearanceTargets(items, selectedIds, pieces, property) {
  const ids = new Set(selectedIds);
  if (property === 'fill') for (const piece of pieces) ids.add(piece.itemId);
  return items.filter(item => ids.has(item.id) && !item.locked && item.type !== 'raw');
}

export function applyItemAppearance(item, property, value) {
  if (property === 'fill') repairLegacyFill(item);
  item.style[property] = value;
  // The inspector exposes overall opacity. Explicitly choosing a paint should
  // also reveal paint imported with a separate zero fill/stroke opacity.
  if (property === 'fill' && value !== 'none') item.style.fillOpacity = 1;
  if (property === 'stroke' && value !== 'none') item.style.strokeOpacity = 1;
}

export function hasFillArea(item) {
  if (item.type === 'text') return true;
  if (item.type !== 'path') return false;
  return (item.fillPaths || item.paths).some(path => {
    const points = [path.start, ...path.segments.flatMap(s => s.kind === 'C' ? [s.c1, s.c2, s.p1] : [s.p1])];
    const start = points[0], other = points.find(p => Math.hypot(p.x - start.x, p.y - start.y) > 1e-7);
    if (!other) return false;
    const dx = other.x - start.x, dy = other.y - start.y, length = Math.hypot(dx, dy);
    return points.some(p => Math.abs(dx * (p.y - start.y) - dy * (p.x - start.x)) > 1e-7 * length);
  });
}

// A selection can enclose a rectangle even when every source subpath is just
// a line. Treat its nonzero selection bounds as an explicitly fillable region,
// rather than requiring each selected object to have its own SVG fill area.
export function selectionFillPlan(items, selectedIds, pieces = []) {
  const targets = appearanceTargets(items, selectedIds, pieces, 'fill');
  if (!targets.length) return { mode: 'default', targets, bounds: null };
  if (targets.some(hasFillArea)) return { mode: 'shape', targets, bounds: null };
  const bounds = pieces.length
    ? pathsBounds(pieces.map(p => ({ segments: [p.s] })))
    : pathsBounds(targets.flatMap(item => [...(item.fillPaths || []), ...item.paths]));
  const area = bounds && bounds.width > 1e-7 && bounds.height > 1e-7;
  return { mode: area ? 'rectangle' : 'line', targets, bounds };
}

export function createSelectionFill(plan, value, id) {
  if (plan.mode !== 'rectangle') throw new Error('Selection does not enclose a rectangle');
  const b = plan.bounds;
  return {
    id, type: 'path', name: '矩形填充', hidden: false, locked: false,
    paths: rectangle(b.x, b.y, b.width, b.height),
    style: { ...plan.targets[0].style, stroke: 'none', fill: value, fillOpacity: 1 }
  };
}

export function insertSelectionFill(items, plan, value, id) {
  const region = createSelectionFill(plan, value, id);
  const targetIds = new Set(plan.targets.map(item => item.id));
  const insertAt = items.findIndex(item => targetIds.has(item.id));
  if (insertAt < 0) throw new Error('Selected boundary is no longer in the document');
  items.splice(insertAt, 0, region);
  return region;
}
