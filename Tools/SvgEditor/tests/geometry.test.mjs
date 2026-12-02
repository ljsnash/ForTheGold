import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { parsePath, pathD, point, line, cubic, at, distance, slice, intersections, buildNetwork, coincidentPieces, connectedRun, removePieces, nearest, rectangle, transformPaths } from '../src/geometry.js';

const style = { stroke: '#000000', strokeWidth: 1, fill: 'none' };
const item = (id, d, fill = 'none') => ({ id, type: 'path', style: { ...style, fill }, paths: parsePath(d) });
const close = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, a + ' != ' + b);

test('SVG command parser handles relative and repeated commands, smooth quadratics and closing', () => {
  const paths = parsePath('m10 20 5 0 h10v20q10 10 20 0t20 0s10 10 20 0z');
  assert.equal(paths.length, 1); assert.equal(paths[0].closed, true);
  assert.equal(paths[0].segments.length, 7);
  const reparsed = parsePath(pathD(paths));
  assert.deepEqual(reparsed.map(p => p.segments.map(s => s.kind)), paths.map(p => p.segments.map(s => s.kind)));
  assert.throws(() => parsePath('M0 0 C 10 20'), /Incomplete/);
  assert.throws(() => parsePath('L0 0'), /start/);
});
test('arc commands are converted to editable cubics and retain their endpoints', () => {
  const p = parsePath('M100 0 A100 50 20 1 1 -100 0')[0];
  assert.ok(p.segments.length >= 4); assert.ok(p.segments.every(s => s.kind === 'C'));
  close(p.segments.at(-1).p1.x, -100);
});
test('line crossing and T-junction split at the correct parameters', () => {
  const a = line(point(0, 0), point(100, 0)), b = line(point(30, -20), point(30, 20));
  const [[ta, tb]] = intersections(a, b); close(ta, .3); close(tb, .5);
  const parts = buildNetwork([item('s1', 'M0 0H100'), item('s2', 'M30 0V20')]);
  assert.equal(parts.length, 3);
});
test('collinear reversed overlap is split at both ends and selected together', () => {
  const items = [item('s1', 'M0 0H100'), item('s2', 'M70 0H30')], parts = buildNetwork(items);
  assert.equal(parts.length, 4);
  const middle = parts.find(p => p.itemId === 's1' && Math.abs(p.s.p0.x - 30) < 1e-5);
  assert.equal(coincidentPieces(middle, parts).length, 2);
});
test('cubic-line intersections preserve both roots and tangent contact', () => {
  const s = cubic(point(0, 0), point(0, 100), point(100, 100), point(100, 0));
  assert.equal(intersections(s, line(point(-10, 50), point(110, 50))).length, 2);
  const tangent = intersections(s, line(point(-10, 75), point(110, 75)));
  assert.equal(tangent.length, 1); close(tangent[0][0], .5);
});
test('cubic slicing is exact under reparameterization', () => {
  const s = cubic(point(0, 0), point(20, 100), point(70, -80), point(100, 0));
  const part = slice(s, .21, .77);
  for (const t of [0, .1, .5, .9, 1]) assert.ok(distance(at(part, t), at(s, .21 + t * .56)) < 1e-8);
  assert.equal(part.kind, 'C');
});
test('cubic-cubic crossings are refined numerically', () => {
  const a = cubic(point(0, 0), point(30, 90), point(70, 90), point(100, 0));
  const b = cubic(point(0, 60), point(30, -30), point(70, -30), point(100, 60));
  const hits = intersections(a, b);
  assert.equal(hits.length, 2);
  for (const [ta, tb] of hits) assert.ok(distance(at(a, ta), at(b, tb)) < 1e-6);
});
test('cutting an edge of a closed path never restores it through Z', () => {
  const original = item('s1', 'M0 0H100V100H0Z');
  const parts = buildNetwork([original, item('s2', 'M30 -20V20'), item('s3', 'M70 -20V20')]);
  const removed = parts.filter(p => p.itemId === 's1' && p.si === 0 && Math.abs(p.s.p0.x - 30) < 1e-5);
  const cut = removePieces(original, removed);
  assert.equal(cut.paths.length, 1); assert.equal(cut.paths[0].closed, false);
  assert.ok(!pathD(cut.paths).includes('Z'));
  assert.ok(cut.paths.flatMap(p => p.segments).every(s => nearest(s, point(50, 0)).distance > 19));
});
test('filled paths retain a separate fill while the boundary opens', () => {
  const original = item('s1', 'M0 0H100V100H0Z', '#ff0000');
  const cut = removePieces(original, [buildNetwork([original])[0]]);
  assert.deepEqual(cut.fillPaths, original.paths);
  assert.equal(cut.style.fill, '#ff0000'); assert.equal(cut.paths[0].closed, false);
  assert.equal(original.paths[0].closed, true);
});
test('multiple cuts in one closed shape produce only connected open runs', () => {
  const original = item('s1', 'M0 0H100V100H0Z'), parts = buildNetwork([original]);
  const cut = removePieces(original, [parts[0], parts[2]]);
  assert.equal(cut.paths.length, 2); assert.ok(cut.paths.every(p => !p.closed && p.segments.length === 1));
});
test('transforms include cubic control points', () => {
  const p = parsePath('M0 0C10 10 20 10 30 0');
  const q = transformPaths(p, { a: 2, b: 0, c: 0, d: 3, e: 5, f: 7 });
  assert.deepEqual(q[0].segments[0].c1, point(25, 37));
  assert.deepEqual(q[0].segments[0].p1, point(65, 7));
});
test('hidden, locked and fill-only objects do not participate in trimming', () => {
  const objects = [item('s1', 'M0 0H100'), { ...item('s2', 'M20 -10V10'), hidden: true }, { ...item('s3', 'M30 -10V10'), locked: true }, { ...item('s4', 'M40 -10V10'), style: { ...style, stroke: 'none' } }];
  assert.equal(buildNetwork(objects).length, 1);
});

