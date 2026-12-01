/**
 * Ausbau voller Flughäfen: unter 1 % freie Slots → +25 % Slots und +25 % Slot-Preis, höchstens 4 Ausbauten.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { expandAirports, slotExpansionFactor, slotLimit, slotPrice, slotResalePrice } from './airportCosts';

describe('Slot-Ausbau', () => {
  it('Grenze wächst additiv um 25 % der Basis, höchstens 4 Stufen', () => {
    assert.equal(slotLimit(2), 600);
    assert.equal(slotLimit(2, 1), 750);
    assert.equal(slotLimit(2, 4), 1200);
    assert.equal(slotLimit(2, 9), 1200);
  });

  it('Preis steigt je Stufe um 25 % des Basispreises, Verkaufserlös folgt', () => {
    assert.equal(slotExpansionFactor(0), 1);
    assert.equal(slotExpansionFactor(2), 1.5);
    const base = slotPrice('Narrowbody', 0);
    assert.ok(Math.abs(slotPrice('Narrowbody', 0, [], 1, 3) - base * 1.75) < 1e-6);
    assert.ok(Math.abs(slotResalePrice('Narrowbody', 0, [], 1, 3) - slotResalePrice('Narrowbody', 0) * 1.75) < 1e-6);
  });

  it('baut aus, wenn weniger als 1 % frei ist', () => {
    // Größe 1: Grenze 300, 1 % = 3 Slots. 298 belegt → 2 frei → Ausbau.
    assert.deepEqual(expandAirports({ AAA: 298 }, { AAA: 1 }), { AAA: 1 });
    // 297 belegt → genau 3 frei (nicht unter 1 %) → kein Ausbau.
    assert.deepEqual(expandAirports({ AAA: 297 }, { AAA: 1 }), {});
  });

  it('gibt dasselbe Objekt zurück, wenn nichts passiert', () => {
    const current = { AAA: 1 };
    assert.equal(expandAirports({ AAA: 10 }, { AAA: 1 }, current), current);
  });

  it('prüft gegen die neue Grenze und hört nach 4 Stufen auf', () => {
    // Stufe 1: Grenze 375. 374 belegt → Stufe 2.
    assert.deepEqual(expandAirports({ AAA: 374 }, { AAA: 1 }, { AAA: 1 }), { AAA: 2 });
    // Stufe 4: voll, aber kein weiterer Ausbau.
    assert.deepEqual(expandAirports({ AAA: 600 }, { AAA: 1 }, { AAA: 4 }), { AAA: 4 });
  });
});
