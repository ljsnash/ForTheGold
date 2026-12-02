import { parsePath, rectangle, ellipse, transformPaths, pathD, point, pathsBounds, clone } from './geometry.js';

const NS = 'http://www.w3.org/2000/svg';
export const uid = () => 's' + crypto.randomUUID().replaceAll('-', '').slice(0, 12);
export const defaultStyle = () => ({ stroke: '#252b37', fill: 'none', strokeWidth: 1.5, opacity: 1, linecap: 'round', linejoin: 'round', dash: '', fillRule: 'nonzero' });
const esc = value => String(value).replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
const numeric = (el, name, fallback = 0) => {
  if (!el.hasAttribute(name)) return fallback;
  const animated = el[name]?.baseVal;
  if (animated && typeof animated.value === 'number' && Number.isFinite(animated.value)) return animated.value;
  const value = Number.parseFloat(el.getAttribute(name));
  return Number.isFinite(value) ? value : fallback;
};
const cleanURLs = value => value.replace(/url\s*\(\s*(['"]?)(.*?)\1\s*\)/gi, (whole, quote, target) => target.trim().startsWith('#') ? 'url(' + target.trim() + ')' : 'none');
export function styleAttrs(style, { stroke, fill } = {}) {
  return 'stroke="' + esc(stroke ?? style.stroke) + '" fill="' + esc(fill ?? style.fill) + '" stroke-width="' + style.strokeWidth +
    '" opacity="' + style.opacity + '" stroke-linecap="' + esc(style.linecap) + '" stroke-linejoin="' + esc(style.linejoin) +
    '" fill-rule="' + esc(style.fillRule || 'nonzero') + '" stroke-dasharray="' + esc(style.dash || 'none') + '"' +
    ' stroke-opacity="' + (style.strokeOpacity ?? 1) + '" fill-opacity="' + (style.fillOpacity ?? 1) + '"' +
    (style.vectorEffect ? ' vector-effect="' + esc(style.vectorEffect) + '"' : '');
}
export function itemMarkup(item, exportMode = false) {
  if (item.hidden && exportMode) return '';
  const meta = exportMode ? '' : ' data-item-id="' + item.id + '"';
  if (item.type === 'path') {
    const fill = item.fillPaths ? '<path d="' + pathD(item.fillPaths) + '" ' + styleAttrs(item.style, { stroke: 'none' }) + '/>' : '';
    return '<g' + meta + (item.hidden ? ' display="none"' : '') + '>' + fill +
      '<path d="' + pathD(item.paths) + '" ' + styleAttrs(item.style, item.fillPaths ? { fill: 'none' } : {}) + '/></g>';
  }
  if (item.type === 'text') return '<text' + meta + ' x="' + item.x + '" y="' + item.y + '" font-family="' + esc(item.fontFamily || 'Arial, Microsoft YaHei, sans-serif') +
    '" font-size="' + item.fontSize + '" ' + styleAttrs(item.style) + (item.hidden ? ' display="none"' : '') + '>' + esc(item.text) + '</text>';
  return '<g' + meta + ' transform="matrix(' + item.matrix.join(' ') + ')"' + (item.hidden ? ' display="none"' : '') + '>' + item.markup + '</g>';
}
export function exportSVG(doc) {
  return '<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="' + NS + '" xmlns:xlink="http://www.w3.org/1999/xlink" width="' + doc.width + '" height="' + doc.height +
    '" viewBox="0 0 ' + doc.width + ' ' + doc.height + '">\n' +
    (doc.defs ? '<defs>' + doc.defs + '</defs>\n' : '') +
    (doc.background !== 'transparent' ? '<rect width="100%" height="100%" fill="' + esc(doc.background) + '"/>\n' : '') +
    doc.items.map(item => itemMarkup(item, true)).join('\n') + '\n</svg>';
}
export function downloadFile(content, name, type) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type }));
  const link = document.createElement('a');
  link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
function sanitize(root, keepStyles = false) {
  root.querySelectorAll('script,foreignObject,iframe,object,embed,animate,animateMotion,animateTransform,set').forEach(el => el.remove());
  for (const el of [root, ...root.querySelectorAll('*')]) {
    for (const attr of [...el.attributes]) {
      if (/^on/i.test(attr.name)) el.removeAttribute(attr.name);
      if (/href$/i.test(attr.name) && !/^(#|data:image\/(?:png|jpeg|gif|webp|svg\+xml);base64,)/i.test(attr.value)) el.removeAttribute(attr.name);
      if (/url\s*\(/i.test(attr.value)) {
        el.setAttribute(attr.name, cleanURLs(attr.value));
      }
    }
  }
  root.querySelectorAll('style').forEach(el => {
    if (!keepStyles) el.remove();
    else el.textContent = cleanURLs(el.textContent.replace(/@import[^;]+;?/gi, ''));
  });
}
function pathsFromElement(el) {
  const tag = el.localName.toLowerCase();
  if (tag === 'path') return parsePath(el.getAttribute('d') || '');
  if (tag === 'rect') {
    const x = numeric(el, 'x'), y = numeric(el, 'y'), w = numeric(el, 'width'), h = numeric(el, 'height');
    const rx = Math.min(w / 2, Math.max(0, numeric(el, 'rx', numeric(el, 'ry'))));
    const ry = Math.min(h / 2, Math.max(0, numeric(el, 'ry', rx)));
    if (!rx || !ry) return rectangle(x, y, w, h);
    return parsePath('M' + (x + rx) + ' ' + y + 'H' + (x + w - rx) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + (x + w) + ' ' + (y + ry) +
      'V' + (y + h - ry) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + (x + w - rx) + ' ' + (y + h) +
      'H' + (x + rx) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + x + ' ' + (y + h - ry) +
      'V' + (y + ry) + 'A' + rx + ' ' + ry + ' 0 0 1 ' + (x + rx) + ' ' + y + 'Z');
  }
  if (tag === 'circle' || tag === 'ellipse') return ellipse(numeric(el, 'cx'), numeric(el, 'cy'), numeric(el, tag === 'circle' ? 'r' : 'rx'), numeric(el, tag === 'circle' ? 'r' : 'ry'));
  if (tag === 'line') return parsePath('M' + numeric(el, 'x1') + ' ' + numeric(el, 'y1') + 'L' + numeric(el, 'x2') + ' ' + numeric(el, 'y2'));
  if (tag === 'polygon' || tag === 'polyline') {
    const nums = (el.getAttribute('points') || '').match(/[-+]?(?:\d*\.?\d+)(?:[eE][-+]?\d+)?/g) || [];
    if (nums.length < 4) return [];
    return parsePath('M' + nums.slice(0, 2).join(' ') + 'L' + nums.slice(2).join(' ') + (tag === 'polygon' ? 'Z' : ''));
  }
  return null;
}
export async function importSVG(source, name = '未命名.svg') {
  const parsed = new DOMParser().parseFromString(source, 'image/svg+xml');
  if (parsed.querySelector('parsererror') || parsed.documentElement.localName !== 'svg') throw new Error('文件不是有效的 SVG。');
  const svg = document.importNode(parsed.documentElement, true);
  // Remove active/external content before inserting into the document.
  sanitize(svg, true);
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100000px;top:0;pointer-events:none;contain:layout style;';
  // Isolate imported styles from the editor's UI while resolving class-based SVG paint.
  host.attachShadow({ mode: 'open' }).append(svg); document.body.append(host);
  const vb = svg.viewBox.baseVal;
  const width = vb.width || numeric(svg, 'width', 1000), height = vb.height || numeric(svg, 'height', 800);
  const vx = vb.width ? vb.x : 0, vy = vb.height ? vb.y : 0;
  if (width <= 0 || height <= 0 || width > 100000 || height > 100000) { host.remove(); throw new Error('画布尺寸须在 1 至 100000 之间。'); }
  const items = [], warnings = [];
  const rootMatrix = svg.getScreenCTM();
  const origin = new DOMMatrix().translate(-vx, -vy).multiply(rootMatrix ? rootMatrix.inverse() : new DOMMatrix());
  const getMatrix = el => origin.multiply(el.getScreenCTM() || new DOMMatrix());
  const matrixArray = m => [m.a, m.b, m.c, m.d, m.e, m.f];
  const definitions = [...svg.querySelectorAll('defs')].map(el => {
    const copy = el.cloneNode(true), originals = [...el.querySelectorAll('*')], copies = [...copy.querySelectorAll('*')];
    originals.forEach((original, i) => {
      const css = getComputedStyle(original);
      for (const property of ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'stop-color', 'stop-opacity']) {
        if (original.localName !== 'style') copies[i].style.setProperty(property, css.getPropertyValue(property));
      }
    });
    sanitize(copy);
    return copy.innerHTML;
  }).join('');
  function styleOf(el) {
    const css = getComputedStyle(el);
    let opacity = 1, ancestor = el;
    while (ancestor && ancestor !== host) {
      opacity *= Number.parseFloat(getComputedStyle(ancestor).opacity) || (getComputedStyle(ancestor).opacity === '0' ? 0 : 1);
      ancestor = ancestor.parentElement;
    }
    const matrix = getMatrix(el), scale = Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));
    const paint = value => value.replace(/url\(["']?.*?#([^"')]+)["']?\)/g, 'url(#$1)');
    return {
      stroke: paint(css.stroke || 'none'), fill: paint(css.fill || 'none'), strokeWidth: (parseFloat(css.strokeWidth) || 0) * (css.vectorEffect === 'non-scaling-stroke' ? 1 : scale),
      linecap: css.strokeLinecap, linejoin: css.strokeLinejoin, opacity,
      strokeOpacity: Number(css.strokeOpacity), fillOpacity: Number(css.fillOpacity),
      dash: css.strokeDasharray === 'none' ? '' : css.strokeDasharray.split(/[,\s]+/).map(n => (parseFloat(n) || 0) * scale).join(' '),
      fillRule: css.fillRule, vectorEffect: css.vectorEffect === 'non-scaling-stroke' ? css.vectorEffect : ''
    };
  }
  function preserved(el, label) {
    const copy = el.cloneNode(true);
    copy.removeAttribute('transform');
    // Pin computed paint/font properties so removing ancestor groups doesn't change appearance.
    const originals = [el, ...el.querySelectorAll('*')], copies = [copy, ...copy.querySelectorAll('*')];
    originals.forEach((original, i) => {
      const css = getComputedStyle(original);
      for (const property of ['fill', 'stroke', 'stroke-width', 'fill-opacity', 'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'text-anchor', 'dominant-baseline']) copies[i].style.setProperty(property, css.getPropertyValue(property));
    });
    let box;
    try { box = el.getBBox(); } catch { box = { x: 0, y: 0, width: 0, height: 0 }; }
    const m = getMatrix(el);
    items.push({ id: uid(), type: 'raw', name: label, markup: new XMLSerializer().serializeToString(copy), matrix: matrixArray(m), box: { x: box.x, y: box.y, width: box.width, height: box.height }, locked: false, hidden: false, style: styleOf(el) });
  }
  function visit(el) {
    const tag = el.localName.toLowerCase();
    if (['defs', 'style', 'title', 'desc', 'metadata', 'clippath', 'mask', 'pattern'].includes(tag)) return;
    const css = getComputedStyle(el);
    if (css.display === 'none' || css.visibility === 'hidden') return;
    const special = css.clipPath !== 'none' || css.maskImage !== 'none' || css.filter !== 'none';
    if (special && tag !== 'svg') { preserved(el, '效果图形（保留）'); warnings.push('带裁剪、蒙版或滤镜的图形作为整体保留'); return; }
    if (tag === 'g' || tag === 'svg' || tag === 'a') { [...el.children].forEach(visit); return; }
    try {
      const paths = pathsFromElement(el);
      if (paths === null) { preserved(el, tag === 'text' ? 'SVG 文本' : 'SVG ' + tag); return; }
      if (!paths.length) return;
      const style = styleOf(el);
      // Mathcha exports its editor grid as an actual patterned rectangle. Keep it optional and locked.
      const grid = tag === 'rect' && style.fill.startsWith('url(') && el.getAttribute('width') === '100%' && el.getAttribute('height') === '100%';
      if (grid) { warnings.push('已略过 Mathcha 的编辑网格；可用编辑器网格显示'); return; }
      items.push({ id: uid(), type: 'path', name: el.getAttribute('data-name') || el.getAttribute('aria-label') || ({ path: '路径', rect: '矩形', circle: '圆形', ellipse: '椭圆', line: '直线', polygon: '多边形', polyline: '折线' }[tag] || '路径') + ' ' + (items.length + 1),
        paths: transformPaths(paths, getMatrix(el)), style, locked: false, hidden: false });
    } catch (error) {
      preserved(el, '保留图形'); warnings.push('部分路径无法展开，已保留原图形：' + error.message);
    }
  }
  try { [...svg.children].forEach(visit); }
  finally { host.remove(); }
  return { doc: { version: 1, name, width, height, background: 'transparent', defs: definitions, items }, warnings: [...new Set(warnings)] };
}
export function itemBounds(item) {
  if (item.type === 'path') return pathsBounds([...(item.fillPaths || []), ...item.paths]);
  if (item.type === 'text') {
    const el = document.querySelector('[data-item-id="' + item.id + '"]');
    if (el) { try { const b = el.getBBox(); return { x: b.x, y: b.y, width: b.width, height: b.height }; } catch { /* fall through */ } }
    return { x: item.x, y: item.y - item.fontSize, width: [...item.text].length * item.fontSize * 0.7, height: item.fontSize * 1.2 };
  }
  const b = item.box, [a, bb, c, d, e, f] = item.matrix;
  const pts = [[b.x, b.y], [b.x + b.width, b.y], [b.x, b.y + b.height], [b.x + b.width, b.y + b.height]].map(([x, y]) => point(a * x + c * y + e, bb * x + d * y + f));
  const x = Math.min(...pts.map(p => p.x)), y = Math.min(...pts.map(p => p.y));
  return { x, y, width: Math.max(...pts.map(p => p.x)) - x, height: Math.max(...pts.map(p => p.y)) - y };
}
export function applyMatrix(item, matrix) {
  if (item.type === 'path') {
    item.paths = transformPaths(item.paths, matrix);
    if (item.fillPaths) item.fillPaths = transformPaths(item.fillPaths, matrix);
  } else if (item.type === 'text') {
    const p = new DOMPoint(item.x, item.y).matrixTransform(matrix);
    item.x = p.x; item.y = p.y;
    item.fontSize *= Math.sqrt(Math.abs(matrix.a * matrix.d - matrix.b * matrix.c));
  } else {
    const m = matrix.multiply(new DOMMatrix(item.matrix));
    item.matrix = [m.a, m.b, m.c, m.d, m.e, m.f];
  }
  return item;
}

export function validateProject(value) {
  if (value.version !== 1 || !Array.isArray(value.items) || !Number.isFinite(value.width) || !Number.isFinite(value.height) || value.width <= 0 || value.height <= 0 || value.width > 100000 || value.height > 100000) throw new Error('无效的项目文件。');
  const finite = n => {
    if (!Number.isFinite(n) || Math.abs(n) > 1e9) throw new Error('项目含有无效坐标。');
    return n;
  };
  const p = v => ({ x: finite(v.x), y: finite(v.y) });
  const paths = input => {
    if (!Array.isArray(input)) throw new Error('无效的路径结构。');
    return input.map(path => ({
      start: p(path.start), closed: !!path.closed,
      segments: path.segments.map(s => {
        if (!['L', 'C'].includes(s.kind)) throw new Error('无效的路径段。');
        return s.kind === 'C' ? { kind: 'C', p0: p(s.p0), c1: p(s.c1), c2: p(s.c2), p1: p(s.p1) } : { kind: 'L', p0: p(s.p0), p1: p(s.p1) };
      })
    }));
  };
  const paint = v => v === 'none' || typeof v === 'string' && (CSS.supports('color', v) || /^url\(#[^)]{1,200}\)$/.test(v)) ? v : 'none';
  const cleanMarkup = source => {
    const parsed = new DOMParser().parseFromString('<svg xmlns="' + NS + '" xmlns:xlink="http://www.w3.org/1999/xlink">' + (source || '') + '</svg>', 'image/svg+xml');
    if (parsed.querySelector('parsererror')) throw new Error('项目包含无效 SVG 内容。');
    sanitize(parsed.documentElement);
    return parsed.documentElement.innerHTML;
  };
  const ids = new Set();
  const items = value.items.map(original => {
    if (!['path', 'text', 'raw'].includes(original.type)) throw new Error('未知的图形类型。');
    const id = typeof original.id === 'string' && /^s[a-z0-9]{1,40}$/i.test(original.id) && !ids.has(original.id) ? original.id : uid();
    ids.add(id);
    const src = original.style || defaultStyle();
    const style = {
      ...defaultStyle(), stroke: paint(src.stroke), fill: paint(src.fill),
      strokeWidth: Math.max(0, finite(src.strokeWidth)), opacity: Math.max(0, Math.min(1, finite(src.opacity))),
      linecap: ['round', 'butt', 'square'].includes(src.linecap) ? src.linecap : 'round',
      linejoin: ['round', 'miter', 'bevel'].includes(src.linejoin) ? src.linejoin : 'round',
      dash: typeof src.dash === 'string' && /^[\d.,\s]+$/.test(src.dash) ? src.dash : '',
      fillRule: src.fillRule === 'evenodd' ? 'evenodd' : 'nonzero',
      strokeOpacity: Math.max(0, Math.min(1, finite(src.strokeOpacity ?? 1))),
      fillOpacity: Math.max(0, Math.min(1, finite(src.fillOpacity ?? 1))),
      vectorEffect: src.vectorEffect === 'non-scaling-stroke' ? src.vectorEffect : ''
    };
    const item = { id, type: original.type, name: String(original.name || '图形').slice(0, 200), style, hidden: !!original.hidden, locked: !!original.locked };
    if (item.type === 'path') { item.paths = paths(original.paths); if (original.fillPaths) item.fillPaths = paths(original.fillPaths); }
    else if (item.type === 'text') Object.assign(item, { x: finite(original.x), y: finite(original.y), text: String(original.text), fontSize: Math.max(1, finite(original.fontSize)), fontFamily: String(original.fontFamily || 'Arial, Microsoft YaHei, sans-serif') });
    else {
      if (!Array.isArray(original.matrix) || original.matrix.length !== 6) throw new Error('无效的变换矩阵。');
      item.matrix = original.matrix.map(finite); item.markup = cleanMarkup(original.markup);
      item.box = { x: finite(original.box.x), y: finite(original.box.y), width: finite(original.box.width), height: finite(original.box.height) };
    }
    return item;
  });
  return { version: 1, name: String(value.name || '未命名.svg').slice(0, 200), width: value.width, height: value.height, background: value.background === 'transparent' ? 'transparent' : paint(value.background), defs: cleanMarkup(value.defs), items };
}
