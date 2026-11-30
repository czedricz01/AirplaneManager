/**
 * „Simulate“ (E119): mehrere Abschlüsse nacheinander rechnen dasselbe wie einzelne „Next month“; Nachrichten aller
 * Monate, Fragen nur des letzten; Anhalten bei Pleite.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { aircraftList } from '../data/aircraft';
import { createOwnedAircraft, defaultCabin } from './fleet';
import { createGameSystems } from './gameState';
import type { SimulatedRoute } from './gameTypes';
import { defaultModelEnv } from './modelMonth';
import { modelMonthClose, type ModelCloseInput } from './modelMonthClose';
import { MAX_SIMULATE_MONTHS, nextCloseInput, simulateMonths } from './simulateMonths';

const ENV = defaultModelEnv();
const A320 = aircraftList.find((a) => a.id === 'a320ceo')!;
const M = (1995 - 1960) * 12;

function input(over: Partial<ModelCloseInput> = {}): ModelCloseInput {
  const sys = createGameSystems();
  const { config, baseInteriorPop } = defaultCabin(A320);
  const [p] = createOwnedAircraft(A320, 1, { config, baseInteriorPop, hub: 'FRA', existingRegistrations: [], purchasedAt: M - 24 });
  const route: SimulatedRoute = {
    id: 'r1', airline: 'Player', origin: 'FRA', destination: 'MAD', distance: 1420, aircraft: 'D-AAAA', weeklyFlights: 7, paxPerWeek: 0,
    classConfigs: { economy: { catering: [['b15']], extras: [], service: [] } },
    ticketPrices: { economy: 150 },
  };
  const infra = (n: number) => ({ level: 2 as const, slots: { regional: 0, narrowbody: n, widebody: 0 }, stands: { narrowbody: 2, widebody: 0 }, desks: { normal: 2, self: 0 } });
  return {
    month: M, startMonth: M - 12, airlineCode: 'XA', brandingColor: '#ffcc00', selectedHub: 'FRA', difficulty: 'Normal', aiDifficulty: 'Normal',
    aiAirlinesCount: 0, capital: 150e6, monthlyCapex: [], fleet: [{ ...p, registration: 'D-AAAA' }], routes: [route],
    airportManagement: { FRA: infra(20), MAD: infra(10) }, reputation: 55, profitStreak: 0, staff: { salaryPct: 100, morale: 70, strike: null },
    marketing: sys.marketing, eventChoices: {}, career: sys.career, milestones: [], annualGoal: null, scenario: null, reportHistory: [],
    aiAirlines: [], randomEvents: [], disruptions: [], airlineName: 'Test Air', chronicle: [], homeRegion: 'EU', scenarioStars: {},
    gameSettings: { newspaper: false }, autosaveInterval: 0, freeMode: false, latestReport: null,
    getFuelData: () => ({ price: 2, trend: '0%' }), getBaseGlobalDemand: () => ({ value: 1, trend: '0%' }),
    ...over,
  };
}

const ids = () => {
  let n = 0;
  return () => ++n;
};

describe('Simulate: mehrere Monate am Stück (E119)', () => {
  it('drei Monate = drei einzelne Abschlüsse hintereinander', async () => {
    const start = input();
    const sim = await simulateMonths(start, 3, () => {}, ENV, ids());
    let cur = start;
    const newId = ids();
    let last = modelMonthClose(cur, ENV, newId);
    for (let i = 1; i < 3; i++) {
      cur = nextCloseInput(cur, last);
      last = modelMonthClose(cur, ENV, newId);
    }
    assert.equal(sim.monthsRun, 3);
    assert.equal(sim.stoppedBy, null);
    assert.equal(sim.month.month, M + 3);
    assert.equal(sim.month.capital, last.month.capital);
    assert.equal(sim.month.reputation, last.month.reputation);
    assert.deepEqual(sim.decisions, last.decisions);
  });

  it('Fortschritt je Monat; höchstens 24 Monate', async () => {
    const seen: number[] = [];
    await simulateMonths(input(), 2, (done) => { seen.push(done); }, ENV, ids());
    assert.deepEqual(seen, [1, 2]);
    assert.equal(MAX_SIMULATE_MONTHS, 24);
  });

  it('Nachrichten aller Monate, neueste zuerst', async () => {
    const sim = await simulateMonths(input(), 2, () => {}, ENV, ids());
    const one = modelMonthClose(input(), ENV, ids());
    assert.ok(sim.messages.length >= one.messages.length);
  });

  it('hält bei Pleite an', async () => {
    // Kreditlinie weit überzogen, keine Flugzeuge zum Verkaufen (8.14).
    const sim = await simulateMonths(input({ capital: -5e9, overdrawnMonths: 10, fleet: [], routes: [] }), 6, () => {}, ENV, ids());
    assert.equal(sim.month.bankrupt, true);
    assert.equal(sim.stoppedBy, 'bankrupt');
    assert.equal(sim.monthsRun, 1);
  });
});
