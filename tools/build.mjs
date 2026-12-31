// Arma game/index.html: empaqueta src/main.js (Three.js incluido) y lo inserta en src/index.html.
import * as esbuild from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
const root = path.dirname(path.dirname(new URL(import.meta.url).pathname));
const watch = process.argv.includes('--watch');
async function build() {
  const r = await esbuild.build({
    entryPoints: [path.join(root, 'src/main.js')], bundle: true, format: 'iife', minify: !watch,
    target: ['es2020', 'chrome80'], write: false, legalComments: 'none', logLevel: 'warning',
  });
  const js = r.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
  const tpl = fs.readFileSync(path.join(root, 'src/index.html'), 'utf8');
  const css = fs.readFileSync(path.join(root, 'src/style.css'), 'utf8');
  const out = tpl.replace('/*CSS*/', () => css).replace('/*JS*/', () => js);
  fs.writeFileSync(path.join(root, 'game/index.html'), out);
  console.log('game/index.html', (out.length / 1024).toFixed(0) + ' KB');
}
await build();
if (watch) fs.watch(path.join(root, 'src'), { recursive: true }, () => build().catch(e => console.error(e.message)));
