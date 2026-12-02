import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { appearanceTargets, applyItemAppearance, hasFillArea } from '../src/appearance.js';
import { parsePath, pathD, buildNetwork, coincidentPieces, removePieces, at, distance, point } from '../src/geometry.js';
import { defaultStyle, itemMarkup, exportSVG } from '../src/svg-io.js';

const source = await readFile(new URL('./fixtures/Map-original.svg', import.meta.url), 'utf8');
function mapDocument() {
  return {
    version: 1, name: 'Map.svg', width: 702, height: 1723, background: 'transparent', defs: '',
    items: [...source.matchAll(/<path class="real" d="([^"]+)"/g)].map((m, i) => ({
      id: 'smap' + i, type: 'path', name: 'Shape ' + i, paths: parsePath(m[1]),
      style: { ...defaultStyle(), fillOpacity: 1 }
    }))
  };
}
test('choosing yellow for a whole Map object updates the rendered and exported fill', () => {
  const doc = mapDocument(), room = doc.items[0], original = pathD(room.paths);
  for (const item of appearanceTargets(doc.items, new Set([room.id]), [], 'fill')) applyItemAppearance(item, 'fill', '#ffff00');
  assert.match(itemMarkup(room), /fill="#ffff00"/);
  assert.match(exportSVG(doc), /fill="#ffff00"/);
  assert.equal(pathD(room.paths), original);
  assert.equal(doc.items.length, 7);
  assert.equal(doc.items[1].style.fill, 'none');
});
test('filling a locally selected edge targets its full source shape and does not create an unfillable fragment', () => {
  const doc = mapDocument(), room = doc.items[0], before = structuredClone(room.paths);
  const piece = buildNetwork(doc.items).find(p => p.itemId === room.id);
  const targets = appearanceTargets(doc.items, new Set(), [piece], 'fill');
  assert.deepEqual(targets.map(i => i.id), [room.id]);
  targets.forEach(item => applyItemAppearance(item, 'fill', '#ffff00'));
  assert.equal(doc.items.length, 7);
  assert.deepEqual(room.paths, before);
  assert.equal(room.paths[0].closed, true);
  assert.equal(hasFillArea(room), true);
  assert.match(itemMarkup(room), /fill="#ffff00"/);
});
test('a shared edge fills both selected source shapes once each', () => {
  const doc = mapDocument(), parts = buildNetwork(doc.items);
  const edge = parts.find(p => p.itemId === 'smap0' && distance(at(p.s, .5), point(345, 970)) < .001);
  const selected = coincidentPieces(edge, parts);
  const targets = appearanceTargets(doc.items, [], [...selected, ...selected], 'fill');
  assert.equal(targets.length, 2);
  targets.forEach(item => applyItemAppearance(item, 'fill', '#ffff00'));
  assert.equal(doc.items[0].style.fill, '#ffff00');
  assert.equal(doc.items[1].style.fill, '#ffff00');
  assert.equal(doc.items[2].style.fill, 'none');
});
test('filling after trimming an unfilled closed shape uses its original area without restoring deleted strokes', () => {
  const room = mapDocument().items[0], parts = buildNetwork([room]);
  const edited = removePieces(room, parts.slice(0, 3));
  assert.equal(edited.paths[0].segments.length, 1);
  assert.equal(edited.paths[0].closed, false);
  assert.equal(hasFillArea(edited), true);
  applyItemAppearance(edited, 'fill', '#ffff00');
  assert.deepEqual(edited.fillPaths, room.paths);
  const markup = itemMarkup(edited);
  assert.ok(markup.includes('d="' + pathD(room.paths) + '" stroke="none" fill="#ffff00"'));
  assert.ok(markup.includes('d="' + pathD(edited.paths) + '"'));
  assert.equal(edited.paths[0].segments.length, 1);
});
test('explicit paint makes zero-alpha imported fill visible while retaining overall opacity', () => {
  const room = mapDocument().items[0];
  room.style.fillOpacity = 0; room.style.opacity = .4;
  applyItemAppearance(room, 'fill', '#ffff00');
  assert.equal(room.style.fillOpacity, 1);
  assert.equal(room.style.opacity, .4);
  assert.match(itemMarkup(room), /fill-opacity="1"/);
});
test('straight fragments have no fill area, whereas a curved open path can enclose area', () => {
  const make = d => ({ type: 'path', paths: parsePath(d) });
  assert.equal(hasFillArea(make('M0 0L50 50L100 100')), false);
  assert.equal(hasFillArea(make('M0 0C0 100 100 100 100 0')), true);
  assert.equal(hasFillArea({ type: 'text' }), true);
});
test('locked and preserved objects are not changed by appearance edits', () => {
  const doc = mapDocument();
  doc.items[0].locked = true; doc.items[1].type = 'raw';
  assert.deepEqual(appearanceTargets(doc.items, ['smap0', 'smap1'], [], 'fill'), []);
});
