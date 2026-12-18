import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';

const root = path.resolve(import.meta.dirname, '..');
const require = createRequire(import.meta.url);
const distDir = path.join(root, 'dist');
fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

const entry = path.join(root, 'src/kahanets-card.ts');
const outfile = path.join(distDir, 'kahanets-card.js');

async function bundleCard() {
  // 1. Prefer local or sibling esbuild when available.
  const esbuildCandidates = [
    'esbuild',
    path.resolve(root, '../../Kahanets/web/node_modules/esbuild'),
  ];
  for (const mod of esbuildCandidates) {
    try {
      const esbuild = require(mod);
      await esbuild.build({
        entryPoints: [entry],
        outfile,
        bundle: true,
        format: 'esm',
        target: 'es2022',
        minify: true,
      });
      return 'esbuild';
    } catch {
      // Try next bundler.
    }
  }

  // 2. Fallback to sibling Kahanets/web rolldown (Vite 8 native bundler).
  const rolldownPath = path.resolve(root, '../../Kahanets/web/node_modules/rolldown/dist/index.mjs');
  if (fs.existsSync(rolldownPath)) {
    const { rolldown } = await import(pathToFileURL(rolldownPath).href);
    const build = await rolldown({ input: entry });
    await build.write({ file: outfile, format: 'es', minify: true });
    await build.close();
    return 'rolldown';
  }

  throw new Error('No bundler found (expected esbuild or sibling Kahanets/web rolldown).');
}

const used = await bundleCard();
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
console.log(`Built ha-cards/dist/kahanets-card.js via ${used} (${bytes.length} bytes, sha256=${sha256.slice(0, 12)})`);
