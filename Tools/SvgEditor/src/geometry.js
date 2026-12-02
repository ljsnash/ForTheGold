// Geometry is independent of the DOM so trimming can be tested without a browser.
export const EPS = 1e-7;
export const clone = value => structuredClone(value);
export const point = (x, y) => ({ x, y });
export const add = (a, b) => point(a.x + b.x, a.y + b.y);
export const sub = (a, b) => point(a.x - b.x, a.y - b.y);
export const mul = (a, n) => point(a.x * n, a.y * n);
export const lerp = (a, b, t) => add(mul(a, 1 - t), mul(b, t));
export const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const dot = (a, b) => a.x * b.x + a.y * b.y;
const cross = (a, b) => a.x * b.y - a.y * b.x;
const clamp = t => Math.max(0, Math.min(1, t));
export const line = (p0, p1) => ({ kind: 'L', p0: { ...p0 }, p1: { ...p1 } });
export const cubic = (p0, c1, c2, p1) => ({ kind: 'C', p0: { ...p0 }, c1: { ...c1 }, c2: { ...c2 }, p1: { ...p1 } });
export const at = (s, t) => s.kind === 'L' ? lerp(s.p0, s.p1, t) :
  add(add(mul(s.p0, (1 - t) ** 3), mul(s.c1, 3 * (1 - t) ** 2 * t)),
    add(mul(s.c2, 3 * (1 - t) * t * t), mul(s.p1, t ** 3)));
export const derivative = (s, t) => s.kind === 'L' ? sub(s.p1, s.p0) :
  add(add(mul(sub(s.c1, s.p0), 3 * (1 - t) ** 2), mul(sub(s.c2, s.c1), 6 * t * (1 - t))), mul(sub(s.p1, s.c2), 3 * t * t));

export function split(s, t) {
  if (s.kind === 'L') {
    const p = at(s, t);
    return [line(s.p0, p), line(p, s.p1)];
  }
  const a = lerp(s.p0, s.c1, t), b = lerp(s.c1, s.c2, t), c = lerp(s.c2, s.p1, t);
  const d = lerp(a, b, t), e = lerp(b, c, t), f = lerp(d, e, t);
  return [cubic(s.p0, a, d, f), cubic(f, e, c, s.p1)];
}

export function slice(s, t0, t1) {
  if (t0 < EPS && t1 > 1 - EPS) return clone(s);
  const left = t1 >= 1 ? clone(s) : split(s, t1)[0];
  return t0 <= EPS ? left : split(left, t0 / t1)[1];
}

export function transformPaths(paths, matrix) {
  const f = p => point(matrix.a * p.x + matrix.c * p.y + matrix.e, matrix.b * p.x + matrix.d * p.y + matrix.f);
  return paths.map(p => ({ ...p, start: f(p.start), segments: p.segments.map(s => s.kind === 'C' ? cubic(f(s.p0), f(s.c1), f(s.c2), f(s.p1)) : line(f(s.p0), f(s.p1))) }));
}
export const translatePaths = (paths, dx, dy) => transformPaths(paths, { a: 1, b: 0, c: 0, d: 1, e: dx, f: dy });
const fmt = n => String(+n.toFixed(5));
const xy = p => fmt(p.x) + ' ' + fmt(p.y);
export function pathD(paths) {
  return paths.map(p => 'M ' + xy(p.start) + ' ' + p.segments.map(s =>
    s.kind === 'L' ? 'L ' + xy(s.p1) : 'C ' + xy(s.c1) + ' ' + xy(s.c2) + ' ' + xy(s.p1)).join(' ') + (p.closed ? ' Z' : '')).join(' ');
}
export const segmentD = s => pathD([{ start: s.p0, segments: [s], closed: false }]);

