import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const load = name => readFile(path.join(root, name), 'utf8');
let html = await load('index.html');
const css = await load('src/style.css');
const source = await load('examples/Map.svg');
const modules = await Promise.all(['src/geometry.js', 'src/svg-io.js', 'src/appearance.js', 'src/alignment.js', 'src/editor.js'].map(load));
let script = modules.map(code => code.replace(/^import .*;\r?\n/gm, '').replace(/^export /gm, '')).join('\n\n');
const embedded = JSON.stringify(source).replaceAll('<', '\\u003c');
script = script.replace("await fetch('./examples/Map.svg')", '{ ok: true, text: async () => ' + embedded + ' }');
html = html.replace('<link rel="stylesheet" href="./src/style.css">', '<style>\n' + css + '\n</style>');
html = html.replace('<script type="module" src="./src/editor.js"></script>', '<script type="module">\n' + script.replaceAll('</script', '<\\/script') + '\n</script>');
await writeFile(path.join(root, 'SvgEditor.html'), html, 'utf8');
console.log('Built SvgEditor.html: ' + Buffer.byteLength(html) + ' bytes; opens directly without a server.');
