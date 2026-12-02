import test from 'node:test';
import assert from 'node:assert/strict';
import { computeSmartAlignment } from '../src/alignment.js';
import { recoverRectangleFill } from '../src/geometry.js';
import { itemBounds } from '../src/svg-io.js';
import { latestMapDocument } from './helpers/map-fixture.mjs';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-7, a + ' != ' + b);
test('latest Map red circle snaps to the center of its surrounding 50 by 200 rectangle', () => {
  const doc = latestMapDocument(), red = doc.items.find(item => item.style.fill === '#ff0000');
  assert.ok(red, 'Latest map includes the red circle');
  const bounds = itemBounds(red), center = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 2 };
  const targets = doc.items.filter(item => item !== red).map(item => ({ id: item.id, bounds: itemBounds(item), rectangle: !!recoverRectangleFill(item.paths) }));
  const result = computeSmartAlignment(bounds, targets, { x: 344 - center.x, y: 1071 - center.y });
  close(center.x + result.delta.x, 345); close(center.y + result.delta.y, 1070);
  assert.equal(result.guides.length, 2);
  assert.ok(result.guides.every(g => g.container && g.kind === 'center' && g.targetBounds.width === 50 && g.targetBounds.height === 200));
});
test('the smallest containing rectangle takes precedence over an outer rectangle', () => {
  const result = computeSmartAlignment({ x: 47, y: 47, width: 5, height: 5 }, [
    { id: 'outer', rectangle: true, bounds: { x: 0, y: 0, width: 100, height: 100 } },
    { id: 'inner', rectangle: true, bounds: { x: 42, y: 42, width: 20, height: 20 } }
  ], { x: 0, y: 0 });
  assert.ok(result.guides.every(g => g.targetId === 'inner'));
  close(result.delta.x, 2.5); close(result.delta.y, 2.5);
});
test('a circle aligns its center rather than one edge to the container center', () => {
  const result = computeSmartAlignment({ x: 345, y: 1067.5, width: 5, height: 5 }, [
    { id: 'room', rectangle: true, bounds: { x: 320, y: 970, width: 50, height: 200 } }
  ], { x: 0, y: 0 });
  close(result.delta.x, -2.5);
  assert.equal(result.guides[0].kind, 'center');
});
test('objects can also snap adjacent edges', () => {
  const result = computeSmartAlignment({ x: 0, y: 0, width: 10, height: 10 }, [
    { id: 'other', bounds: { x: 40, y: 100, width: 50, height: 50 } }
  ], { x: 29, y: 0 });
  close(result.delta.x, 30);
  assert.equal(result.guides.length, 1); assert.equal(result.guides[0].kind, 'edge');
});
test('capture and release thresholds are fixed in screen pixels at different zoom levels', () => {
  const box = { x: 0, y: 0, width: 0, height: 0 }, targets = [{ id: 'point', bounds: { x: 50, y: 100, width: 0, height: 0 } }];
  for (const zoom of [.25, .5, 1, 4, 10]) {
    close(computeSmartAlignment(box, targets, { x: 50 - 5.9 / zoom, y: 0 }, zoom).delta.x, 50);
    assert.equal(computeSmartAlignment(box, targets, { x: 50 - 6.1 / zoom, y: 0 }, zoom).guides.length, 0);
  }
});
test('disabled alignment and a constrained axis preserve the requested movement', () => {
  const box = { x: 0, y: 0, width: 10, height: 10 }, targets = [{ id: 'other', bounds: { x: 10, y: 10, width: 10, height: 10 } }];
  assert.deepEqual(computeSmartAlignment(box, targets, { x: 9, y: 9 }, 1, { enabled: false }), { delta: { x: 9, y: 9 }, guides: [] });
  const result = computeSmartAlignment(box, targets, { x: 0, y: 9 }, 1, { x: false });
  assert.equal(result.delta.x, 0);
  assert.ok(result.guides.every(g => g.axis === 'y'));
});
test('hidden targets are excluded and distant objects do not pull the selection', () => {
  const box = { x: 0, y: 0, width: 5, height: 5 };
  const result = computeSmartAlignment(box, [
    { id: 'hidden', hidden: true, bounds: { x: 1, y: 1, width: 5, height: 5 } },
    { id: 'far', bounds: { x: 200, y: 200, width: 5, height: 5 } }
  ], { x: 0, y: 0 });
  assert.deepEqual(result, { delta: { x: 0, y: 0 }, guides: [] });
});
test('alignment does not mutate the drag baseline or reference geometry', () => {
  const box = { x: 0, y: 0, width: 5, height: 5 }, targets = [{ id: 'other', bounds: { x: 10, y: 10, width: 5, height: 5 } }], delta = { x: 9, y: 9 };
  const before = JSON.stringify({ box, targets, delta });
  computeSmartAlignment(box, targets, delta);
  assert.equal(JSON.stringify({ box, targets, delta }), before);
});