function arcSegments(p0, rx, ry, degrees, large, sweep, end) {
  rx = Math.abs(rx); ry = Math.abs(ry);
  if (!rx || !ry) return [line(p0, end)];
  if (distance(p0, end) < EPS) return [];
  const phi = degrees * Math.PI / 180, cos = Math.cos(phi), sin = Math.sin(phi);
  const half = mul(sub(p0, end), 0.5);
  const x = cos * half.x + sin * half.y, y = -sin * half.x + cos * half.y;
  const scale = x * x / (rx * rx) + y * y / (ry * ry);
  if (scale > 1) { rx *= Math.sqrt(scale); ry *= Math.sqrt(scale); }
  const r2 = rx * rx * ry * ry;
  const factor = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (r2 - rx * rx * y * y - ry * ry * x * x) / (rx * rx * y * y + ry * ry * x * x)));
  const cx = factor * rx * y / ry, cy = -factor * ry * x / rx;
  const center = point(cos * cx - sin * cy + (p0.x + end.x) / 2, sin * cx + cos * cy + (p0.y + end.y) / 2);
  const u = point((x - cx) / rx, (y - cy) / ry), v = point((-x - cx) / rx, (-y - cy) / ry);
  let theta = Math.atan2(u.y, u.x), delta = Math.atan2(cross(u, v), dot(u, v));
  if (!sweep && delta > 0) delta -= Math.PI * 2;
  if (sweep && delta < 0) delta += Math.PI * 2;
  // At most 45 degrees per cubic gives a small, documented arc approximation.
  const count = Math.ceil(Math.abs(delta) / (Math.PI / 4)), step = delta / count;
  const map = p => point(center.x + cos * rx * p.x - sin * ry * p.y, center.y + sin * rx * p.x + cos * ry * p.y);
  const result = [];
  let previous = p0;
  for (let i = 0; i < count; i++) {
    const a = theta + i * step, b = a + step, k = 4 / 3 * Math.tan(step / 4);
    const next = i === count - 1 ? end : map(point(Math.cos(b), Math.sin(b)));
    result.push(cubic(previous, map(point(Math.cos(a) - k * Math.sin(a), Math.sin(a) + k * Math.cos(a))),
      map(point(Math.cos(b) + k * Math.sin(b), Math.sin(b) - k * Math.cos(b))), next));
    previous = next;
  }
  return result;
}

