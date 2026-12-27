import { test, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { setUnit, len, lenUnit, area, run, inText, toMm, readField } from '../js/units.js';
import { setLang } from '../js/i18n.js';

afterEach(() => { setUnit('mm'); setLang('ms'); });

test('unit: papar mm, cm dan kaki', () => {
  assert.equal(len(2405), '2405');
  setUnit('cm');
  assert.deepEqual([len(2400), len(2405), lenUnit(600)], ['240', '240.5', '60 cm']);
  setUnit('ft');
  assert.deepEqual([3048, 3200, 152.4, 0, 304.7, 13].map(len), ["10'", "10'6\"", '6"', '0"', "1'", '1/2"']);
  assert.equal(len(2400), "7'10 1/2\"");
});
test('unit: baca teks yang ditaip', () => {
  assert.deepEqual(['600', '2,400', '60cm', '3.5 m', "10'"].map(toMm), [600, 2400, 600, 3500, 3048]);
  setUnit('cm');
  assert.deepEqual(['60', '60.5', '60,5', '600mm'].map(toMm), [600, 605, 605, 600]);
  setUnit('ft');
  const feet = ['10', '10.5', "10'6", "10'6\"", '10 ft 6 in', '10 6', '10’ 6”', "10'6 1/2\"", '6"', '1/2"', '3000mm'];
  assert.deepEqual(feet.map(toMm), [3048, 3200, 3200, 3200, 3200, 3200, 3200, 3213, 152, 13, 3000]);
  for (const bad of ['', 'abc', "10'x", '1/0', '-5', '1.2.3', "'"]) assert.ok(Number.isNaN(toMm(bad)), bad);
});
test('unit: papar kemudian baca semula tidak lari lebih 1/16 inci', () => {
  setUnit('ft');
  for (let mm = 0; mm <= 12000; mm += 7) assert.ok(Math.abs(toMm(len(mm)) - mm) <= 2.1, `${mm} ${len(mm)}`);
  setUnit('cm');
  for (let mm = 0; mm <= 12000; mm += 7) assert.equal(toMm(len(mm)), mm);
});
test('unit: medan yang tidak disentuh memulangkan mm asal', () => {
  setUnit('ft');
  assert.equal(readField({ value: "7'10 1/2\"", defaultValue: "7'10 1/2\"", dataset: { mm: '2403' } }), 2403);
  assert.equal(readField({ value: ' ', defaultValue: '1', dataset: { mm: '9' } }), '');
});
test('unit: luas, laluan dan ayat amaran ikut unit dan bahasa', () => {
  assert.deepEqual([area(27e6), run(12750), inText('300, 450 mm dari kiri')], ['27.0 m²', '12.8 m', '300, 450 mm dari kiri']);
  setUnit('ft');
  assert.deepEqual([area(27e6), run(12750), inText('305, 610 mm dari kiri')], ['291 kaki²', '42 kaki', "1', 2' dari kiri"]);
  setLang('en');
  assert.equal(area(27e6), '291 sq ft');
});
