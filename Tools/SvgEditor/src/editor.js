import { clone, point, add, sub, distance, line, cubic, at, nearest, pathD, segmentD, parsePath, buildNetwork, coincidentPieces, connectedRun, removePieces, repairLegacyFill, recoverRectangleFill, rectangle, ellipse, pathsBounds } from './geometry.js';
import { uid, defaultStyle, itemMarkup, exportSVG, importSVG, downloadFile, itemBounds, applyMatrix, validateProject } from './svg-io.js';
import { appearanceTargets, applyItemAppearance, selectionFillPlan, insertSelectionFill } from './appearance.js';
import { computeSmartAlignment } from './alignment.js';

const $ = id => document.getElementById(id);
const icons = {
  folder: '<path d="M3 6h6l2 2h10v11H3z"/><path d="M3 8V5h6l2 2"/>',
  download: '<path d="M12 3v12m-4-4 4 4 4-4M4 16v5h16v-5"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.7 9a2.4 2.4 0 1 1 3.5 2.2c-.9.5-1.2 1-1.2 2.3M12 17h.01"/>',
  map: '<path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16"/>',
  reload: '<path d="M20 10a8 8 0 1 0-1 7M20 4v6h-6"/>',
  layers: '<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  up: '<path d="m6 14 6-6 6 6"/>', down: '<path d="m6 10 6 6 6-6"/>',
  spark: '<path d="m12 3 2.7 6.3L21 12l-6.3 2.7L12 21l-2.7-6.3L3 12l6.3-2.7z"/>',
  undo: '<path d="M9 5 4 10l5 5M4 10h10a6 6 0 0 1 6 6v3"/>',
  redo: '<path d="m15 5 5 5-5 5m5-5H10a6 6 0 0 0-6 6v3"/>',
  partial: '<path d="M4 18 10 6l6 12M7 12h10" stroke-dasharray="2 3"/><path d="M7 12h10" stroke-width="2.5"/><rect x="5" y="10" width="4" height="4" fill="currentColor" stroke="none"/><rect x="15" y="10" width="4" height="4" fill="currentColor" stroke="none"/>',
  grid: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M9 4v16m6-16v16M4 9h16M4 15h16"/>',
  magnet: '<path d="M5 4v10a7 7 0 0 0 14 0V4h-5v10a2 2 0 0 1-4 0V4zM5 8h5m4 0h5"/>',
  align: '<path d="M12 2v20M3 7h6v5H3zm12 5h6v5h-6z" stroke-dasharray="0"/><path d="M3 4h18" stroke-dasharray="2 3"/>',
  coordinates: '<path d="M12 2v5m0 10v5M2 12h5m10 0h5"/><circle cx="12" cy="12" r="5"/><path d="M12 12h.01"/>',
  cursor: '<path d="m6 3 14 10-7 1-3 7z"/>',
  nodes: '<path d="m5 17 5-10 9 10M10 7l8-3"/><rect x="3" y="15" width="4" height="4"/><rect x="8" y="5" width="4" height="4"/><rect x="17" y="15" width="4" height="4"/><circle cx="18" cy="4" r="2"/>',
  line: '<path d="m5 19 14-14"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>',
  pen: '<path d="m3 21 5-12 6-6 7 7-6 6zM8 9l7 7m-12 5 9-9"/><circle cx="13" cy="11" r="1.5"/>',
  rect: '<rect x="4" y="5" width="16" height="14" rx="1"/>',
  ellipse: '<ellipse cx="12" cy="12" rx="8.5" ry="7"/>',
  pencil: '<path d="m4 17 12-12a2.1 2.1 0 0 1 3 3L7 20l-4 1zM14 7l3 3"/>',
  text: '<path d="M4 4h16M12 4v16m-4 0h8M4 4v4m16-4v4"/>',
  eraser: '<path d="m4 13 9-9a2 2 0 0 1 3 0l5 5a2 2 0 0 1 0 3l-8 8H9l-5-4a2 2 0 0 1 0-3zm5-5 9 9M13 20h9"/>',
  hand: '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-3a1.5 1.5 0 0 1 3 0v6c0 5-3 7-7 7-3 0-4-1-6-4l-4-6a1.7 1.7 0 0 1 3-2l2 2"/>',
  fit: '<path d="M9 3H3v6m12-6h6v6M3 15v6h6m6 0h6v-6"/><rect x="8" y="8" width="8" height="8"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>',
  hidden: '<path d="m3 3 18 18M10 5h2c6.5 0 10 7 10 7a19 19 0 0 1-4 4M6 6a21 21 0 0 0-4 6s3.5 7 10 7c2 0 3.5-.6 5-1.5"/>',
  lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 8 0v4M12 14v3"/>',
  unlock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V6a4 4 0 0 1 7.5-2M12 14v3"/>'
};
const icon = name => '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">' + (icons[name] || icons.pen) + '</svg>';
document.querySelectorAll('[data-icon]').forEach(el => el.innerHTML = icon(el.dataset.icon));
const toolNames = { select: '对象选择', partial: '局部选择', node: '节点编辑', line: '直线', polyline: '折线 / 路径', rect: '矩形', ellipse: '椭圆', pencil: '自由绘制', text: '文字', trim: '局部橡皮擦', hand: '平移' };
const hints = { select: '拖动移动对象 · Shift 多选 · 拖动空白框选', partial: '悬停预览线段 · 点击选择 · Delete 删除', node: '拖动端点与控制柄 · 双击直线转为曲线', line: '拖动绘制直线 · Shift 约束为 45°', polyline: '点击添加节点 · Enter 完成 · 点击起点闭合', rect: '拖动绘制矩形 · Shift 绘制正方形', ellipse: '拖动绘制椭圆 · Shift 绘制正圆', pencil: '按住鼠标自由绘制', text: '点击画布添加文字', trim: '点击擦除交点之间的线段 · Ctrl+Z 撤销', hand: '拖动画布平移 · 滚轮缩放' };
const storageKey = 'forthegold-svg-studio-v1';
const preferencesKey = 'forthegold-svg-studio-preferences-v1';
function readPreferences() {
  try { const value = JSON.parse(localStorage.getItem(preferencesKey)); return value && typeof value === 'object' ? value : {}; }
  catch { return {}; }
}
const preferences = readPreferences();
const S = {
  doc: { version: 1, name: '未命名.svg', width: 1000, height: 800, background: 'transparent', defs: '', items: [] },
  tool: 'partial', selection: new Set(), pieces: new Set(), hover: null, network: null,
  zoom: 1, pan: point(0, 0), grid: true, snap: false, gridSize: 10, overlap: true, intersections: true, tolerance: 8,
  smartAlign: preferences.smartAlign !== false, showCoordinates: preferences.showCoordinates !== false, pointer: null, guides: [],
  style: defaultStyle(), undo: [], redo: [], drag: null, polyline: null, space: false, clipboard: null, textPoint: null
};
const canvas = $('canvas'), workspace = $('workspace');
const hitContext = document.createElement('canvas').getContext('2d');
const escapeHTML = value => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');
const selectedItems = () => S.doc.items.filter(i => S.selection.has(i.id));
const network = () => S.network ??= buildNetwork(S.doc.items);
const selectedPieces = () => network().filter(p => S.pieces.has(p.key));
const round = n => +n.toFixed(2);
let toastTimer, saveTimer, paintHistory = null;
function toast(message) {
  $('toast').textContent = message; $('toast').classList.add('visible');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').classList.remove('visible'), 3400);
}
function autoSave() {
  clearTimeout(saveTimer);
  $('save-status').textContent = '正在保存…';
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(storageKey, JSON.stringify(S.doc)); $('save-status').textContent = '已在本机保存'; }
    catch { $('save-status').textContent = '自动保存空间不足，请保存项目'; }
  }, 300);
}
function snapshot() { return JSON.stringify(S.doc); }
function remember(before) {
  if (before === snapshot()) return false;
  S.undo.push(before); if (S.undo.length > 80) S.undo.shift();
  S.redo.length = 0; S.network = null; S.hover = null; autoSave(); return true;
}
function mutate(fn, message, coalesceKey = null) {
  const before = snapshot();
  fn();
  const changed = before !== snapshot();
  if (changed && coalesceKey && paintHistory?.key === coalesceKey && paintHistory.depth === S.undo.length && S.undo.at(-1) === paintHistory.before) {
    S.redo.length = 0; S.network = null; S.hover = null; autoSave();
  } else if (remember(before)) {
    paintHistory = coalesceKey ? { key: coalesceKey, before, depth: S.undo.length } : null;
  }
  if (!coalesceKey) paintHistory = null;
  if (changed && message) toast(message);
  render();
}
function clearSelection() { S.selection.clear(); S.pieces.clear(); S.hover = null; S.guides = []; }
function restore(value) {
  S.doc = JSON.parse(value); clearSelection(); S.network = null; S.polyline = null; S.drag = null; paintHistory = null;
  render(); autoSave();
}
function undo() {
  if (!S.undo.length) return;
  S.redo.push(snapshot()); restore(S.undo.pop()); toast('已撤销');
}
function redo() {
  if (!S.redo.length) return;
  S.undo.push(snapshot()); restore(S.redo.pop()); toast('已重做');
}
function setTool(tool) {
  if (S.drag) cancelDrag();
  S.tool = tool; S.hover = null; S.polyline = null; S.guides = [];
  if (!['partial', 'trim'].includes(tool)) S.pieces.clear();
  render();
}
function screenPoint(event) {
  const box = canvas.getBoundingClientRect();
  return point(event.clientX - box.left, event.clientY - box.top);
}
const worldPoint = p => point((p.x - S.pan.x) / S.zoom, (p.y - S.pan.y) / S.zoom);
const snapped = p => S.snap ? point(Math.round(p.x / S.gridSize) * S.gridSize, Math.round(p.y / S.gridSize) * S.gridSize) : p;
function savePreferences() {
  try { localStorage.setItem(preferencesKey, JSON.stringify({ smartAlign: S.smartAlign, showCoordinates: S.showCoordinates })); } catch { /* Preferences are optional. */ }
}
function updatePointer(screen = S.pointer) {
  S.pointer = screen;
  $('pointer-position').hidden = !S.showCoordinates;
  const inside = screen && screen.x >= 0 && screen.y >= 0 && screen.x <= workspace.clientWidth && screen.y <= workspace.clientHeight;
  $('pointer-tooltip').hidden = !S.showCoordinates || !inside;
  if (!S.showCoordinates || !screen) return;
  const p = worldPoint(screen), text = 'X ' + round(p.x) + '　Y ' + round(p.y);
  $('pointer-position').textContent = text; $('pointer-tooltip').textContent = text;
  $('pointer-tooltip').style.left = Math.max(6, Math.min(screen.x + 18, workspace.clientWidth - 155)) + 'px';
  $('pointer-tooltip').style.top = Math.max(6, Math.min(screen.y + 20, workspace.clientHeight - 35)) + 'px';
}
function alignmentSetup(ids, items = S.doc.items) {
  const moving = new Set(ids);
  return {
    bounds: unionBounds(items.filter(item => moving.has(item.id))),
    targets: items.filter(item => !moving.has(item.id) && !item.hidden).map(item => ({
      id: item.id, bounds: itemBounds(item),
      rectangle: item.type === 'path' && !!recoverRectangleFill(item.fillPaths || item.paths)
    })).filter(target => target.bounds)
  };
}
function alignedMove(drag, proposed, event) {
  let delta = proposed, x = true, y = true;
  if (event.shiftKey) {
    if (Math.abs(delta.x) > Math.abs(delta.y)) { delta = point(delta.x, 0); y = false; }
    else { delta = point(0, delta.y); x = false; }
  }
  const result = computeSmartAlignment(drag.alignment.bounds, drag.alignment.targets, delta, S.zoom, { enabled: S.smartAlign && !event.altKey, x, y });
  S.guides = result.guides;
  return result.delta;
}
function constrain(start, p, square = false) {
  const dx = p.x - start.x, dy = p.y - start.y;
  if (square) { const m = Math.max(Math.abs(dx), Math.abs(dy)); return point(start.x + Math.sign(dx || 1) * m, start.y + Math.sign(dy || 1) * m); }
  const angle = Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) * Math.PI / 4, length = Math.hypot(dx, dy);
  return point(start.x + Math.cos(angle) * length, start.y + Math.sin(angle) * length);
}
function unionBounds(items) {
  const boxes = items.map(itemBounds).filter(Boolean);
  if (!boxes.length) return null;
  const x = Math.min(...boxes.map(b => b.x)), y = Math.min(...boxes.map(b => b.y));
  return { x, y, width: Math.max(...boxes.map(b => b.x + b.width)) - x, height: Math.max(...boxes.map(b => b.y + b.height)) - y };
}
function fit(page = false) {
  const box = page ? null : unionBounds(S.doc.items.filter(i => !i.hidden));
  const b = box || { x: 0, y: 0, width: S.doc.width, height: S.doc.height };
  const width = workspace.clientWidth, height = workspace.clientHeight;
  const left = 85, right = 35, top = 60, bottom = 90;
  S.zoom = Math.max(0.01, Math.min(6, (width - left - right) / Math.max(80, b.width), (height - top - bottom) / Math.max(80, b.height)));
  S.pan = point(left + (width - left - right - b.width * S.zoom) / 2 - b.x * S.zoom, top + (height - top - bottom - b.height * S.zoom) / 2 - b.y * S.zoom);
  renderView(); renderOverlay();
}
function zoomTo(zoom, anchor = point(workspace.clientWidth / 2, workspace.clientHeight / 2)) {
  const p = worldPoint(anchor); S.zoom = Math.max(0.01, Math.min(32, zoom));
  S.pan = sub(anchor, point(p.x * S.zoom, p.y * S.zoom)); renderView(); renderOverlay();
}
function renderView() {
  $('viewport').setAttribute('transform', 'translate(' + S.pan.x + ' ' + S.pan.y + ') scale(' + S.zoom + ')');
  $('zoom-value').textContent = Math.round(S.zoom * 100) + '%';
  updatePointer();
}
function renderScene() {
  $('editor-defs').innerHTML = '<pattern id="editor-grid" width="' + S.gridSize + '" height="' + S.gridSize + '" patternUnits="userSpaceOnUse"><path d="M ' + S.gridSize + ' 0 L 0 0 0 ' + S.gridSize + '" fill="none" stroke="#c8d0d9" stroke-opacity=".6" stroke-width="' + (0.5 / Math.max(0.4, S.zoom)) + '"/></pattern>' + S.doc.defs;
  $('paper').setAttribute('width', S.doc.width); $('paper').setAttribute('height', S.doc.height);
  $('paper').setAttribute('fill', S.doc.background === 'transparent' ? '#ffffff' : S.doc.background);
  $('paper-grid').setAttribute('width', S.doc.width); $('paper-grid').setAttribute('height', S.doc.height);
  $('paper-grid').style.display = S.grid ? '' : 'none';
  $('drawing').innerHTML = S.doc.items.map(i => itemMarkup(i)).join('');
  $('canvas-dimensions').textContent = S.doc.width + ' × ' + S.doc.height;
}
const overlayPath = (d, color = '#07936d', width = 2.5, dash = '') => '<path d="' + d + '" fill="none" stroke="' + color + '" stroke-width="' + width + '" vector-effect="non-scaling-stroke"' + (dash ? ' stroke-dasharray="' + dash + '"' : '') + '/>';
const dotMarkup = (p, radius = 3, color = '#069571', fill = '#ffffff') => '<circle cx="' + p.x + '" cy="' + p.y + '" r="' + (radius / S.zoom) + '" fill="' + fill + '" stroke="' + color + '" stroke-width="1.4" vector-effect="non-scaling-stroke"/>';
function selectionHandles(box) {
  return [
    ['nw', box.x, box.y], ['n', box.x + box.width / 2, box.y], ['ne', box.x + box.width, box.y],
    ['e', box.x + box.width, box.y + box.height / 2], ['se', box.x + box.width, box.y + box.height],
    ['s', box.x + box.width / 2, box.y + box.height], ['sw', box.x, box.y + box.height], ['w', box.x, box.y + box.height / 2]
  ].map(([name, x, y]) => ({ name, p: point(x, y) })).filter(handle =>
    distance(handle.p, point(box.x + box.width / 2, box.y + box.height / 2)) * S.zoom >= 12);
}
function nodesOf(item) {
  const nodes = [];
  if (item.type !== 'path') return nodes;
  item.paths.forEach((path, pi) => {
    if (!path.segments.length) return;
    nodes.push({ id: item.id, pi, si: 0, field: 'p0', p: path.segments[0].p0 });
    path.segments.forEach((s, si) => {
      if (!(path.closed && si === path.segments.length - 1)) nodes.push({ id: item.id, pi, si, field: 'p1', p: s.p1 });
      if (s.kind === 'C') {
        nodes.push({ id: item.id, pi, si, field: 'c1', p: s.c1 });
        nodes.push({ id: item.id, pi, si, field: 'c2', p: s.c2 });
      }
    });
  });
  return nodes;
}
function renderOverlay() {
  let output = '';
  for (const guide of S.guides) {
    const a = guide.axis === 'x' ? point(guide.value, guide.from) : point(guide.from, guide.value);
    const b = guide.axis === 'x' ? point(guide.value, guide.to) : point(guide.to, guide.value);
    output += overlayPath('M' + a.x + ' ' + a.y + 'L' + b.x + ' ' + b.y, '#cf4194', 1, '4 3');
  }
  if (['partial', 'trim'].includes(S.tool)) {
    if (S.intersections) {
      const counts = new Map();
      for (const part of network()) for (const p of [part.s.p0, part.s.p1]) {
        const key = Math.round(p.x * 1000) + ',' + Math.round(p.y * 1000);
        const value = counts.get(key) || { p, n: 0 }; value.n++; counts.set(key, value);
      }
      for (const { p, n } of counts.values()) if (n > 2) output += dotMarkup(p, 2.3, '#8cb6a9', '#eef8f3');
    }
    for (const part of selectedPieces()) {
      output += overlayPath(segmentD(part.s), '#07936d', 3.5);
      output += dotMarkup(part.s.p0, 3.5) + dotMarkup(part.s.p1, 3.5);
    }
    if (S.hover && !S.pieces.has(S.hover.key)) {
      for (const hover of partsFor(S.hover)) {
        output += overlayPath(segmentD(hover.s), S.tool === 'trim' ? '#dc615b' : '#16ac83', 3.5);
        output += dotMarkup(hover.s.p0, 3.5, S.tool === 'trim' ? '#dc615b' : '#16ac83') + dotMarkup(hover.s.p1, 3.5, S.tool === 'trim' ? '#dc615b' : '#16ac83');
      }
    }
  }
  const selected = selectedItems().filter(i => !i.hidden);
  if (S.tool === 'node') {
    for (const item of selected) {
      if (item.type !== 'path') continue;
      output += overlayPath(pathD(item.paths), '#08956f', 1.25);
      for (const path of item.paths) for (const seg of path.segments) if (seg.kind === 'C') {
        output += overlayPath('M' + seg.p0.x + ' ' + seg.p0.y + 'L' + seg.c1.x + ' ' + seg.c1.y + 'M' + seg.p1.x + ' ' + seg.p1.y + 'L' + seg.c2.x + ' ' + seg.c2.y, '#8bbcaf', 1);
      }
      for (const node of nodesOf(item)) {
        if (node.field.startsWith('c')) output += dotMarkup(node.p, 3.5, '#29a88a', '#e4f5ef');
        else output += '<rect x="' + (node.p.x - 3.5 / S.zoom) + '" y="' + (node.p.y - 3.5 / S.zoom) + '" width="' + 7 / S.zoom + '" height="' + 7 / S.zoom + '" fill="#ffffff" stroke="#078c69" stroke-width="1.3" vector-effect="non-scaling-stroke"/>';
      }
    }
  } else if (selected.length && !S.pieces.size) {
    const b = unionBounds(selected), padding = 3 / S.zoom;
    if (b) {
      output += '<rect x="' + (b.x - padding) + '" y="' + (b.y - padding) + '" width="' + (b.width + padding * 2) + '" height="' + (b.height + padding * 2) + '" stroke="#159a79" stroke-width="1" vector-effect="non-scaling-stroke" fill="none"/>';
      if (S.tool === 'select') for (const h of selectionHandles(b)) output += '<rect x="' + (h.p.x - 3 / S.zoom) + '" y="' + (h.p.y - 3 / S.zoom) + '" width="' + 6 / S.zoom + '" height="' + 6 / S.zoom + '" stroke="#159a79" fill="white" stroke-width="1.2" vector-effect="non-scaling-stroke"/>';
    }
  }
  if (S.drag?.type === 'marquee') {
    const a = S.drag.start, b = S.drag.current;
    output += '<rect x="' + Math.min(a.x, b.x) + '" y="' + Math.min(a.y, b.y) + '" width="' + Math.abs(a.x - b.x) + '" height="' + Math.abs(a.y - b.y) + '" fill="#07936d" fill-opacity=".07" stroke="#07936d" stroke-width="1" stroke-dasharray="4 3" vector-effect="non-scaling-stroke"/>';
  }
  if (S.drag?.type === 'draw' && S.drag.preview) output += overlayPath(pathD(S.drag.preview), '#07936d', S.style.strokeWidth * S.zoom);
  if (S.polyline) {
    const points = [...S.polyline.points, ...(S.polyline.cursor ? [S.polyline.cursor] : [])];
    output += overlayPath('M' + points.map(p => p.x + ' ' + p.y).join('L'), '#07936d', 1.5);
    for (const p of S.polyline.points) output += dotMarkup(p, 3);
  }
  $('overlay').innerHTML = output;
}
function renderLayers() {
  $('item-count').textContent = S.doc.items.length + ' 个对象';
  const partialIds = new Set(selectedPieces().map(p => p.itemId));
  $('layers').innerHTML = S.doc.items.length ? [...S.doc.items].reverse().map(item =>
    '<div class="layer' + (S.selection.has(item.id) || partialIds.has(item.id) ? ' selected' : '') + (item.hidden ? ' is-hidden' : '') + '" data-layer-id="' + item.id + '" role="button" tabindex="0" aria-label="选择 ' + escapeHTML(item.name) + '">' +
    icon(item.type === 'text' ? 'text' : item.type === 'raw' ? 'layers' : 'pen') + '<span class="layer-name">' + escapeHTML(item.name) + '</span>' +
    '<button class="icon-button' + (item.hidden ? ' is-on' : '') + '" data-layer-action="visibility" title="' + (item.hidden ? '显示' : '隐藏') + '" aria-label="' + (item.hidden ? '显示' : '隐藏') + ' ' + escapeHTML(item.name) + '">' + icon(item.hidden ? 'hidden' : 'eye') + '</button>' +
    '<button class="icon-button' + (item.locked ? ' is-on' : '') + '" data-layer-action="lock" title="' + (item.locked ? '解锁' : '锁定') + '" aria-label="' + (item.locked ? '解锁' : '锁定') + ' ' + escapeHTML(item.name) + '">' + icon(item.locked ? 'lock' : 'unlock') + '</button></div>').join('') : '<div class="empty-layer">画布准备好了<br>选一个工具开始绘制</div>';
}
function setInput(id, value) {
  if (document.activeElement !== $(id)) $(id).value = value ?? '';
}
function renderInspector() {
  const partial = selectedPieces(), selected = selectedItems();
  const count = partial.length || selected.length, local = partial.length > 0;
  $('selection-title').textContent = count ? local ? '已选局部线段' : selected.length === 1 ? selected[0].name : '已选多个对象' : ['partial', 'trim'].includes(S.tool) ? '选择一段线条' : '选择或绘制对象';
  $('selection-count').textContent = count;
  $('selection-description').textContent = local ? '已选 ' + count + ' 段边界。删除、拖动或分离这些局部；其他边界会保留。' : selected.length ? '拖动移动，使用属性调整外观。切换到节点工具可编辑路径。' : '在任意边界上点击，单独选中两个交点之间的部分。';
  $('selection-icon').innerHTML = icon(local || S.tool === 'partial' ? 'partial' : 'cursor');
  $('delete-label').textContent = local || S.tool === 'partial' ? '删除所选线段' : '删除所选对象';
  $('delete-btn').disabled = !count;
  $('extract-btn').disabled = !local; $('duplicate-btn').disabled = !selected.length;
  const target = local ? S.doc.items.find(i => i.id === partial[0].itemId) : selected[0];
  const style = target?.style || S.style;
  $('appearance-section').querySelectorAll('input,select,button').forEach(el => el.disabled = target?.type === 'raw');
  const fillPlan = selectionFillPlan(S.doc.items, S.selection, partial);
  const lineOnly = fillPlan.mode === 'line';
  for (const id of ['fill-color', 'fill-text', 'no-fill']) $(id).disabled = target?.type === 'raw' || lineOnly;
  $('fill-scope-note').hidden = !local && !lineOnly && fillPlan.mode !== 'rectangle';
  $('fill-scope-note').textContent = lineOnly ? '选框的宽度或高度为零。请再选中另一侧边界，形成有宽度和高度的区域。' : fillPlan.mode === 'rectangle' ? '选择颜色即可填满当前选框的矩形区域。色块可独立编辑，边界线会保留。' : '填充应用到线段所属的完整图形；描边仍可单独修改所选线段。';
  $('appearance-note').textContent = target?.type === 'raw' ? '保留对象 · 整体变换' : target ? local ? '应用到所选线段' : '应用到所选对象' : '新建图形';
  setInput('stroke-text', style.stroke); setInput('fill-text', style.fill);
  const toHex = value => {
    if (/^#[\da-f]{6}$/i.test(value)) return value;
    const match = value.match(/^rgb\((\d+)[, ]+\s*(\d+)[, ]+\s*(\d+)\)$/);
    return match ? '#' + match.slice(1).map(n => (+n).toString(16).padStart(2, '0')).join('') : null;
  };
  const strokeHex = toHex(style.stroke), fillHex = toHex(style.fill);
  if (strokeHex) setInput('stroke-color', strokeHex);
  if (fillHex) setInput('fill-color', fillHex);
  setInput('stroke-width', round(style.strokeWidth)); setInput('opacity', Math.round(style.opacity * 100));
  setInput('dash', style.dash); setInput('linecap', style.linecap);
  const b = local ? pathsBounds(partial.map(p => ({ segments: [p.s] }))) : unionBounds(selected);
  for (const [id, field] of [['pos-x', 'x'], ['pos-y', 'y'], ['size-w', 'width'], ['size-h', 'height']]) {
    $(id).disabled = !b; setInput(id, b ? round(b[field]) : '');
  }
  const text = selected.length === 1 && selected[0].type === 'text' ? selected[0] : null;
  $('text-fields').hidden = !text;
  if (text) { setInput('text-content', text.text); setInput('font-size', text.fontSize); }
  setInput('doc-width', S.doc.width); setInput('doc-height', S.doc.height);
  setInput('background', S.doc.background);
  $('rotate-btn').disabled = !selected.length && !local;
}
function render() {
  $('filename').value = S.doc.name;
  document.title = S.doc.name + ' · ForTheGold SVG 编辑器';
  renderView(); renderScene(); renderOverlay(); renderLayers(); renderInspector();
  document.querySelectorAll('[data-tool]').forEach(el => { el.classList.toggle('active', el.dataset.tool === S.tool); el.setAttribute('aria-pressed', String(el.dataset.tool === S.tool)); });
  document.querySelectorAll('[data-mode]').forEach(el => el.classList.toggle('active', el.dataset.mode === S.tool));
  $('tool-name').textContent = toolNames[S.tool]; $('hint-text').textContent = hints[S.tool];
  $('grid-btn').classList.toggle('active', S.grid); $('snap-btn').classList.toggle('active', S.snap);
  $('align-btn').classList.toggle('active', S.smartAlign); $('coordinates-btn').classList.toggle('active', S.showCoordinates);
  $('align-btn').setAttribute('aria-pressed', S.smartAlign); $('coordinates-btn').setAttribute('aria-pressed', S.showCoordinates);
  $('grid-btn').setAttribute('aria-pressed', S.grid); $('snap-btn').setAttribute('aria-pressed', S.snap);
  $('undo-btn').disabled = !S.undo.length; $('redo-btn').disabled = !S.redo.length;
  canvas.style.cursor = S.space || S.tool === 'hand' ? 'grab' : ['select', 'partial', 'node'].includes(S.tool) ? 'default' : 'crosshair';
  const count = S.pieces.size || S.selection.size;
  $('status').textContent = count ? '已选择 ' + count + (S.pieces.size ? ' 段线条' : ' 个对象') : S.doc.items.length + ' 个对象 · ' + toolNames[S.tool];
}

function hitPiece(p) {
  let best = null, bestDistance = Infinity;
  for (const piece of network()) {
    const item = S.doc.items.find(i => i.id === piece.itemId);
    const d = nearest(piece.s, p).distance * S.zoom;
    const tolerance = Math.max(S.tolerance, item.style.strokeWidth * S.zoom / 2 + 2);
    if (d <= tolerance && d <= bestDistance + 0.01) { best = piece; bestDistance = d; }
  }
  return best;
}
function hitObject(p) {
  for (let index = S.doc.items.length - 1; index >= 0; index--) {
    const item = S.doc.items[index];
    if (item.hidden || item.locked) continue;
    if (item.type === 'path') {
      if (item.style.stroke !== 'none' && item.paths.some(path => path.segments.some(s => nearest(s, p).distance * S.zoom <= Math.max(S.tolerance, item.style.strokeWidth * S.zoom / 2 + 2)))) return item;
      if (item.style.fill !== 'none' && hitContext.isPointInPath(new Path2D(pathD(item.fillPaths || item.paths)), p.x, p.y, item.style.fillRule || 'nonzero')) return item;
    } else {
      const b = itemBounds(item);
      if (b && p.x >= b.x && p.x <= b.x + b.width && p.y >= b.y && p.y <= b.y + b.height) return item;
    }
  }
  return null;
}
function partsFor(piece) {
  const all = network(), result = new Map();
  for (const part of connectedRun(piece, all)) {
    const group = S.overlap ? coincidentPieces(part, all) : [part];
    for (const other of group) for (const connected of connectedRun(other, all)) result.set(connected.key, connected);
  }
  return [...result.values()];
}
function deleteParts(parts) {
  const grouped = new Map();
  for (const p of parts) { if (!grouped.has(p.itemId)) grouped.set(p.itemId, []); grouped.get(p.itemId).push(p); }
  S.doc.items = S.doc.items.map(item => grouped.has(item.id) ? removePieces(item, grouped.get(item.id)) : item).filter(item => item.type !== 'path' || item.paths.length || (item.fillPaths && item.style.fill !== 'none'));
  S.network = null;
}
function deleteSelection() {
  if (!S.pieces.size && !S.selection.size) return;
  const parts = selectedPieces(), local = parts.length > 0;
  mutate(() => {
    if (local) deleteParts(parts);
    else S.doc.items = S.doc.items.filter(i => !S.selection.has(i.id) || i.locked);
    clearSelection();
  }, local ? '已删除所选边界 · Ctrl+Z 撤销' : '已删除对象');
}
function extractParts(parts = selectedPieces()) {
  if (!parts.length) return [];
  const originals = new Map(S.doc.items.map(i => [i.id, i]));
  const created = [];
  for (const part of parts) {
    const source = originals.get(part.itemId);
    created.push({ id: uid(), type: 'path', name: source.name + ' · 局部', style: { ...source.style, fill: 'none' }, hidden: false, locked: false,
      paths: [{ start: { ...part.s.p0 }, segments: [clone(part.s)], closed: false }] });
  }
  deleteParts(parts); S.doc.items.push(...created);
  S.pieces.clear(); S.selection = new Set(created.map(i => i.id)); S.tool = 'select'; S.hover = null;
  return created;
}
function duplicate() {
  if (!S.selection.size && !S.pieces.size) return;
  mutate(() => {
    if (S.pieces.size) extractParts();
    const items = selectedItems().map(item => {
      const copy = clone(item); copy.id = uid(); copy.name += ' 副本'; copy.locked = false;
      return applyMatrix(copy, new DOMMatrix().translate(15, 15));
    });
    S.doc.items.push(...items); S.selection = new Set(items.map(i => i.id));
  }, '已复制对象');
}
function selectLayer(id, shift = false) {
  const item = S.doc.items.find(i => i.id === id);
  if (!item || item.locked) return;
  if (S.tool !== 'node') S.tool = 'select';
  S.pieces.clear();
  if (!shift) S.selection.clear();
  if (shift && S.selection.has(id)) S.selection.delete(id); else S.selection.add(id);
  render();
}
function styleChange(key, value, coalesceKey = null) {
  const hasSelection = S.pieces.size || S.selection.size;
  if (!hasSelection) { S.style[key] = value; renderInspector(); return; }
  const fillPlan = key === 'fill' ? selectionFillPlan(S.doc.items, S.selection, selectedPieces()) : null;
  const fillRectangle = fillPlan?.mode === 'rectangle' && value !== 'none';
  mutate(() => {
    if (fillRectangle) {
      const region = insertSelectionFill(S.doc.items, fillPlan, value, uid());
      clearSelection(); S.selection.add(region.id); S.tool = 'select';
      S.style[key] = value;
      return;
    }
    if (S.pieces.size && key !== 'fill') extractParts();
    const targets = appearanceTargets(S.doc.items, S.selection, selectedPieces(), key);
    for (const item of targets) applyItemAppearance(item, key, value);
    S.style[key] = value;
  }, fillRectangle ? '已填充选框矩形，色块可独立编辑' : null, coalesceKey);
}
function addPath(paths, name) {
  const item = { id: uid(), type: 'path', name, paths, style: clone(S.style), locked: false, hidden: false };
  S.doc.items.push(item); clearSelection(); S.selection.add(item.id); return item;
}
function finishPolyline(closed = false) {
  const draft = S.polyline;
  if (!draft || draft.points.length < 2) { S.polyline = null; renderOverlay(); return; }
  const segments = draft.points.slice(1).map((p, i) => line(draft.points[i], p));
  if (closed) segments.push(line(draft.points.at(-1), draft.points[0]));
  mutate(() => {
    addPath([{ start: { ...draft.points[0] }, segments, closed }], '路径 ' + (S.doc.items.length + 1));
    S.polyline = null;
  });
}
function moveNode(node, p) {
  const item = S.doc.items.find(i => i.id === node.id), path = item.paths[node.pi], s = path.segments[node.si];
  if (node.field.startsWith('c')) { s[node.field] = { ...p }; return; }
  const old = { ...s[node.field] }, delta = sub(p, old);
  const moveEndpoint = (segment, field, control) => {
    segment[field] = { ...p };
    if (segment.kind === 'C') segment[control] = add(segment[control], delta);
  };
  if (node.field === 'p0') {
    moveEndpoint(s, 'p0', 'c1'); path.start = { ...p };
    if (path.closed) moveEndpoint(path.segments.at(-1), 'p1', 'c2');
  } else {
    moveEndpoint(s, 'p1', 'c2');
    if (node.si + 1 < path.segments.length) moveEndpoint(path.segments[node.si + 1], 'p0', 'c1');
    else if (path.closed) { moveEndpoint(path.segments[0], 'p0', 'c1'); path.start = { ...p }; }
  }
}
function cancelDrag() {
  if (S.drag?.before) S.doc = JSON.parse(S.drag.before);
  S.drag = null; S.network = null; S.hover = null; S.guides = [];
  render();
}

canvas.addEventListener('pointerdown', event => {
  if (event.button > 1) return;
  canvas.focus(); event.preventDefault(); canvas.setPointerCapture(event.pointerId);
  const screen = screenPoint(event), p = worldPoint(screen), snap = snapped(p);
  updatePointer(screen); S.guides = [];
  if (event.button === 1 || S.space || S.tool === 'hand') {
    S.drag = { type: 'pan', screen, pan: { ...S.pan } }; canvas.style.cursor = 'grabbing'; return;
  }
  if (S.tool === 'polyline') {
    if (!S.polyline) S.polyline = { points: [snap], cursor: snap };
    else if (S.polyline.points.length > 2 && distance(p, S.polyline.points[0]) * S.zoom < 9) finishPolyline(true);
    else {
      const previous = S.polyline.points.at(-1), next = event.shiftKey ? constrain(previous, snap) : snap;
      if (distance(previous, next) > 0.1) S.polyline.points.push(next);
    }
    renderOverlay(); return;
  }
  if (S.tool === 'text') {
    S.textPoint = snap; $('new-text').value = ''; $('text-dialog').showModal(); $('new-text').focus(); return;
  }
  if (['line', 'rect', 'ellipse', 'pencil'].includes(S.tool)) {
    S.drag = { type: 'draw', start: snap, current: snap, points: [snap], preview: null }; return;
  }
  if (S.tool === 'node') {
    let best = null, dd = 9 / S.zoom;
    for (const item of selectedItems()) for (const node of nodesOf(item)) {
      const d = distance(node.p, p); if (d < dd) { best = node; dd = d; }
    }
    if (best) { S.drag = { type: 'node', node: clone(best), before: snapshot(), start: p }; return; }
  }
  if (S.tool === 'select' && S.selection.size) {
    const b = unionBounds(selectedItems());
    const handle = b && selectionHandles(b).find(h => distance(h.p, p) * S.zoom < 7);
    if (handle) { S.drag = { type: 'scale', handle: handle.name, box: b, before: snapshot(), start: p }; return; }
  }
  if (['partial', 'trim'].includes(S.tool)) {
    const part = hitPiece(p);
    if (part) {
      const parts = partsFor(part);
      if (S.tool === 'trim') {
        mutate(() => { deleteParts(parts); clearSelection(); }, '已擦除局部边界'); return;
      }
      S.selection.clear();
      if (event.shiftKey) {
        const remove = parts.every(i => S.pieces.has(i.key));
        for (const i of parts) { if (remove) S.pieces.delete(i.key); else S.pieces.add(i.key); }
      } else if (!S.pieces.has(part.key)) { S.pieces = new Set(parts.map(i => i.key)); }
      S.drag = { type: 'partial', start: snap, screen, before: snapshot(), parts: clone(selectedPieces()), started: false };
      render(); return;
    }
  } else {
    const item = hitObject(p);
    if (item) {
      S.pieces.clear();
      if (event.shiftKey) { if (S.selection.has(item.id)) S.selection.delete(item.id); else S.selection.add(item.id); }
      else if (!S.selection.has(item.id)) S.selection = new Set([item.id]);
      if (S.tool === 'select') S.drag = { type: 'move', start: snap, screen, before: snapshot(), ids: [...S.selection], started: false, alignment: alignmentSetup([...S.selection]) };
      render(); return;
    }
  }
  if (!event.shiftKey) clearSelection();
  S.drag = { type: 'marquee', start: p, current: p, shift: event.shiftKey };
  render();
});
canvas.addEventListener('pointermove', event => {
  const screen = screenPoint(event), p = worldPoint(screen), snap = snapped(p);
  updatePointer(screen);
  if (S.polyline) { S.polyline.cursor = event.shiftKey ? constrain(S.polyline.points.at(-1), snap) : snap; renderOverlay(); return; }
  const drag = S.drag;
  if (!drag) {
    if (['partial', 'trim'].includes(S.tool)) {
      const hit = hitPiece(p);
      if (hit?.key !== S.hover?.key) { S.hover = hit; renderOverlay(); }
      canvas.style.cursor = hit ? S.tool === 'trim' ? 'crosshair' : 'pointer' : 'default';
    }
    return;
  }
  if (drag.type === 'pan') { S.pan = add(drag.pan, sub(screen, drag.screen)); renderView(); return; }
  if (drag.type === 'marquee') { drag.current = p; renderOverlay(); return; }
  if (drag.type === 'draw') {
    const current = event.shiftKey ? constrain(drag.start, snap, ['rect', 'ellipse'].includes(S.tool)) : snap;
    drag.current = current;
    const x = Math.min(current.x, drag.start.x), y = Math.min(current.y, drag.start.y), w = Math.abs(current.x - drag.start.x), h = Math.abs(current.y - drag.start.y);
    if (S.tool === 'line') drag.preview = [{ start: drag.start, segments: [line(drag.start, current)], closed: false }];
    if (S.tool === 'rect') drag.preview = rectangle(x, y, w, h);
    if (S.tool === 'ellipse' && w > 0 && h > 0) drag.preview = ellipse(x + w / 2, y + h / 2, w / 2, h / 2);
    if (S.tool === 'pencil' && distance(current, drag.points.at(-1)) * S.zoom > 2) {
      drag.points.push(current); drag.preview = [{ start: drag.points[0], segments: drag.points.slice(1).map((p, i) => line(drag.points[i], p)), closed: false }];
    }
    renderOverlay(); return;
  }
  if (drag.type === 'partial') {
    if (!drag.started && distance(screen, drag.screen) > 4) {
      drag.started = true; extractParts(drag.parts); drag.base = clone(S.doc.items); drag.ids = [...S.selection]; drag.alignment = alignmentSetup(drag.ids);
    }
    if (!drag.started) return;
    const delta = alignedMove(drag, sub(snap, drag.start), event), matrix = new DOMMatrix().translate(delta.x, delta.y);
    S.doc.items = clone(drag.base).map(i => drag.ids.includes(i.id) ? applyMatrix(i, matrix) : i);
    renderScene(); renderOverlay(); renderInspector(); return;
  }
  if (drag.type === 'move') {
    if (!drag.started && distance(screen, drag.screen) < 3) return;
    drag.started = true;
    const delta = alignedMove(drag, sub(snap, drag.start), event);
    const matrix = new DOMMatrix().translate(delta.x, delta.y);
    S.doc.items = JSON.parse(drag.before).items.map(item => drag.ids.includes(item.id) && !item.locked ? applyMatrix(item, matrix) : item);
  }
  if (drag.type === 'node') {
    S.doc = JSON.parse(drag.before);
    moveNode(drag.node, snap);
  }
  if (drag.type === 'scale') {
    const b = drag.box, name = drag.handle;
    const anchor = point(name.includes('w') ? b.x + b.width : name.includes('e') ? b.x : b.x + b.width / 2, name.includes('n') ? b.y + b.height : name.includes('s') ? b.y : b.y + b.height / 2);
    let sx = /[we]/.test(name) && b.width > 1e-7 ? (snap.x - anchor.x) / (drag.start.x - anchor.x) : 1;
    let sy = /[ns]/.test(name) && b.height > 1e-7 ? (snap.y - anchor.y) / (drag.start.y - anchor.y) : 1;
    if (event.shiftKey) { const v = Math.abs(sx - 1) > Math.abs(sy - 1) ? sx : sy; sx = v; sy = v; }
    sx = Math.abs(sx) < 0.001 ? 0.001 : sx; sy = Math.abs(sy) < 0.001 ? 0.001 : sy;
    const matrix = new DOMMatrix().translate(anchor.x, anchor.y).scale(sx, sy).translate(-anchor.x, -anchor.y);
    S.doc.items = JSON.parse(drag.before).items.map(item => S.selection.has(item.id) && !item.locked ? applyMatrix(item, matrix) : item);
  }
  renderScene(); renderOverlay(); renderInspector();
});
canvas.addEventListener('pointerup', event => {
  const drag = S.drag;
  if (!drag) return;
  S.drag = null; S.guides = [];
  if (drag.type === 'draw') {
    if (drag.preview && distance(drag.start, drag.current) * S.zoom > 2 || S.tool === 'pencil' && drag.points.length > 2) {
      mutate(() => addPath(drag.preview, toolNames[S.tool] + ' ' + (S.doc.items.length + 1)));
    }
  } else if (drag.type === 'marquee') {
    const a = drag.start, b = drag.current, minX = Math.min(a.x, b.x), maxX = Math.max(a.x, b.x), minY = Math.min(a.y, b.y), maxY = Math.max(a.y, b.y);
    const inside = p => p.x >= minX && p.x <= maxX && p.y >= minY && p.y <= maxY;
    if (distance(a, b) * S.zoom > 3) {
      if (['partial', 'trim'].includes(S.tool)) {
        for (const part of network()) if ([0, 0.25, 0.5, 0.75, 1].every(t => inside(at(part.s, t)))) {
          for (const duplicate of partsFor(part)) S.pieces.add(duplicate.key);
        }
      } else for (const item of S.doc.items) {
        if (item.hidden || item.locked) continue;
        const box = itemBounds(item);
        if (box && inside(point(box.x, box.y)) && inside(point(box.x + box.width, box.y + box.height))) S.selection.add(item.id);
      }
    }
  } else if (drag.before) remember(drag.before);
  render();
  try { canvas.releasePointerCapture(event.pointerId); } catch { /* capture may already have been released */ }
});
canvas.addEventListener('pointercancel', cancelDrag);
canvas.addEventListener('lostpointercapture', () => { if (S.drag) cancelDrag(); });
canvas.addEventListener('pointerleave', () => { updatePointer(null); if (!S.drag) { S.hover = null; renderOverlay(); } });
canvas.addEventListener('wheel', event => {
  event.preventDefault();
  if (event.shiftKey && !event.ctrlKey) { S.pan.x -= event.deltaY; S.pan.y -= event.deltaX; renderView(); }
  else zoomTo(S.zoom * Math.exp(-event.deltaY * 0.0015), screenPoint(event));
}, { passive: false });
canvas.addEventListener('dblclick', event => {
  if (S.tool === 'polyline') { finishPolyline(); return; }
  const p = worldPoint(screenPoint(event)), item = hitObject(p);
  if (!item || item.type !== 'path') return;
  if (S.tool !== 'node') { S.tool = 'node'; S.selection = new Set([item.id]); S.pieces.clear(); render(); return; }
  let best = null, d = S.tolerance / S.zoom;
  item.paths.forEach((path, pi) => path.segments.forEach((s, si) => {
    const found = nearest(s, p);
    if (found.distance < d) { best = { pi, si, s }; d = found.distance; }
  }));
  if (best?.s.kind === 'L') mutate(() => {
    const s = best.s;
    item.paths[best.pi].segments[best.si] = cubic(s.p0, at(s, 1 / 3), at(s, 2 / 3), s.p1);
  }, '已转为贝塞尔曲线，可拖动控制柄弯曲');
});

async function loadDocument(source, name, isProject = false, recordHistory = true) {
  try {
    let result;
    if (isProject) {
      const project = validateProject(JSON.parse(source));
      result = { doc: project, warnings: [] };
    } else result = await importSVG(source, name);
    const repaired = result.doc.items.filter(item => repairLegacyFill(item)).length;
    if (repaired) result.warnings.push('已恢复 ' + repaired + ' 个矩形的完整填充轮廓');
    const before = snapshot();
    S.doc = result.doc; clearSelection(); S.network = null; S.polyline = null;
    if (recordHistory) remember(before); else { S.undo.length = 0; S.redo.length = 0; }
    render(); fit(); autoSave();
    toast(result.warnings.length ? result.warnings.join('；') : '已打开 ' + S.doc.name);
    return true;
  } catch (error) { toast('打开失败：' + error.message); return false; }
}
async function loadExample(recordHistory = true) {
  try {
    const response = await fetch('./examples/Map.svg');
    if (!response.ok) throw new Error('示例文件不可用');
    await loadDocument(await response.text(), 'Map.svg', false, recordHistory);
  } catch (error) { toast(error.message + '，请通过“打开 SVG”导入文件。'); }
}
function saveProject() {
  const name = S.doc.name.replace(/\.(svg|ftgsvg|json)$/i, '') + '.ftgsvg';
  downloadFile(JSON.stringify(S.doc, null, 2), name, 'application/json'); toast('项目文件已导出');
}
function saveSVG() {
  downloadFile(exportSVG(S.doc), S.doc.name.replace(/\.(svg|ftgsvg|json)$/i, '') + '.svg', 'image/svg+xml');
  toast('SVG 已导出，不包含辅助网格与选择标记');
}
async function savePNG() {
  if (S.doc.width * S.doc.height > 40000000) { toast('画布过大，请缩小到 4000 万像素以内再导出 PNG。'); return; }
  try {
    const url = URL.createObjectURL(new Blob([exportSVG(S.doc)], { type: 'image/svg+xml' }));
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = url; });
    const output = document.createElement('canvas'); output.width = Math.ceil(S.doc.width); output.height = Math.ceil(S.doc.height);
    output.getContext('2d').drawImage(img, 0, 0, output.width, output.height);
    URL.revokeObjectURL(url);
    const blob = await new Promise(resolve => output.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('没有生成图像');
    downloadFile(blob, S.doc.name.replace(/\.(svg|ftgsvg|json)$/i, '') + '.png', 'image/png'); toast('PNG 已导出');
  } catch { toast('PNG 导出失败，请先导出 SVG。'); }
}
function reorder(direction) {
  if (!S.selection.size) return;
  mutate(() => {
    const items = S.doc.items;
    if (direction > 0) {
      for (let i = items.length - 2; i >= 0; i--) if (S.selection.has(items[i].id) && !S.selection.has(items[i + 1].id)) [items[i], items[i + 1]] = [items[i + 1], items[i]];
    } else for (let i = 1; i < items.length; i++) if (S.selection.has(items[i].id) && !S.selection.has(items[i - 1].id)) [items[i], items[i - 1]] = [items[i - 1], items[i]];
  });
}
function transformSelection(field, value) {
  if (!Number.isFinite(value)) return;
  mutate(() => {
    if (S.pieces.size) extractParts();
    const items = selectedItems(), b = unionBounds(items);
    if (!b) return;
    let matrix;
    if (field === 'x') matrix = new DOMMatrix().translate(value - b.x, 0);
    if (field === 'y') matrix = new DOMMatrix().translate(0, value - b.y);
    if (field === 'width' || field === 'height') {
      if (value <= 0 || b[field] < 1e-7) return;
      const sx = field === 'width' ? value / b.width : 1, sy = field === 'height' ? value / b.height : 1;
      matrix = new DOMMatrix().translate(b.x, b.y).scale(sx, sy).translate(-b.x, -b.y);
    }
    if (matrix) items.filter(i => !i.locked).forEach(i => applyMatrix(i, matrix));
  });
}
function rotateSelection() {
  mutate(() => {
    if (S.pieces.size) extractParts();
    const items = selectedItems(), b = unionBounds(items);
    if (!b) return;
    // Native text is converted to a preserved SVG object so rotation stays exact.
    for (const item of items) if (item.type === 'text') {
      const markup = itemMarkup(item, true), box = itemBounds(item);
      Object.assign(item, { type: 'raw', markup, matrix: [1, 0, 0, 1, 0, 0], box });
    }
    const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
    const matrix = new DOMMatrix().translate(cx, cy).rotate(90).translate(-cx, -cy);
    items.filter(i => !i.locked).forEach(i => applyMatrix(i, matrix));
  });
}

