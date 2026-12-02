import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bulkClickFactor } from './bulkClick';

test('Klick-Faktor: 1, Shift 7, Strg 14, Strg+Shift 70', () => {
  assert.equal(bulkClickFactor({ shiftKey: false, ctrlKey: false }), 1);
  assert.equal(bulkClickFactor({ shiftKey: true, ctrlKey: false }), 7);
  assert.equal(bulkClickFactor({ shiftKey: false, ctrlKey: true }), 14);
  assert.equal(bulkClickFactor({ shiftKey: true, ctrlKey: true }), 70);
  assert.equal(bulkClickFactor({ shiftKey: false, ctrlKey: false, metaKey: true }), 14);
});
