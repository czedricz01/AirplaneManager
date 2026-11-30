import test from 'node:test';
import assert from 'node:assert/strict';

import { airportsMapAdjusted } from '../data/airportRegistry';
import { currentAirportId, remapRetiredAirports, RETIRED_AIRPORTS, usesRetiredAirports } from './retiredAirports';

test('every retired code points to an airport the game still has, and none is still in the data', () => {
  for (const [old, kept] of Object.entries(RETIRED_AIRPORTS)) {
    assert.equal(airportsMapAdjusted.has(old), false, `${old} is retired`);
    assert.ok(airportsMapAdjusted.has(kept), `${kept} exists`);
  }
  assert.equal(currentAirportId('EAP'), 'BSL');
  assert.equal(currentAirportId('MLH'), 'BSL');
  assert.equal(currentAirportId('VVR'), 'VRN');
  assert.equal(currentAirportId('FRA'), 'FRA');
});

test('a save without retired codes comes back as the very same object', () => {
  const save = { selectedHub: 'FRA', routes: [{ origin: 'FRA', destination: 'BSL' }] };
  assert.equal(usesRetiredAirports(save), false);
  assert.equal(remapRetiredAirports(save), save);
});

test('exact codes, airport keys, class keys and sorted city pairs are rewritten', () => {
  const save = {
    selectedHub: 'EAP',
    routes: [{ id: 'r1', origin: 'FRA', destination: 'MLH' }],
    airportManagement: { VVR: { level: 1 } },
    agent: { slotFree: { 'EAP|narrowbody': [1, 2] }, pairs: { 'CDG|MLH': 3, 'FRA>VVR': 4 } },
    text: 'EAP-FRA is now flown by D-AEAP',
  };
  const out = remapRetiredAirports(save);
  assert.equal(out.selectedHub, 'BSL');
  assert.deepEqual(out.routes, [{ id: 'r1', origin: 'FRA', destination: 'BSL' }]);
  assert.deepEqual(Object.keys(out.airportManagement), ['VRN']);
  assert.deepEqual(out.agent.slotFree, { 'BSL|narrowbody': [1, 2] });
  // Städtepaare bleiben sortiert: CDG|MLH wird BSL|CDG.
  assert.deepEqual(out.agent.pairs, { 'BSL|CDG': 3, 'FRA>VRN': 4 });
  // Fließtext bleibt.
  assert.equal(out.text, save.text);
  // Eingabe unverändert.
  assert.equal(save.selectedHub, 'EAP');
  assert.equal(usesRetiredAirports(out), false);
});

test('holdings at two old codes of one airport are merged: counts added, level the higher one', () => {
  const out = remapRetiredAirports({
    airports: {
      BSL: { managementTier: 1, slots: { narrowbody: 4 }, desks: { normal: 2, self: 0 }, facilities: ['lounge'] },
      EAP: { managementTier: 2, slots: { narrowbody: 3, regional: 1 }, desks: { normal: 1, self: 1 }, facilities: ['lounge', 'vipLounge'] },
      MLH: { managementTier: 0, slots: { widebody: 2 }, desks: { normal: 0, self: 0 }, facilities: [] },
    },
  });
  assert.deepEqual(out.airports, {
    BSL: {
      managementTier: 2,
      slots: { narrowbody: 7, regional: 1, widebody: 2 },
      desks: { normal: 3, self: 1 },
      facilities: ['lounge', 'vipLounge'],
    },
  });
});

test('a route between two old codes of one airport is dropped, hub lists keep each code once', () => {
  const out = remapRetiredAirports({
    routes: [
      { id: 'a', origin: 'EAP', destination: 'MLH' },
      { id: 'b', origin: 'EAP', destination: 'FRA' },
    ],
    company: { hubs: ['EAP', 'BSL', 'FRA'], routes: [{ id: 'c', from: 'BSL', to: 'MLH' }, { id: 'd', from: 'VVR', to: 'FRA' }] },
  });
  assert.deepEqual(out.routes.map((r) => [r.id, r.origin, r.destination]), [['b', 'BSL', 'FRA']]);
  assert.deepEqual(out.company.hubs, ['BSL', 'FRA']);
  assert.deepEqual(out.company.routes.map((r) => [r.id, r.from, r.to]), [['d', 'VRN', 'FRA']]);
});
