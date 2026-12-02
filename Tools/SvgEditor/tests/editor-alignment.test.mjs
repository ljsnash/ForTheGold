import test from 'node:test';
import assert from 'node:assert/strict';
import { editorHarness } from './helpers/editor-harness.mjs';
import { latestMapDocument } from './helpers/map-fixture.mjs';
import { itemBounds, exportSVG } from '../src/svg-io.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b);
function circleCenter(item) { const b = itemBounds(item); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; }
function fixture() {
  const doc = latestMapDocument(), red = doc.items.find(item => item.style.fill === '#ff0000');
  const ui = editorHarness(doc, false, { selectedIds: [red.id] });
  ui.state.zoom = .5; ui.state.pan = { x: 100, y: -200 };
  ui.run('render()');
  return { ui, redId: red.id, original: circleCenter(red) };
}
function pointer(ui, name, p, options = {}) {
  ui.fire('canvas', name, { clientX: p.x * ui.state.zoom + ui.state.pan.x, clientY: p.y * ui.state.zoom + ui.state.pan.y, ...options });
}
test('dragging the small red circle centers it in the latest Map rectangle and supports undo', () => {
  const { ui, redId, original } = fixture();
  pointer(ui, 'pointerdown', original);
  assert.equal(ui.state.drag.type, 'move', 'Small resize handles must not capture a center drag');
  pointer(ui, 'pointermove', { x: 344, y: 1071 });
  const center = circleCenter(ui.state.doc.items.find(i => i.id === redId));
  close(center.x, 345); close(center.y, 1070);
  assert.equal(ui.state.guides.length, 2);
  assert.match(ui.element('overlay').innerHTML, /#cf4194/);
  pointer(ui, 'pointerup', { x: 344, y: 1071 });
  assert.equal(ui.state.guides.length, 0); assert.equal(ui.state.undo.length, 1);
  assert.ok(!exportSVG(ui.state.doc).includes('#cf4194'), 'Guides are not part of the SVG');
  ui.run('undo()');
  const restored = circleCenter(ui.state.doc.items.find(i => i.id === redId));
  close(restored.x, original.x); close(restored.y, original.y);
});
test('Alt and the alignment toggle disable attraction during a drag', () => {
  for (const disabled of ['alt', 'toggle']) {
    const { ui, redId, original } = fixture();
    if (disabled === 'toggle') ui.element('align-btn').onclick();
    pointer(ui, 'pointerdown', original);
    pointer(ui, 'pointermove', { x: 344, y: 1071 }, { altKey: disabled === 'alt' });
    const center = circleCenter(ui.state.doc.items.find(i => i.id === redId));
    close(center.x, 344); close(center.y, 1071);
    assert.equal(ui.state.guides.length, 0);
  }
});
test('Shift keeps the locked axis fixed while the moving axis snaps', () => {
  const { ui, redId, original } = fixture();
  pointer(ui, 'pointerdown', original);
  pointer(ui, 'pointermove', { x: 344, y: 1071 }, { shiftKey: true });
  const center = circleCenter(ui.state.doc.items.find(i => i.id === redId));
  close(center.x, original.x); close(center.y, 1070);
  assert.ok(ui.state.guides.every(g => g.axis === 'y'));
});
test('object center alignment wins over grid rounding when both are enabled', () => {
  const { ui, redId, original } = fixture();
  ui.state.snap = true;
  pointer(ui, 'pointerdown', original);
  pointer(ui, 'pointermove', { x: 344, y: 1071 });
  const center = circleCenter(ui.state.doc.items.find(i => i.id === redId));
  close(center.x, 345); close(center.y, 1070);
});
test('coordinates show SVG units after zoom and pan, can be hidden, and preferences persist', () => {
  const { ui } = fixture();
  ui.state.zoom = 2; ui.state.pan = { x: 100, y: 80 };
  ui.fire('canvas', 'pointermove', { clientX: 150, clientY: 100 });
  assert.match(ui.element('pointer-tooltip').textContent, /X 25.*Y 10/);
  assert.equal(ui.element('pointer-tooltip').hidden, false);
  ui.element('coordinates-btn').onclick();
  assert.equal(ui.element('pointer-tooltip').hidden, true);
  assert.equal(ui.element('pointer-position').hidden, true);
  ui.element('align-btn').onclick();
  const preferences = JSON.parse(ui.stored.get('forthegold-svg-studio-preferences-v1'));
  assert.deepEqual(preferences, { showCoordinates: false, smartAlign: false });
  const restored = editorHarness(latestMapDocument(), false, { preferences });
  assert.equal(restored.state.showCoordinates, false); assert.equal(restored.state.smartAlign, false);
  restored.element('coordinates-btn').onclick();
  restored.fire('canvas', 'pointermove', { clientX: 15, clientY: 20 });
  assert.equal(restored.element('pointer-tooltip').hidden, false);
  restored.fire('canvas', 'pointerleave');
  assert.equal(restored.element('pointer-tooltip').hidden, true);
});
test('cancelling a centered drag clears guides and restores the circle', () => {
  const { ui, redId, original } = fixture();
  pointer(ui, 'pointerdown', original);
  pointer(ui, 'pointermove', { x: 344, y: 1071 });
  ui.fire('canvas', 'pointercancel');
  assert.equal(ui.state.guides.length, 0);
  const center = circleCenter(ui.state.doc.items.find(i => i.id === redId));
  close(center.x, original.x); close(center.y, original.y);
});
