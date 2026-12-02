import test from 'node:test';
import assert from 'node:assert/strict';
import * as geometry from '../src/geometry.js';
import * as svgIO from '../src/svg-io.js';
import { editorHarness } from './helpers/editor-harness.mjs';
function fixture(d = 'M150 100V125 M270 100V125') {
  return { version: 1, name: 'selection.svg', width: 500, height: 200, background: '#ffffff', defs: '', items: [
    { id: 'sframe', type: 'path', name: 'Frame', paths: geometry.parsePath(d), style: svgIO.defaultStyle() }
  ] };
}
test('inspector permits the screenshot rectangle and clicking the already selected yellow swatch fills it', () => {
  const doc = fixture(), ui = editorHarness(doc), picker = ui.element('fill-color');
  assert.equal(picker.disabled, false);
  assert.equal(ui.element('fill-scope-note').hidden, false);
  ui.document.activeElement = picker;
  picker.onclick({ target: picker });
  assert.equal(ui.state.doc.items.length, 2);
  const region = ui.state.doc.items.find(i => ui.state.selection.has(i.id));
  assert.deepEqual(geometry.pathsBounds(region.paths), { x: 150, y: 100, width: 120, height: 25 });
  assert.equal(region.style.fill, '#ffff00');
  assert.equal(region.style.stroke, 'none');
  assert.equal(ui.state.undo.length, 1);
  for (const color of ['#ff8800', '#00ff00', '#ffff00']) {
    picker.value = color;
    picker.oninput({ target: picker });
  }
  picker.onchange({ target: picker });
  assert.equal(ui.state.doc.items.length, 2, 'Live preview must update one region');
  assert.equal(ui.state.undo.length, 1, 'A picker session should be one undo step');
  ui.run('undo()');
  assert.equal(JSON.stringify(ui.state.doc), JSON.stringify(doc));
});
test('partial multi-selection fills only its displayed rectangle, leaving the source lines unchanged', () => {
  const doc = fixture('M150 100V125 M270 100V125 M400 100V125'), ui = editorHarness(doc, true);
  const picker = ui.element('fill-color');
  assert.equal(picker.disabled, false);
  ui.document.activeElement = picker;
  picker.value = '#ffff00';
  picker.oninput({ target: picker });
  const region = ui.state.doc.items.find(i => ui.state.selection.has(i.id));
  assert.deepEqual(geometry.pathsBounds(region.paths), { x: 150, y: 100, width: 120, height: 25 });
  assert.equal(geometry.pathD(ui.state.doc.items.find(i => i.id === 'sframe').paths), geometry.pathD(doc.items[0].paths));
  assert.equal(ui.state.pieces.size, 0);
  assert.equal(ui.state.tool, 'select');
});
test('inspector asks for another boundary only when the selection has zero width or height', () => {
  const ui = editorHarness(fixture('M150 100H270'));
  assert.equal(ui.element('fill-color').disabled, true);
  assert.equal(ui.element('fill-text').disabled, true);
  assert.equal(ui.element('fill-scope-note').hidden, false);
});
