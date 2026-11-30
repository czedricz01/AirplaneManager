/**
 * Tests der Typwahl `fit` im Spieltest (Paket T1): je Größenklasse der erste bezahlbare Typ in der Reihenfolge der Strategie.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { FIT_SEAT_BANDS, fitTypes } from './playtest';

const t = (id: string, capacity: number) => ({ id, capacity });

describe('fitTypes (Paket T1)', () => {
  it('nimmt je Größenklasse den ersten Typ der Reihenfolge', () => {
    const order = [t('a330', 300), t('a321', 200), t('737', 149), t('a320', 180), t('crj', 90), t('atr', 70), t('b1900', 19)];
    assert.deepEqual(fitTypes(order, () => true).map((x) => x.id), ['a330', 'a321', 'crj', 'b1900']);
  });

  it('überspringt Typen, die nicht bezahlbar sind, und nimmt den nächsten derselben Klasse', () => {
    const order = [t('a321', 200), t('737', 149), t('crj', 90), t('atr', 70)];
    const affordable = (x: { id: string }) => x.id !== 'a321' && x.id !== 'crj';
    assert.deepEqual(fitTypes(order, affordable).map((x) => x.id), ['737', 'atr']);
  });

  it('liefert nichts, wenn kein Typ bezahlbar ist', () => {
    assert.deepEqual(fitTypes([t('a', 50), t('b', 150)], () => false), []);
  });

  it('Größenklassen steigen und enden ohne Obergrenze', () => {
    for (let i = 1; i < FIT_SEAT_BANDS.length; i++) assert.ok(FIT_SEAT_BANDS[i] > FIT_SEAT_BANDS[i - 1]);
    assert.equal(FIT_SEAT_BANDS.at(-1), Infinity);
  });
});