const source = await readFile(new URL('./fixtures/Map-original.svg', import.meta.url), 'utf8');
const mapItems = [...source.matchAll(/<path class="real" d="([^"]+)"/g)].map((m, i) => item('smap' + i, m[1]));
test('Map.svg: deleting the corridor entrance clears both coincident room edges', () => {
  assert.equal(mapItems.length, 7);
  const parts = buildNetwork(mapItems);
  const middle = parts.find(p => p.itemId === 'smap0' && distance(at(p.s, .5), point(345, 970)) < .001);
  assert.ok(middle, 'entrance between x320 and x370 exists');
  const removed = coincidentPieces(middle, parts);
  assert.equal(removed.length, 2, 'room bottom and corridor top are selected together');
  const edited = mapItems.map(i => removePieces(i, removed.filter(p => p.itemId === i.id)));
  assert.ok(edited.flatMap(i => i.paths.flatMap(p => p.segments)).every(s => nearest(s, point(345, 970)).distance > 24.9));
});
test('Map.svg: circular room meets corridor walls at computed curve intersections', () => {
  const parts = buildNetwork(mapItems);
  const curved = parts.filter(p => p.itemId === 'smap5' && p.s.kind === 'C' && p.s.p0.y >= 225 && p.s.p1.y >= 225);
  assert.ok(curved.some(p => Math.abs(p.s.p0.x - 310) < .001 || Math.abs(p.s.p1.x - 310) < .001));
  assert.ok(curved.some(p => Math.abs(p.s.p0.x - 380) < .001 || Math.abs(p.s.p1.x - 380) < .001));
  for (const part of curved) {
    const edited = removePieces(mapItems[5], [part]);
    assert.ok(edited.paths.flatMap(p => p.segments).some(s => s.kind === 'C'));
  }
});
test('rectangle generation supports negative origins and closes all four sides', () => {
  const p = rectangle(-20, -10, 40, 30)[0];
  assert.equal(p.segments.length, 4); assert.equal(p.closed, true);
});
test('smooth internal anchors select as one run, while corners remain separate', () => {
  const paths = [item('s1', 'M0 0H50H100V100')], parts = buildNetwork(paths);
  assert.equal(connectedRun(parts[0], parts).length, 2);
  assert.equal(connectedRun(parts[2], parts).length, 1);
});
test('Map.svg: lower circular opening is selected across a smooth Bezier anchor', () => {
  const parts = buildNetwork(mapItems);
  const bottom = parts.find(p => p.itemId === 'smap5' && p.s.p0.y >= 225 && p.s.p1.y >= 225 && Math.abs(p.s.p1.x - 345) < .001);
  assert.ok(bottom);
  const run = connectedRun(bottom, parts);
  assert.equal(run.length, 2);
  const endpoints = run.flatMap(p => [p.s.p0, p.s.p1]);
  assert.ok(endpoints.some(p => Math.abs(p.x - 310) < .001));
  assert.ok(endpoints.some(p => Math.abs(p.x - 380) < .001));
});
