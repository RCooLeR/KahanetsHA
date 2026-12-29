import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { rolldown } from 'rolldown';

const root = path.resolve(import.meta.dirname, '..');
const outputDir = path.resolve(root, '../custom_components/kahanets/www');
const outfile = path.join(outputDir, 'kahanets-card.js');
fs.mkdirSync(outputDir, { recursive: true });
const build = await rolldown({ input: path.join(root, 'src/kahanets-card.ts') });
try {
  await build.write({ file: outfile, format: 'es', minify: true });
} finally {
  await build.close();
}
const bytes = fs.readFileSync(outfile);
const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
console.log(`Built custom_components/kahanets/www/kahanets-card.js (${bytes.length} bytes, sha256=${sha256})`);
