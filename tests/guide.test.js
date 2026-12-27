import { test } from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { hasEN, setLang, t } from '../js/i18n.js';
import { STEPS, TASKS, SHORTCUTS, helpHTML, placeCard, overlap } from '../js/guide.js';

const root = new URL('../', import.meta.url), read = f => readFileSync(new URL(f, root), 'utf8');
const texts = [...STEPS.flatMap(s => [s.title, s.text, s.narrow, s.more]), ...TASKS.flat(), ...SHORTCUTS.map(s => s[1])].filter(Boolean);
const quoted = s => [...s.matchAll(/"([^"]+)"/g)].map(m => m[1]);

test('panduan pendek dan setiap teks ada dalam dua bahasa', () => {
  assert.ok(STEPS.length <= 6);
  for (const s of texts) assert.ok(hasEN(s), s);
});

test('nama butang dalam teks sama dengan nama butang dalam app', () => {
  const files = readdirSync(new URL('js/', root), { recursive: true }).filter(f => f.endsWith('.js') && f !== 'guide.js');
  const code = read('index.html') + files.map(f => read('js/' + f)).join('');
  for (const s of texts) for (const name of quoted(s)) assert.ok(code.includes(name), `"${name}" tiada dalam app`);
  const own = { 'Dinding': 'Wall', 'Lukis': 'Draw', 'Buat bilik': 'Create room', 'Tambah bahagian': 'Add bay', 'Simpan sudut': 'Save view' };
  for (const [ms, en] of Object.entries(own)) assert.match(code, new RegExp(`'${ms}':\\s*'${en}'`), ms);
  setLang('en'); for (const s of texts) assert.equal(quoted(t(s)).length, quoted(s).length, s); setLang('ms');
});

test('kad tidak menutup kawalan yang diterangkan, pada skrin lebar dan sempit', () => {
  const card = { w: 308, h: 210 };
  for (const screen of [{ w: 1400, h: 900 }, { w: 390, h: 844 }, { w: 844, h: 390 }]) {
    for (const target of [{ x: 4, y: 4, w: 80, h: 44 }, { x: screen.w - 90, y: 6, w: 80, h: 44 }, { x: 6, y: screen.h - 50, w: 180, h: 44 }]) {
      const p = { ...placeCard(target, card, screen), ...card };
      assert.equal(overlap(p, target), 0);
      assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= screen.w && p.y + p.h <= screen.h);
    }
  }
});

test('kad juga mengelak helaian yang terbuka dan kotak panjang', () => {
  const card = { w: 308, h: 200 }, screen = { w: 390, h: 844 }, sheet = { x: 0, y: 372, w: 390, h: 472 };
  assert.equal(overlap({ ...placeCard(sheet, card, screen), ...card }, sheet), 0);
  const tool = { x: 90, y: 110, w: 80, h: 44 }, hint = { x: 12, y: 165, w: 366, h: 90 };
  assert.equal(overlap({ ...placeCard(tool, card, screen, [hint]), ...card }, hint), 0);
});

test('dialog bantuan ikut bahasa dan tiada HTML mentah daripada teks', () => {
  setLang('en'); const en = helpHTML(); setLang('ms'); const ms = helpHTML();
  assert.match(en, /Keyboard shortcuts/); assert.match(ms, /Kekunci pantas/); assert.match(ms, /data-guide-start/);
  assert.equal(en.match(/<details>/g).length, TASKS.length); assert.ok(!/<p>[^<]*"/.test(ms));
});
