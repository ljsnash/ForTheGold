import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
import * as geometry from '../../src/geometry.js';
import * as svgIO from '../../src/svg-io.js';
import * as appearance from '../../src/appearance.js';
import * as alignment from '../../src/alignment.js';

const source = await readFile(new URL('../../src/editor.js', import.meta.url), 'utf8');
const startup = source.lastIndexOf('\nrender();\ntry {');
if (startup < 0) throw new Error('Editor startup boundary is missing');

class TestMatrix {
  constructor(values = [1, 0, 0, 1, 0, 0]) { [this.a, this.b, this.c, this.d, this.e, this.f] = values; }
  multiply(b) {
    return new TestMatrix([this.a * b.a + this.c * b.b, this.b * b.a + this.d * b.b,
      this.a * b.c + this.c * b.d, this.b * b.c + this.d * b.d,
      this.a * b.e + this.c * b.f + this.e, this.b * b.e + this.d * b.f + this.f]);
  }
  translate(x, y) { return this.multiply(new TestMatrix([1, 0, 0, 1, x, y])); }
  scale(x, y = x) { return this.multiply(new TestMatrix([x, 0, 0, y, 0, 0])); }
  rotate(degrees) { const r = degrees * Math.PI / 180; return this.multiply(new TestMatrix([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0])); }
}
export function editorHarness(doc, partial = false, options = {}) {
  const elements = new Map(), stored = new Map(), documentEvents = new Map(), windowEvents = new Map();
  if (options.preferences) stored.set('forthegold-svg-studio-preferences-v1', JSON.stringify(options.preferences));
  const element = id => {
    if (!elements.has(id)) {
      const classes = new Set(), attributes = new Map(), handlers = new Map();
      elements.set(id, {
        id, type: id.endsWith('-color') ? 'color' : 'text', value: id.endsWith('-color') ? '#ffff00' : '',
        style: {}, dataset: {}, disabled: false, hidden: false, clientWidth: 900, clientHeight: 700, handlers,
        classList: { add: v => classes.add(v), remove: v => classes.delete(v), toggle: (v, on) => on ? classes.add(v) : classes.delete(v) },
        setAttribute: (name, value) => attributes.set(name, String(value)), getAttribute: name => attributes.get(name),
        addEventListener: (name, callback) => handlers.set(name, callback),
        getContext: () => ({ isPointInPath: () => false }),
        getBoundingClientRect: () => ({ left: 0, top: 0, width: 900, height: 700 }),
        focus() { document.activeElement = this; }, setPointerCapture() {}, releasePointerCapture() {},
        querySelectorAll: () => [...elements.values()].filter(el => /color|text|width|opacity|dash|linecap|no-fill|no-stroke/.test(el.id))
      });
    }
    return elements.get(id);
  };
  const document = { getElementById: element, activeElement: null, querySelectorAll: () => [], querySelector: () => null,
    addEventListener: (name, callback) => documentEvents.set(name, callback), createElement: element };
  let nextId = 0;
  const context = vm.createContext({
    ...geometry, ...svgIO, ...appearance, ...alignment,
    uid: () => 'suitest' + ++nextId, structuredClone,
    document, window: { addEventListener: (name, callback) => windowEvents.set(name, callback) },
    CSS: { supports: (property, value) => /^#[\da-f]{6}$/i.test(value) },
    ResizeObserver: class { observe() {} }, DOMMatrix: TestMatrix,
    DOMPoint: class { constructor(x, y) { this.x = x; this.y = y; } matrixTransform(m) { return { x: m.a * this.x + m.c * this.y + m.e, y: m.b * this.x + m.d * this.y + m.f }; } },
    setTimeout: () => 1, clearTimeout() {},
    localStorage: { setItem: (key, value) => stored.set(key, value), getItem: key => stored.get(key) ?? null }
  });
  vm.runInContext(source.slice(0, startup).replace(/^import .*;\r?\n/gm, ''), context);
  const state = vm.runInContext('S', context);
  state.doc = structuredClone(doc);
  if (partial) {
    state.pieces = new Set(geometry.buildNetwork(state.doc.items).filter(p => p.pi < 2).map(p => p.key));
    state.tool = 'partial';
  } else {
    state.selection = new Set(options.selectedIds || state.doc.items.map(item => item.id));
    state.tool = 'select';
  }
  vm.runInContext('render()', context);
  return {
    state, element, document, stored, windowEvents, documentEvents, run: code => vm.runInContext(code, context),
    fire(id, name, values = {}) {
      const event = { button: 0, pointerId: 1, clientX: 0, clientY: 0, shiftKey: false, altKey: false, preventDefault() {}, ...values };
      const callback = element(id).handlers.get(name);
      if (!callback) throw new Error('No handler for ' + id + ':' + name);
      callback(event);
    }
  };
}
