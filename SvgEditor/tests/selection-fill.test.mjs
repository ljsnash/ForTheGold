import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parsePath, rectangle, pathD, pathsBounds, buildNetwork } from '../src/geometry.js';
import { hasFillArea, selectionFillPlan, insertSelectionFill, applyItemAppearance } from '../src/appearance.js';
import { defaultStyle, exportSVG } from '../src/svg-io.js';

const object = (id, d) => ({ id, type: 'path', name: id, paths: parsePath(d), style: { ...defaultStyle(), stroke: '#000000', strokeWidth: 2 } });
const docFor = items => ({ version: 1, name: 'selection.svg', width: 349, height: 176, background: '#ffffff', defs: '', items });

test('screenshot: opposite surviving edges enable fill for their rectangular selection', () => {
  const boundary = object('sframe', 'M150 100V125 M270 100V125');
  assert.equal(hasFillArea(boundary), false);
  const plan = selectionFillPlan([boundary], new Set([boundary.id]));
  assert.equal(plan.mode, 'rectangle');
  assert.deepEqual(plan.bounds, { x: 150, y: 100, width: 120, height: 25 });
});
test('a rectangle made from separate single-line subpaths can be filled', () => {
  const boundary = object('sframe', 'M0 0H100 M100 0V30 M100 30H0 M0 30V0');
  assert.equal(hasFillArea(boundary), false);
  const items = [boundary], original = JSON.stringify(boundary);
  const region = insertSelectionFill(items, selectionFillPlan(items, [boundary.id]), '#ffff00', 'sfill');
  assert.equal(JSON.stringify(boundary), original);
  assert.equal(region.paths[0].closed, true);
  assert.deepEqual(pathsBounds(region.paths), { x: 0, y: 0, width: 100, height: 30 });
  assert.equal(region.style.fill, '#ffff00');
  assert.equal(region.style.stroke, 'none');
});
test('multiple independent selected objects produce one shared rectangle behind their boundaries', () => {
  const top = object('stop', 'M30 40H90'), bottom = object('sbottom', 'M30 50H90');
  const unrelated = object('sother', 'M200 200V300');
  const items = [unrelated, top, bottom], original = JSON.stringify(items);
  const plan = selectionFillPlan(items, [top.id, bottom.id]);
  const region = insertSelectionFill(items, plan, '#ffff00', 'sfill');
  assert.deepEqual(plan.bounds, { x: 30, y: 40, width: 60, height: 10 });
  assert.deepEqual(items.map(i => i.id), ['sother', 'sfill', 'stop', 'sbottom']);
  assert.equal(JSON.stringify(items.filter(i => i !== region)), original);
});
test('partial selection uses the selected pieces bounds', () => {
  const boundary = object('sframe', 'M150 100V125 M270 100V125 M400 100V125');
  const parts = buildNetwork([boundary]).filter(p => p.si === 0 && p.pi < 2);
  const plan = selectionFillPlan([boundary], [], parts);
  assert.equal(plan.mode, 'rectangle');
  assert.deepEqual(plan.bounds, { x: 150, y: 100, width: 120, height: 25 });
});
test('existing shape fills and deliberate holes retain their own geometry', () => {
  const room = object('sroom', 'M0 0H100V100H0Z M25 25V75H75V25Z');
  const before = pathD(room.paths);
  assert.equal(selectionFillPlan([room], [room.id]).mode, 'shape');
  applyItemAppearance(room, 'fill', '#ffff00');
  assert.equal(pathD(room.paths), before);
});
test('a horizontal or vertical line with zero selection area still needs another side', () => {
  for (const d of ['M0 0H100', 'M0 0V100']) {
    const line = object('sline', d);
    const plan = selectionFillPlan([line], [line.id]);
    assert.equal(plan.mode, 'line');
    assert.throws(() => insertSelectionFill([line], plan, '#ffff00', 'sfill'), /does not enclose/);
  }
});
test('subsequent color edits affect the new region without creating additional rectangles', () => {
  const boundary = object('sframe', 'M150 100V125 M270 100V125');
  const items = [boundary], region = insertSelectionFill(items, selectionFillPlan(items, [boundary.id]), '#ffff00', 'sfill');
  for (const color of ['#ff8800', '#00ff00', '#ffff00']) {
    const plan = selectionFillPlan(items, [region.id]);
    assert.equal(plan.mode, 'shape');
    plan.targets.forEach(item => applyItemAppearance(item, 'fill', color));
  }
  assert.equal(items.length, 2);
  assert.equal(region.style.fill, '#ffff00');
  const restored = JSON.parse(JSON.stringify(docFor(items)));
  assert.equal(selectionFillPlan(restored.items, [region.id]).mode, 'shape');
  assert.match(exportSVG(restored), /fill="#ffff00"/);
});
test('screenshot fixture keeps existing borders above the fill and the room below it', async () => {
  const room = { id: 'sroom', type: 'path', name: 'Room', paths: rectangle(0, 125, 349, 200), style: { ...defaultStyle(), stroke: 'none', fill: '#ffff00' } };
  const boundary = object('sframe', 'M150 100V125 M270 100V125');
  const outer = object('souter', 'M0 100H150 M270 100H349 M0 125H150 M270 125H349');
  const doc = docFor([room, boundary, outer]), before = exportSVG(doc);
  const region = insertSelectionFill(doc.items, selectionFillPlan(doc.items, [boundary.id]), '#ffff00', 'sfill');
  assert.deepEqual(doc.items.map(i => i.id), ['sroom', 'sfill', 'sframe', 'souter']);
  assert.deepEqual(pathsBounds(region.paths), { x: 150, y: 100, width: 120, height: 25 });
  if (process.env.SVG_EDITOR_QA_DIR) {
    const folder = path.join(process.env.SVG_EDITOR_QA_DIR, 'selection');
    await mkdir(folder, { recursive: true });
    await writeFile(path.join(folder, 'before.svg'), before);
    await writeFile(path.join(folder, 'after.svg'), exportSVG(doc));
  }
});