export function parsePath(d) {
  const tokens = String(d).match(/[a-zA-Z]|[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g) || [];
  if (String(d).replace(/[a-zA-Z]|[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?|[\s,]/g, '')) throw new Error('Invalid path syntax');
  const paths = [];
  let i = 0, command = '', current = point(0, 0), active, prev = '', control;
  const number = () => {
    if (i >= tokens.length || /^[a-zA-Z]$/.test(tokens[i])) throw new Error('Incomplete SVG path');
    const n = Number(tokens[i++]);
    if (!Number.isFinite(n)) throw new Error('Invalid path number');
    return n;
  };
  while (i < tokens.length) {
    if (/^[a-zA-Z]$/.test(tokens[i])) command = tokens[i++];
    if (!command) throw new Error('SVG path needs a command');
    const cmd = command.toUpperCase(), relative = command !== cmd;
    if (!'MLHVCSQTAZ'.includes(cmd)) throw new Error('Unsupported SVG command ' + command);
    const readPoint = () => {
      const p = point(number(), number());
      return relative ? add(current, p) : p;
    };
    if (cmd === 'M') {
      current = readPoint();
      active = { start: { ...current }, segments: [], closed: false };
      paths.push(active);
      command = relative ? 'l' : 'L';
    } else if (cmd === 'Z') {
      if (!active) throw new Error('Close without a subpath');
      if (distance(current, active.start) > EPS) active.segments.push(line(current, active.start));
      current = { ...active.start }; active.closed = true; command = '';
    } else {
      if (!active) throw new Error('Path must start with M');
      if (active.closed) {
        active = { start: { ...current }, segments: [], closed: false };
        paths.push(active);
      }
      let s;
      if (cmd === 'L') s = line(current, readPoint());
      if (cmd === 'H') { const x = number(); s = line(current, point(relative ? current.x + x : x, current.y)); }
      if (cmd === 'V') { const y = number(); s = line(current, point(current.x, relative ? current.y + y : y)); }
      if (cmd === 'C') {
        const c1 = readPoint(), c2 = readPoint(), p1 = readPoint();
        s = cubic(current, c1, c2, p1); control = c2;
      }
      if (cmd === 'S') {
        const c1 = 'CS'.includes(prev) && control ? sub(mul(current, 2), control) : current;
        const c2 = readPoint(), p1 = readPoint();
        s = cubic(current, c1, c2, p1); control = c2;
      }
      if (cmd === 'Q' || cmd === 'T') {
        const c = cmd === 'Q' ? readPoint() : ('QT'.includes(prev) && control ? sub(mul(current, 2), control) : current);
        const p1 = readPoint();
        s = cubic(current, lerp(current, c, 2 / 3), lerp(p1, c, 2 / 3), p1); control = c;
      }
      if (cmd === 'A') {
        const rx = number(), ry = number(), angle = number(), large = number(), sweep = number(), end = readPoint();
        if (![0, 1].includes(large) || ![0, 1].includes(sweep)) throw new Error('Invalid arc flags');
        active.segments.push(...arcSegments(current, rx, ry, angle, large, sweep, end));
        current = end;
      } else {
        active.segments.push(s); current = { ...s.p1 };
      }
    }
    if (!'CSQT'.includes(cmd)) control = undefined;
    prev = cmd;
  }
  return paths;
}

function pointLineDistance(p, a, b) {
  const ab = sub(b, a), len = dot(ab, ab);
  const t = len < EPS * EPS ? 0 : clamp(dot(sub(p, a), ab) / len);
  return { t, distance: distance(p, lerp(a, b, t)) };
}
export function flatten(s, tolerance = 0.025) {
  if (s.kind === 'L') return [{ p: s.p0, t: 0 }, { p: s.p1, t: 1 }];
  const result = [{ p: s.p0, t: 0 }];
  function recurse(seg, lo, hi, depth) {
    if (depth >= 18 || Math.max(pointLineDistance(seg.c1, seg.p0, seg.p1).distance, pointLineDistance(seg.c2, seg.p0, seg.p1).distance) <= tolerance) {
      result.push({ p: seg.p1, t: hi }); return;
    }
    const [left, right] = split(seg, 0.5), mid = (lo + hi) / 2;
    recurse(left, lo, mid, depth + 1); recurse(right, mid, hi, depth + 1);
  }
  recurse(s, 0, 1, 0);
  return result;
}
export function nearest(s, p) {
  if (s.kind === 'L') return pointLineDistance(p, s.p0, s.p1);
  const samples = flatten(s, 0.1);
  let best = { distance: Infinity, t: 0 }, lo = 0, hi = 1;
  for (let i = 1; i < samples.length; i++) {
    const a = samples[i - 1], b = samples[i], found = pointLineDistance(p, a.p, b.p);
    if (found.distance < best.distance) {
      best = { distance: found.distance, t: a.t + (b.t - a.t) * found.t }; lo = a.t; hi = b.t;
    }
  }
  for (let i = 0; i < 28; i++) {
    const a = lo + (hi - lo) / 3, b = hi - (hi - lo) / 3;
    if (distance(at(s, a), p) < distance(at(s, b), p)) hi = b; else lo = a;
  }
  const t = (lo + hi) / 2;
  const candidates = [0, 1, t].map(t => ({ t, distance: distance(at(s, t), p) }));
  return candidates.sort((a, b) => a.distance - b.distance)[0];
}

export function boundsOfSegments(segments) {
  const points = segments.flatMap(s => s.kind === 'C' ? [s.p0, s.c1, s.c2, s.p1] : [s.p0, s.p1]);
  if (!points.length) return null;
  const xs = points.map(p => p.x), ys = points.map(p => p.y);
  const x = Math.min(...xs), y = Math.min(...ys);
  return { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y };
}
export const pathsBounds = paths => boundsOfSegments(paths.flatMap(p => p.segments));
const overlaps = (a, b, eps = EPS) => a.x <= b.x + b.width + eps && b.x <= a.x + a.width + eps && a.y <= b.y + b.height + eps && b.y <= a.y + a.height + eps;

function lineIntersections(a, b) {
  const r = sub(a.p1, a.p0), s = sub(b.p1, b.p0), q = sub(b.p0, a.p0);
  const rr = dot(r, r), ss = dot(s, s), det = cross(r, s);
  if (rr < EPS * EPS || ss < EPS * EPS) return [];
  if (Math.abs(det) > EPS * Math.sqrt(rr * ss)) {
    const t = cross(q, s) / det, u = cross(q, r) / det;
    return t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS ? [[clamp(t), clamp(u)]] : [];
  }
  if (Math.abs(cross(q, r)) > EPS * Math.sqrt(rr)) return [];
  // Include both overlap ends; cutting just the upper stroke must not leave a duplicate underneath.
  const out = [];
  for (const p of [a.p0, a.p1, b.p0, b.p1]) {
    const t = dot(sub(p, a.p0), r) / rr, u = dot(sub(p, b.p0), s) / ss;
    if (t >= -EPS && t <= 1 + EPS && u >= -EPS && u <= 1 + EPS) out.push([clamp(t), clamp(u)]);
  }
  return out;
}
function polynomialRoots(coefficients) {
  const coeffs = [...coefficients];
  const magnitude = Math.max(...coeffs.map(Math.abs), 1);
  while (coeffs.length > 1 && Math.abs(coeffs[0]) < magnitude * 1e-12) coeffs.shift();
  if (coeffs.length < 2) return [];
  if (coeffs.length === 2) {
    const t = -coeffs[1] / coeffs[0];
    return t >= -EPS && t <= 1 + EPS ? [clamp(t)] : [];
  }
  const evalAt = t => coeffs.reduce((v, n) => v * t + n, 0);
  const critical = polynomialRoots(coeffs.slice(0, -1).map((n, i) => n * (coeffs.length - i - 1)));
  const limits = [0, ...critical.filter(t => t > EPS && t < 1 - EPS), 1].sort((a, b) => a - b);
  const result = limits.filter(t => Math.abs(evalAt(t)) < magnitude * 1e-10);
  for (let i = 1; i < limits.length; i++) {
    let lo = limits[i - 1], hi = limits[i], flo = evalAt(lo);
    if (flo * evalAt(hi) >= 0) continue;
    for (let j = 0; j < 55; j++) {
      const mid = (lo + hi) / 2, f = evalAt(mid);
      if (flo * f <= 0) hi = mid; else { lo = mid; flo = f; }
    }
    result.push((lo + hi) / 2);
  }
  return result.filter((t, i, all) => all.findIndex(u => Math.abs(t - u) < EPS) === i);
}
function cubicLineIntersections(curve, straight) {
  const r = sub(straight.p1, straight.p0), rr = dot(r, r);
  if (rr < EPS * EPS) return [];
  const signed = [curve.p0, curve.c1, curve.c2, curve.p1].map(p => cross(sub(p, straight.p0), r));
  // A collinear cubic is uncommon but still needs overlap endpoints.
  if (signed.every(v => Math.abs(v) < EPS)) {
    const all = [];
    for (const t of [0, 1]) {
      const u = dot(sub(at(curve, t), straight.p0), r) / rr;
      if (u >= -EPS && u <= 1 + EPS) all.push([t, clamp(u)]);
    }
    for (const u of [0, 1]) {
      const n = nearest(curve, at(straight, u));
      if (n.distance < 1e-4) all.push([n.t, u]);
    }
    return all;
  }
  const [a, b, c, d] = signed;
  return polynomialRoots([-a + 3 * b - 3 * c + d, 3 * a - 6 * b + 3 * c, -3 * a + 3 * b, a]).flatMap(t => {
    const u = dot(sub(at(curve, t), straight.p0), r) / rr;
    return u >= -EPS && u <= 1 + EPS ? [[t, clamp(u)]] : [];
  });
}
export function intersections(a, b) {
  if (!overlaps(boundsOfSegments([a]), boundsOfSegments([b]))) return [];
  if (a.kind === 'L' && b.kind === 'L') return lineIntersections(a, b);
  if (a.kind === 'C' && b.kind === 'L') return cubicLineIntersections(a, b);
  if (a.kind === 'L' && b.kind === 'C') return cubicLineIntersections(b, a).map(([t, u]) => [u, t]);
  const same = [0, 0.25, 0.5, 0.75, 1].every(t => distance(at(a, t), at(b, t)) < EPS);
  const reverse = [0, 0.25, 0.5, 0.75, 1].every(t => distance(at(a, t), at(b, 1 - t)) < EPS);
  if (same || reverse) return [[0, reverse ? 1 : 0], [1, reverse ? 0 : 1]];
  const aa = flatten(a, 0.01), bb = flatten(b, 0.01), out = [];
  for (let i = 1; i < aa.length; i++) for (let j = 1; j < bb.length; j++) {
    for (const [t, u] of lineIntersections(line(aa[i - 1].p, aa[i].p), line(bb[j - 1].p, bb[j].p))) {
      let ta = aa[i - 1].t + (aa[i].t - aa[i - 1].t) * t, tb = bb[j - 1].t + (bb[j].t - bb[j - 1].t) * u;
      for (let k = 0; k < 12; k++) {
        const delta = sub(at(b, tb), at(a, ta)), da = derivative(a, ta), db = derivative(b, tb), det = cross(da, db);
        if (Math.abs(det) < 1e-10) break;
        const dt = cross(delta, db) / det, du = cross(delta, da) / det;
        ta = clamp(ta + dt); tb = clamp(tb + du);
        if (Math.abs(dt) + Math.abs(du) < 1e-10) break;
      }
      if (distance(at(a, ta), at(b, tb)) < 0.03 && !out.some(([x, y]) => Math.abs(x - ta) + Math.abs(y - tb) < 1e-5)) out.push([ta, tb]);
    }
  }
  // Endpoints touching a curve (including tangent joins).
  for (const t of [0, 1]) {
    const n = nearest(b, at(a, t)); if (n.distance < 1e-4) out.push([t, n.t]);
    const m = nearest(a, at(b, t)); if (m.distance < 1e-4) out.push([m.t, t]);
  }
  return out;
}

export function buildNetwork(items) {
  const refs = [];
  for (const item of items) {
    if (item.type !== 'path' || item.hidden || item.locked || item.style.stroke === 'none' || item.style.strokeWidth <= 0 || item.style.opacity === 0 || item.style.strokeOpacity === 0) continue;
    item.paths.forEach((p, pi) => p.segments.forEach((s, si) => {
      if (s.kind === 'L' && distance(s.p0, s.p1) < EPS) return;
      refs.push({ itemId: item.id, pi, si, s, cuts: [0, 1], bounds: boundsOfSegments([s]) });
    }));
  }
  for (let i = 0; i < refs.length; i++) {
    const a = refs[i];
    // A looping cubic can cross itself even when there is only one source segment.
    if (a.s.kind === 'C') {
      const samples = flatten(a.s, 0.02);
      for (let j = 1; j < samples.length; j++) for (let k = j + 2; k < samples.length; k++) {
        for (const [t, u] of lineIntersections(line(samples[j - 1].p, samples[j].p), line(samples[k - 1].p, samples[k].p))) {
          const ta = samples[j - 1].t + (samples[j].t - samples[j - 1].t) * t;
          const tb = samples[k - 1].t + (samples[k].t - samples[k - 1].t) * u;
          if (Math.abs(ta - tb) > 1e-4 && !(ta < EPS && tb > 1 - EPS)) a.cuts.push(ta, tb);
        }
      }
    }
    for (let j = i + 1; j < refs.length; j++) {
      const b = refs[j];
      if (!overlaps(a.bounds, b.bounds)) continue;
      for (const [ta, tb] of intersections(a.s, b.s)) { a.cuts.push(ta); b.cuts.push(tb); }
    }
  }
  const pieces = [];
  for (const ref of refs) {
    const cuts = ref.cuts.sort((a, b) => a - b).filter((t, i, all) => !i || t - all[i - 1] > 1e-6);
    for (let i = 1; i < cuts.length; i++) {
      if (cuts[i] - cuts[i - 1] < 1e-6) continue;
      pieces.push({ key: ref.itemId + ':' + ref.pi + ':' + ref.si + ':' + (i - 1), itemId: ref.itemId, pi: ref.pi, si: ref.si, t0: cuts[i - 1], t1: cuts[i], s: slice(ref.s, cuts[i - 1], cuts[i]) });
    }
  }
  return pieces;
}

export function coincidentPieces(piece, pieces, tolerance = 0.015) {
  return pieces.filter(other => {
    if (other.key === piece.key) return true;
    if (!overlaps(boundsOfSegments([piece.s]), boundsOfSegments([other.s]), tolerance)) return false;
    return [0, 0.25, 0.5, 0.75, 1].every(t => nearest(other.s, at(piece.s, t)).distance < tolerance) &&
      [0, 0.5, 1].every(t => nearest(piece.s, at(other.s, t)).distance < tolerance);
  });
}

// A smooth, uninterrupted stroke remains one selectable run across internal
// Bezier anchors. Corners and actual graph junctions are selection boundaries.
export function connectedRun(piece, pieces) {
  const found = new Map([[piece.key, piece]]), queue = [piece];
  while (queue.length) {
    const current = queue.pop();
    for (const end of [0, 1]) {
      const p = end ? current.s.p1 : current.s.p0;
      const touching = [];
      for (const other of pieces) {
        if (distance(other.s.p0, p) < 1e-4) touching.push({ other, end: 0 });
        if (distance(other.s.p1, p) < 1e-4) touching.push({ other, end: 1 });
      }
      if (touching.length !== 2) continue;
      const next = touching.find(v => v.other.key !== current.key);
      if (!next || found.has(next.other.key) || next.other.itemId !== current.itemId || next.other.pi !== current.pi) continue;
      const incoming = mul(derivative(current.s, end), end ? 1 : -1);
      const outgoing = mul(derivative(next.other.s, next.end), next.end ? -1 : 1);
      const magnitude = Math.hypot(incoming.x, incoming.y) * Math.hypot(outgoing.x, outgoing.y);
      if (magnitude < EPS || Math.abs(cross(incoming, outgoing)) / magnitude > 1e-4 || dot(incoming, outgoing) <= 0) continue;
      found.set(next.other.key, next.other); queue.push(next.other);
    }
  }
  return [...found.values()];
}

// Older documents stored only the open stroke runs left after trimming. SVG
// closes each run separately for filling, which can create diagonal wedges.
// Recover a rectangle only when its surviving strokes prove the four corners
// and at least three sides; never use an arbitrary object's bounding box.
export function recoverRectangleFill(paths) {
  const segments = paths.flatMap(path => path.segments);
  if (segments.length < 3 || segments.some(s => s.kind !== 'L')) return null;
  const first = segments.find(s => distance(s.p0, s.p1) > EPS);
  if (!first) return null;
  const origin = first.p0, length = distance(first.p0, first.p1);
  const u = mul(sub(first.p1, first.p0), 1 / length), v = point(-u.y, u.x);
  const project = p => point(dot(sub(p, origin), u), dot(sub(p, origin), v));
  const local = segments.map(s => ({ a: project(s.p0), b: project(s.p1) }));
  const pts = local.flatMap(s => [s.a, s.b]);
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
  const width = maxX - minX, height = maxY - minY;
  const tolerance = Math.max(1e-6, Math.hypot(width, height) * 1e-7);
  if (width <= tolerance || height <= tolerance) return null;
  const near = (a, b) => Math.abs(a - b) <= tolerance;
  const sides = new Set();
  for (const { a, b } of local) {
    if (distance(a, b) <= tolerance) continue;
    if (near(a.y, minY) && near(b.y, minY)) sides.add('top');
    else if (near(a.y, maxY) && near(b.y, maxY)) sides.add('bottom');
    else if (near(a.x, minX) && near(b.x, minX)) sides.add('left');
    else if (near(a.x, maxX) && near(b.x, maxX)) sides.add('right');
    else return null;
  }
  if (sides.size < 3) return null;
  const corners = [point(minX, minY), point(maxX, minY), point(maxX, maxY), point(minX, maxY)];
  if (!corners.every(corner => pts.some(p => distance(p, corner) <= tolerance))) return null;
  const world = corners.map(p => add(origin, add(mul(u, p.x), mul(v, p.y))));
  return [{ start: { ...world[0] }, closed: true, segments: world.map((p, i) => line(p, world[(i + 1) % 4])) }];
}

export function repairLegacyFill(item) {
  if (item.type !== 'path') return false;
  const existing = item.fillPaths?.length ? item.fillPaths : null;
  // Explicit closed fill contours may contain intentional holes. Preserve them.
  if ((existing || item.paths).some(path => path.closed)) return false;
  const recovered = recoverRectangleFill(existing || item.paths) || (existing ? recoverRectangleFill(item.paths) : null);
  if (!recovered) return false;
  item.fillPaths = recovered;
  return true;
}

// Rebuild connected runs. Deleted ranges never get an implicit closing stroke.
export function removePieces(item, removed) {
  const result = clone(item);
  if (!removed.length) return result;
  repairLegacyFill(result);
  if (!result.fillPaths && (result.style.fill !== 'none' || result.paths.some(p => p.closed))) result.fillPaths = clone(result.paths);
  const paths = [];
  item.paths.forEach((p, pi) => {
    const relevant = removed.filter(r => r.pi === pi);
    if (!relevant.length) { paths.push(clone(p)); return; }
    const runs = [];
    let run = null, gap = false;
    for (let si = 0; si < p.segments.length; si++) {
      const s = p.segments[si], ranges = relevant.filter(r => r.si === si).sort((a, b) => a.t0 - b.t0);
      let t = 0;
      const append = (lo, hi) => {
        if (hi - lo < 1e-6) return;
        const part = slice(s, lo, hi);
        if (!run || gap || distance(run.segments.at(-1).p1, part.p0) > 1e-4) {
          run = { start: { ...part.p0 }, segments: [], closed: false }; runs.push(run);
        }
        run.segments.push(part); gap = false;
      };
      for (const range of ranges) {
        if (range.t0 > t) append(t, range.t0);
        t = Math.max(t, range.t1); gap = true;
      }
      append(t, 1);
    }
    if (p.closed && runs.length > 1) {
      const first = runs[0], last = runs.at(-1);
      if (distance(last.segments.at(-1).p1, first.start) < 1e-5) {
        first.start = { ...last.start }; first.segments = [...last.segments, ...first.segments]; runs.pop();
      }
    }
    paths.push(...runs);
  });
  result.paths = paths;
  return result;
}

export function rectangle(x, y, w, h) {
  return parsePath('M' + x + ' ' + y + 'h' + w + 'v' + h + 'h' + (-w) + 'Z');
}
export function ellipse(cx, cy, rx, ry) {
  return parsePath('M' + (cx + rx) + ' ' + cy + 'A' + rx + ' ' + ry + ' 0 1 0 ' + (cx - rx) + ' ' + cy + 'A' + rx + ' ' + ry + ' 0 1 0 ' + (cx + rx) + ' ' + cy + 'Z');
}
