// Fail 3D dan paparan perlukan browser, tetapi nama import yang salah sudah dikesan semasa modul dipautkan (SyntaxError).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync } from 'node:fs';
import { register } from 'node:module';

const three = new URL('../vendor/three.module.min.js', import.meta.url).href;
const hook = `export const resolve = (s, c, next) => s === 'three' ? { url: ${JSON.stringify(three)}, shortCircuit: true } : next(s, c);`;
register('data:text/javascript,' + encodeURIComponent(hook));

test('semua modul boleh dipautkan', async () => {
  const root = new URL('../js/', import.meta.url), files = readdirSync(root, { recursive: true }).filter(f => f.endsWith('.js'));
  for (const f of files) {
    const error = await import(new URL(f.replaceAll('\\', '/'), root).href).then(() => null, e => e);
    assert.ok(!(error instanceof SyntaxError) && error?.code !== 'ERR_MODULE_NOT_FOUND', `${f}: ${error?.message}`);
  }
});
