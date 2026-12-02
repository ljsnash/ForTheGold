import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parsePath, pathD, point, at, distance, flatten, buildNetwork, removePieces, repairLegacyFill, transformPaths } from '../src/geometry.js';
import { applyItemAppearance } from '../src/appearance.js';
import { defaultStyle, itemMarkup } from '../src/svg-io.js';

const source = await readFile(new URL('./fixtures/Map-original.svg', import.meta.url), 'utf8');
function screenshotRoom() {
  const items = [...source.matchAll(/<path class="real" d="([^"]+)"/g)].map((m, i) => ({
    id: 'smap' + i, type: 'path', name: 'Room ' + i, paths: parsePath(m[1]), style: defaultStyle()
  }));
  const openings = [point(312.5, 700), point(377.5, 700), point(345, 970)];
  const removed = buildNetwork(items).filter(p => p.itemId === items[0].id && openings.some(q => distance(at(p.s, .5), q) < .001));
  assert.equal(removed.length, 3);
  const room = removePieces(items[0], removed);
  // Reproduce a project saved by the original version before it retained fills.
  delete room.fillPaths;
  room.style.fill = '#ffff00';
  return room;
}
function yellowPaths(item) {
  return [...itemMarkup(item).matchAll(/<path\b([^>]*)\/>/g)].flatMap(match => {
    if (!/\bfill="#ffff00"/.test(match[1])) return [];
    return parsePath(match[1].match(/\bd="([^"]*)"/)[1]);
  });
}
function coverage(paths) {
  const polygons = paths.map(p => [p.start, ...p.segments.flatMap(s => flatten(s).slice(1).map(v => v.p))]);
  return p => {
    let winding = 0;
    for (const polygon of polygons) for (let i = 0; i < polygon.length; i++) {
      const a = polygon[i], b = polygon[(i + 1) % polygon.length];
      const side = (b.x - a.x) * (p.y - a.y) - (p.x - a.x) * (b.y - a.y);
      if (a.y <= p.y && b.y > p.y && side > 0) winding++;
      if (a.y > p.y && b.y <= p.y && side < 0) winding--;
    }
    return winding !== 0;
  };
}
function assertWholeRoom(item) {
  const contains = coverage(yellowPaths(item));
  for (let x = 25; x < 670; x += 13) for (let y = 705; y < 970; y += 11) {
    assert.equal(contains(point(x, y)), true, 'Missing fill at ' + x + ', ' + y);
  }
  assert.equal(contains(point(345, 835)), true, 'The screenshot central gap must be filled');
}
const roomSVG = item => '<svg xmlns="http://www.w3.org/2000/svg" width="650" height="270" viewBox="20 700 650 270"><rect x="20" y="700" width="650" height="270" fill="#ffffff"/>' + itemMarkup(item, true) + '</svg>';

test('screenshot regression: old room fills as two wedges; migration fills the entire rectangle', async () => {
  const room = screenshotRoom(), before = structuredClone(room), strokes = pathD(room.paths);
  assert.equal(coverage(yellowPaths(room))(point(345, 835)), false, 'Fixture reproduces the reported gap');
  assert.equal(repairLegacyFill(room), true);
  assertWholeRoom(room);
  assert.equal(pathD(room.paths), strokes, 'Repair must not draw the removed boundaries again');
  if (process.env.SVG_EDITOR_QA_DIR) {
    await mkdir(process.env.SVG_EDITOR_QA_DIR, { recursive: true });
    await writeFile(path.join(process.env.SVG_EDITOR_QA_DIR, 'before.svg'), roomSVG(before));
    await writeFile(path.join(process.env.SVG_EDITOR_QA_DIR, 'after.svg'), roomSVG(room));
  }
});
test('choosing a fill also repairs legacy contours captured as disconnected open paths', () => {
  const room = screenshotRoom(), strokes = pathD(room.paths);
  room.fillPaths = structuredClone(room.paths);
  applyItemAppearance(room, 'fill', '#ffff00');
  assertWholeRoom(room);
  assert.equal(pathD(room.paths), strokes);
});
test('repair is idempotent and its result survives saving and restoring a project', () => {
  const room = screenshotRoom();
  repairLegacyFill(room);
  const saved = JSON.stringify(room), restored = JSON.parse(saved);
  assert.equal(repairLegacyFill(restored), false);
  assert.equal(JSON.stringify(restored), saved);
  assertWholeRoom(restored);
});
test('rotated and scaled legacy rectangles retain complete fill coverage', () => {
  const room = screenshotRoom(), radians = .43;
  const matrix = { a: Math.cos(radians) * 1.3, b: Math.sin(radians) * 1.3, c: -Math.sin(radians) * .8, d: Math.cos(radians) * .8, e: -100, f: 50 };
  room.paths = transformPaths(room.paths, matrix);
  assert.equal(repairLegacyFill(room), true);
  const contains = coverage(yellowPaths(room));
  for (const p of [point(345, 835), point(25, 705), point(665, 965)]) {
    const q = point(matrix.a * p.x + matrix.c * p.y + matrix.e, matrix.b * p.x + matrix.d * p.y + matrix.f);
    assert.equal(contains(q), true);
  }
});
test('intentional closed contours and holes are preserved', () => {
  const room = screenshotRoom();
  room.fillPaths = parsePath('M0 0H100V100H0Z M25 25V75H75V25Z');
  const before = JSON.stringify(room);
  assert.equal(repairLegacyFill(room), false);
  assert.equal(JSON.stringify(room), before);
});
test('open concave polygons, curves and separate parallel lines are not filled by their bounding boxes', () => {
  for (const d of ['M0 0H100V100H60V60H40V100H0', 'M0 0C0 100 100 100 100 0', 'M0 0H100 M0 100H100']) {
    const item = { type: 'path', paths: parsePath(d), style: defaultStyle() };
    assert.equal(repairLegacyFill(item), false, d);
    assert.equal(item.fillPaths, undefined);
  }
});
test('a further trim of an old saved rectangle repairs its fill before capturing more open runs', () => {
  const room = screenshotRoom(), pieces = buildNetwork([room]);
  const edited = removePieces(room, [pieces[0]]);
  assertWholeRoom(edited);
  assert.ok(edited.paths.flatMap(p => p.segments).length < room.paths.flatMap(p => p.segments).length);
});
