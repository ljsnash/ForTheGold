// All distances are measured against screen pixels, so the attraction range
// feels the same at every zoom level. Inputs and outputs stay in SVG units.
export function computeSmartAlignment(box, targets, proposed, zoom = 1, options = {}) {
  const delta = { ...proposed }, guides = [];
  if (!box || options.enabled === false) return { delta, guides };
  const scale = Math.max(.01, zoom), tolerance = (options.tolerance ?? 6) / scale;
  const moved = { ...box, x: box.x + proposed.x, y: box.y + proposed.y };
  const contains = b => b.width > moved.width && b.height > moved.height &&
    moved.x >= b.x - tolerance && moved.y >= b.y - tolerance &&
    moved.x + moved.width <= b.x + b.width + tolerance && moved.y + moved.height <= b.y + b.height + tolerance;
  const anchors = (b, axis) => {
    const start = b[axis], size = b[axis === 'x' ? 'width' : 'height'];
    return [{ kind: 'start', value: start }, { kind: 'center', value: start + size / 2 }, { kind: 'end', value: start + size }];
  };
  for (const axis of ['x', 'y']) {
    if (options[axis] === false) continue;
    const candidates = [];
    for (const target of targets) {
      if (!target.bounds || target.hidden) continue;
      const b = target.bounds, inside = target.rectangle && contains(b);
      for (const sourceAnchor of anchors(moved, axis)) for (const targetAnchor of anchors(b, axis)) {
        // A tiny circle near a room's center must align its center, not its edge.
        if ((sourceAnchor.kind === 'center') !== (targetAnchor.kind === 'center')) continue;
        const correction = targetAnchor.value - sourceAnchor.value;
        if (Math.abs(correction) > tolerance + 1e-9) continue;
        candidates.push({
          axis, value: targetAnchor.value, correction, targetId: target.id, targetBounds: b,
          kind: sourceAnchor.kind === 'center' ? 'center' : 'edge',
          container: !!inside && sourceAnchor.kind === 'center',
          area: b.width * b.height,
          proximity: Math.hypot(b.x + b.width / 2 - moved.x - moved.width / 2, b.y + b.height / 2 - moved.y - moved.height / 2)
        });
      }
    }
    candidates.sort((a, b) => Number(b.container) - Number(a.container) ||
      (a.container && b.container ? a.area - b.area : 0) ||
      Math.abs(a.correction) - Math.abs(b.correction) ||
      Number(b.kind === 'center') - Number(a.kind === 'center') ||
      a.proximity - b.proximity);
    if (candidates.length) {
      const best = candidates[0];
      delta[axis] += best.correction;
      guides.push(best);
    }
  }
  const final = { ...box, x: box.x + delta.x, y: box.y + delta.y };
  for (const guide of guides) {
    const other = guide.axis === 'x' ? 'y' : 'x', dimension = other === 'x' ? 'width' : 'height';
    guide.from = Math.min(final[other], guide.targetBounds[other]) - 12 / scale;
    guide.to = Math.max(final[other] + final[dimension], guide.targetBounds[other] + guide.targetBounds[dimension]) + 12 / scale;
  }
  return { delta, guides };
}