document.querySelectorAll('[data-tool]').forEach(el => el.addEventListener('click', () => setTool(el.dataset.tool)));
document.querySelectorAll('[data-mode]').forEach(el => el.addEventListener('click', () => setTool(el.dataset.mode)));
document.querySelectorAll('[data-close-dialog]').forEach(el => el.addEventListener('click', () => $(el.dataset.closeDialog).close()));
$('undo-btn').onclick = undo; $('redo-btn').onclick = redo;
$('delete-btn').onclick = deleteSelection;
$('extract-btn').onclick = () => mutate(() => extractParts(), '线段已分离为独立对象');
$('duplicate-btn').onclick = duplicate;
$('grid-btn').onclick = () => { S.grid = !S.grid; render(); };
$('snap-btn').onclick = () => { S.snap = !S.snap; render(); };
$('align-btn').onclick = () => { S.smartAlign = !S.smartAlign; S.guides = []; savePreferences(); render(); };
$('coordinates-btn').onclick = () => { S.showCoordinates = !S.showCoordinates; savePreferences(); render(); };
$('grid-size').onchange = event => { S.gridSize = Math.max(1, Math.min(200, Number(event.target.value) || 10)); renderScene(); };
$('overlap-check').onchange = event => {
  S.overlap = event.target.checked;
  if (S.overlap) { for (const p of selectedPieces()) for (const other of partsFor(p)) S.pieces.add(other.key); }
  render();
};
$('intersections-check').onchange = event => { S.intersections = event.target.checked; renderOverlay(); };
$('hit-tolerance').oninput = event => { S.tolerance = Number(event.target.value); $('tolerance-value').textContent = S.tolerance + ' px'; };
$('zoom-in').onclick = () => zoomTo(S.zoom * 1.25);
$('zoom-out').onclick = () => zoomTo(S.zoom / 1.25);
$('zoom-value').onclick = () => zoomTo(1);
$('fit-btn').onclick = () => fit();
$('help-btn').onclick = $('demo-btn').onclick = () => $('help-dialog').showModal();
$('dismiss-hint').onclick = () => $('canvas-hint').hidden = true;
$('up-btn').onclick = () => reorder(1); $('down-btn').onclick = () => reorder(-1);
$('rotate-btn').onclick = rotateSelection;
$('open-btn').onclick = () => $('file-input').click();
$('example-btn').onclick = () => loadExample();
$('file-input').onchange = async event => {
  const file = event.target.files[0];
  if (file) await loadDocument(await file.text(), file.name, !file.name.toLowerCase().endsWith('.svg'));
  event.target.value = '';
};
$('filename').onchange = event => mutate(() => S.doc.name = event.target.value.trim() || '未命名.svg');
$('export-btn').onclick = saveSVG; $('save-btn').onclick = saveProject; $('png-btn').onclick = savePNG;
$('new-btn').onclick = () => $('new-dialog').showModal();
$('confirm-new').onclick = () => {
  const width = Number($('new-width').value), height = Number($('new-height').value);
  if (![width, height].every(n => n >= 1 && n <= 100000)) { toast('尺寸须在 1 至 100000 之间'); return; }
  mutate(() => { S.doc = { version: 1, name: '未命名.svg', width, height, background: 'transparent', defs: '', items: [] }; clearSelection(); S.tool = 'select'; });
  $('new-dialog').close(); fit(true);
};
$('confirm-text').onclick = () => {
  const text = $('new-text').value.trim();
  if (!text) return;
  mutate(() => {
    const item = { id: uid(), type: 'text', name: text.slice(0, 15), text, x: S.textPoint.x, y: S.textPoint.y, fontSize: 24, fontFamily: 'Arial, Microsoft YaHei, sans-serif', style: { ...clone(S.style), stroke: 'none', fill: S.style.fill === 'none' ? S.style.stroke === 'none' ? '#252b37' : S.style.stroke : S.style.fill }, locked: false, hidden: false };
    S.doc.items.push(item); clearSelection(); S.selection.add(item.id); S.tool = 'select';
  });
  $('text-dialog').close();
};
$('new-text').onkeydown = event => { if (event.key === 'Enter') $('confirm-text').click(); };
$('text-content').onchange = event => mutate(() => { for (const item of selectedItems()) if (item.type === 'text') { item.text = event.target.value; item.name = item.text.slice(0, 15); } });
$('font-size').onchange = event => {
  const n = Number(event.target.value);
  if (n > 0 && n <= 500) mutate(() => { for (const item of selectedItems()) if (item.type === 'text') item.fontSize = n; });
};
for (const [id, key] of [['stroke-color', 'stroke'], ['fill-color', 'fill'], ['stroke-text', 'stroke'], ['fill-text', 'fill']]) {
  const updatePaint = event => {
  const value = event.target.value.trim();
  if (value !== 'none' && !CSS.supports('color', value) && !/^url\(#[^)]{1,200}\)$/.test(value)) { toast('请输入有效颜色，例如 #252b37 或 none'); renderInspector(); return; }
    styleChange(key, value, event.target.type === 'color' ? id : null);
  };
  $(id).onchange = event => { updatePaint(event); paintHistory = null; };
  if ($(id).type === 'color') {
    $(id).oninput = updatePaint;
    $(id).onblur = () => { paintHistory = null; };
    $(id).onclick = event => {
      paintHistory = null;
      // The color input retains the last color while the paint is "none".
      // Clicking that swatch must reactivate it even if the picker value
      // doesn't change and the browser emits no input/change event.
      if ($(key + '-text').value === 'none') updatePaint(event);
    };
  }
}
$('no-fill').onclick = () => styleChange('fill', 'none'); $('no-stroke').onclick = () => styleChange('stroke', 'none');
$('stroke-width').onchange = event => styleChange('strokeWidth', Math.max(0, Math.min(200, Number(event.target.value) || 0)));
$('opacity').onchange = event => styleChange('opacity', Math.max(0, Math.min(1, Number(event.target.value) / 100)));
$('dash').onchange = event => styleChange('dash', event.target.value);
$('linecap').onchange = event => styleChange('linecap', event.target.value);
for (const [id, field] of [['pos-x', 'x'], ['pos-y', 'y'], ['size-w', 'width'], ['size-h', 'height']]) $(id).onchange = event => transformSelection(field, Number(event.target.value));
for (const [id, field] of [['doc-width', 'width'], ['doc-height', 'height']]) $(id).onchange = event => {
  const n = Number(event.target.value);
  if (n >= 1 && n <= 100000) mutate(() => S.doc[field] = n); else { toast('尺寸须在 1 至 100000 之间'); renderInspector(); }
};
$('background').onchange = event => mutate(() => S.doc.background = event.target.value);
$('layers').addEventListener('click', event => {
  const row = event.target.closest('[data-layer-id]');
  if (!row) return;
  const id = row.dataset.layerId, action = event.target.closest('[data-layer-action]')?.dataset.layerAction;
  if (action) mutate(() => {
    const item = S.doc.items.find(i => i.id === id);
    if (action === 'visibility') item.hidden = !item.hidden; else item.locked = !item.locked;
    if (item.hidden || item.locked) { S.selection.delete(id); S.pieces.clear(); }
  });
  else selectLayer(id, event.shiftKey);
});
$('layers').addEventListener('keydown', event => {
  if (event.key === 'Enter' || event.key === ' ') { const row = event.target.closest('[data-layer-id]'); if (row && !event.target.closest('button')) { event.preventDefault(); selectLayer(row.dataset.layerId, event.shiftKey); } }
});
let dragDepth = 0;
workspace.addEventListener('dragenter', event => { if (event.dataTransfer.types.includes('Files')) { event.preventDefault(); dragDepth++; $('dropzone').classList.add('visible'); } });
workspace.addEventListener('dragover', event => event.preventDefault());
workspace.addEventListener('dragleave', () => { if (--dragDepth <= 0) $('dropzone').classList.remove('visible'); });
workspace.addEventListener('drop', async event => {
  event.preventDefault(); dragDepth = 0; $('dropzone').classList.remove('visible');
  const file = event.dataTransfer.files[0];
  if (file) await loadDocument(await file.text(), file.name, !file.name.toLowerCase().endsWith('.svg'));
});

document.addEventListener('keydown', event => {
  const ctrl = event.ctrlKey || event.metaKey, key = event.key.toLowerCase();
  if (ctrl && key === 's' && !document.querySelector('dialog[open]')) { event.preventDefault(); event.shiftKey ? saveSVG() : saveProject(); return; }
  if (event.target.closest('input,textarea,select') || document.querySelector('dialog[open]')) return;
  if (ctrl && key === 'z') { event.preventDefault(); event.shiftKey ? redo() : undo(); return; }
  if (ctrl && key === 'y') { event.preventDefault(); redo(); return; }
  if (ctrl && key === 's') { event.preventDefault(); event.shiftKey ? saveSVG() : saveProject(); return; }
  if (ctrl && key === 'o') { event.preventDefault(); $('file-input').click(); return; }
  if (ctrl && key === 'a') {
    event.preventDefault(); clearSelection();
    if (['partial', 'trim'].includes(S.tool)) S.pieces = new Set(network().map(p => p.key));
    else S.selection = new Set(S.doc.items.filter(i => !i.hidden && !i.locked).map(i => i.id));
    render(); return;
  }
  if (ctrl && key === 'd') { event.preventDefault(); duplicate(); return; }
  if (ctrl && (key === 'c' || key === 'x')) {
    event.preventDefault();
    if (S.pieces.size) {
      S.clipboard = selectedPieces().map(p => ({ id: uid(), type: 'path', name: '局部副本', paths: [{ start: clone(p.s.p0), segments: [clone(p.s)], closed: false }], style: { ...clone(S.doc.items.find(i => i.id === p.itemId).style), fill: 'none' }, locked: false, hidden: false }));
    } else S.clipboard = clone(selectedItems());
    if (key === 'x') deleteSelection(); else if (S.clipboard.length) toast('已复制到编辑器剪贴板');
    return;
  }
  if (ctrl && key === 'v' && S.clipboard?.length) {
    event.preventDefault(); mutate(() => {
      const copies = clone(S.clipboard).map(i => { i.id = uid(); i.locked = false; return applyMatrix(i, new DOMMatrix().translate(15, 15)); });
      S.doc.items.push(...copies); clearSelection(); S.selection = new Set(copies.map(i => i.id)); S.tool = 'select';
    }); return;
  }
  if (event.key === 'Delete' || event.key === 'Backspace') { event.preventDefault(); deleteSelection(); return; }
  if (event.key === 'Escape') { if (S.drag) cancelDrag(); S.polyline = null; clearSelection(); render(); return; }
  if (event.key === 'Enter' && S.polyline) { event.preventDefault(); finishPolyline(); return; }
  if (event.code === 'Space') { event.preventDefault(); S.space = true; canvas.style.cursor = 'grab'; return; }
  if (event.key.startsWith('Arrow') && (S.selection.size || S.pieces.size)) {
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    mutate(() => {
      if (S.pieces.size) extractParts();
      const matrix = new DOMMatrix().translate(event.key === 'ArrowRight' ? step : event.key === 'ArrowLeft' ? -step : 0, event.key === 'ArrowDown' ? step : event.key === 'ArrowUp' ? -step : 0);
      selectedItems().filter(i => !i.locked).forEach(i => applyMatrix(i, matrix));
    }); return;
  }
  if (ctrl || event.altKey) return;
  const shortcuts = { v: 'select', a: 'partial', n: 'node', l: 'line', p: 'polyline', r: 'rect', o: 'ellipse', b: 'pencil', t: 'text', e: 'trim', h: 'hand' };
  if (shortcuts[key]) { event.preventDefault(); setTool(shortcuts[key]); }
  else if (key === 'f') { event.preventDefault(); fit(event.shiftKey); }
  else if (key === 'g') { event.preventDefault(); if (event.shiftKey) S.snap = !S.snap; else S.grid = !S.grid; render(); }
  else if (key === '=' || key === '+') zoomTo(S.zoom * 1.25);
  else if (key === '-') zoomTo(S.zoom / 1.25);
  else if (key === '?') $('help-dialog').showModal();
});
document.addEventListener('keyup', event => { if (event.code === 'Space') { S.space = false; canvas.style.cursor = S.tool === 'hand' ? 'grab' : 'default'; } });
window.addEventListener('blur', () => { S.space = false; if (S.drag) cancelDrag(); });
new ResizeObserver(() => { renderView(); renderOverlay(); }).observe(workspace);
// Read-only diagnostics are useful for inspecting a running local editor.
Object.defineProperty(window, 'svgEditorState', { get: () => clone({ doc: S.doc, tool: S.tool, selectedIds: [...S.selection], selectedPieces: selectedPieces(), pieces: network(), zoom: S.zoom, pan: S.pan, undoCount: S.undo.length }) });

render();
try {
  const cached = localStorage.getItem(storageKey);
  if (!cached || !await loadDocument(cached, '恢复的项目.ftgsvg', true, false)) await loadExample(false);
} catch { await loadExample(false); }
