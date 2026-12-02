import { readFile } from 'node:fs/promises';
import { parsePath } from '../../src/geometry.js';
import { defaultStyle } from '../../src/svg-io.js';

const svg = (await readFile(new URL('../../examples/Map.svg', import.meta.url), 'utf8')).replace(/<defs[\s\S]*?<\/defs>/g, '');
export function latestMapDocument() {
  const items = [...svg.matchAll(/<path\b([^>]*)\/>/g)].map((match, index) => {
    const attribute = name => match[1].match(new RegExp('\\b' + name + '="([^"]*)"'))?.[1];
    return {
      id: 'smap' + index, type: 'path', name: 'Map path ' + index, paths: parsePath(attribute('d')),
      style: { ...defaultStyle(), stroke: attribute('stroke') || 'none', fill: attribute('fill') || 'none' }, hidden: false, locked: false
    };
  });
  return { version: 1, name: 'Map.svg', width: 702, height: 1723, background: 'transparent', defs: '', items };
}
