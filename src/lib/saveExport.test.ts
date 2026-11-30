import test from 'node:test';
import assert from 'node:assert/strict';
import { buildSaveExport, safeFileName } from './saveExport';

test('safeFileName: Sonderzeichen werden zu Bindestrichen, leer wird "savegame"', () => {
  assert.equal(safeFileName('Mein Spiel #1!'), 'mein-spiel-1');
  assert.equal(safeFileName('Über Köln'), 'uber-koln');
  assert.equal(safeFileName('???'), 'savegame');
});

test('buildSaveExport: Dateiname mit Datum, Inhalt = Savegame + _export-Kopf', () => {
  const file = buildSaveExport('Test Save', { version: 7, capital: 5 }, new Date('2026-11-30T12:00:00Z'));
  assert.equal(file.filename, 'airplanemanager-test-save-2026-11-30.json');
  const parsed = JSON.parse(file.text);
  assert.equal(parsed.version, 7);
  assert.equal(parsed.capital, 5);
  assert.equal(parsed._export.name, 'Test Save');
});
