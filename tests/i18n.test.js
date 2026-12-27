import { test } from 'node:test'; import assert from 'node:assert/strict';
import { t, addEN, setLang, getLang, onLang } from '../js/i18n.js';
test('tukar bahasa, ganti nilai, dan kekal Melayu jika tiada terjemahan', () => {
  addEN({ '{0} bertindih dengan {1}': '{1} is overlapped by {0}' }); let n = 0; const off = onLang(() => n++);
  assert.equal(t('{0} bertindih dengan {1}', 'A', 'B'), 'A bertindih dengan B'); setLang('en'); setLang('en');
  assert.equal(t('{0} bertindih dengan {1}', 'A', '$&'), '$& is overlapped by A'); assert.equal(t('Pelan'), 'Plan'); assert.equal(t('Tiada dalam kamus'), 'Tiada dalam kamus'); assert.equal(t('{0} {5}', 1), '1 {5}');
  setLang('xx'); assert.equal(getLang(), 'ms'); assert.equal(t('Pelan'), 'Pelan'); assert.equal(n, 2); off();
});
