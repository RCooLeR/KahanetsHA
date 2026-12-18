import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const esbuild = require(
  '/Users/rcooler/Development/AIWork/rcooler/Kahanets/2026-12-17-platforms/tools/node_modules/esbuild',
);

const distDir = path.join(root, 'dist');
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const outfile = path.join(distDir, 'kahanets-card.js');
await esbuild.build({
  entryPoints: [path.join(root, 'src/kahanets-card.ts')],
  outfile,
  bundle: true,
  format: 'esm',
  target: 'es2022',
  minify: true,
});

const bytes = fs.readFileSync(outfile);
const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
fs.writeFileSync(
  path.join(distDir, 'release.json'),
  JSON.stringify(
    {
      entry: 'kahanets-card.js',
      sha256,
      size: bytes.length,
      resourceUrl: `/local/kahanets/kahanets-card.js?v=${sha256}`,
    },
    null,
    2,
  ) + '\n',
);
console.log(`Built ha-cards/dist/kahanets-card.js (${bytes.length} bytes, sha256=${sha256.slice(0, 12)})`);
