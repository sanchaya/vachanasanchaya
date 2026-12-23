// Packs assets/ into public/assets with a content hash in each name, so browsers can keep the files for a year.
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { basename, extname } from 'node:path';
import { brotliCompressSync, gzipSync } from 'node:zlib';
import { build } from 'esbuild';

process.chdir(new URL('..', import.meta.url).pathname);
const OUT = 'public/assets';
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });

const manifest = {};
for (const f of readdirSync('assets/fonts').filter((x) => x.endsWith('.woff2'))) {
  const hash = createHash('sha256').update(readFileSync(`assets/fonts/${f}`)).digest('hex').slice(0, 8);
  manifest[f] = `${basename(f, '.woff2')}-${hash}.woff2`;
  cpSync(`assets/fonts/${f}`, `${OUT}/${manifest[f]}`);
}
const common = { bundle: true, minify: true, outdir: OUT, entryNames: '[name]-[hash]', chunkNames: '[name]-[hash]', metafile: true, target: ['chrome109', 'safari16', 'firefox115'], logLevel: 'warning' };
const results = await Promise.all([
  build({ ...common, entryPoints: ['assets/js/app.js'], format: 'esm', splitting: true }),
  build({ ...common, entryPoints: ['assets/js/theme.js'], format: 'iife' }),
  build({ ...common, entryPoints: ['assets/css/app.css'], target: ['chrome123', 'safari17.5', 'firefox121'], plugins: [{ name: 'fonts', setup(b) {
    b.onResolve({ filter: /\.woff2$/ }, (a) => ({ path: `./${manifest[basename(a.path)]}`, external: true }));
  } }] }),
]);
for (const { metafile } of results) {
  for (const [file, { entryPoint }] of Object.entries(metafile.outputs)) if (entryPoint) manifest[basename(entryPoint)] = basename(file);
}
for (const f of readdirSync(OUT)) {
  if (extname(f) === '.woff2') continue;
  const data = readFileSync(`${OUT}/${f}`);
  writeFileSync(`${OUT}/${f}.br`, brotliCompressSync(data));
  writeFileSync(`${OUT}/${f}.gz`, gzipSync(data, { level: 9 }));
}
writeFileSync(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
