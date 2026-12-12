import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
const base = new URL('../', import.meta.url);
const source = new URL('scripts/', base);
for (const bundle of readdirSync(source).sort((a,b)=>a.localeCompare(b,"en",{numeric:true})).filter(name => /^assets-\d+\.json$/.test(name))) {
  const entries = JSON.parse(readFileSync(new URL(bundle, source), 'utf8'));
  for (const [path, encoded] of Object.entries(entries)) {
    if (!/^public\/(images|fonts)\/[\w.-]+$/.test(path)) throw new Error('Invalid asset path');
    const out = new URL(path, base);
    mkdirSync(new URL(join(dirname(path), '/'), base), { recursive: true });
    writeFileSync(out, Buffer.from(encoded, 'base64'));
  }
}
