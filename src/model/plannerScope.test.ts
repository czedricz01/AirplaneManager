/**
 * Paket 3.9b (Rechenzeit der KI): Die Planer-Rechnungen `plannerRouteFigures` und `routeClassPassengersCurve` rechnen
 * nur die Märkte, von denen ihr Ergebnis abhängt. Sie müssen genau dasselbe ergeben wie die volle Rechnung
 * `monthOperations` auf dem Planer-Spielstand (R2), und der Abschluss selbst bleibt unverändert.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { aircraftList } from '../data/aircraft';
import { airportsData } from '../data/airports';
import { CABIN_CLASSES, type RivalPersonality, type WorldRegion } from './constants';
import {
  closeMonth,
  fleetValue,
  monthOperations,
  newLedger,
  plannerRouteFigures,
  plannerState,
  routeClassPassengersAt,
  routeClassPassengersCurve,
  type CompanyState,
  type ModelAirport,
  type ModelState,
} from './monthClose';
import { RIVAL_INPUTS, pickStartAircraft, rivalAircraft, rivalStartCash, rivalStartSetup, startFleetKinds } from './rivals';
import { newRivalAgent, rivalDecisions } from './rivalMonth';

const M = (1990 - 1960) * 12;
const IDS = ['FRA', 'MAD', 'CDG', 'FCO', 'LHR', 'AMS', 'MUC', 'BCN', 'VIE', 'ZRH', 'CPH', 'ARN', 'LIS', 'ATH', 'DUB', 'BRU'];
const AIRPORTS: Record<string, ModelAirport> = {};
for (const id of IDS) {
  const a = airportsData.find((x) => x.id === id);
  if (a) AIRPORTS[id] = { id, coords: a.coords, stats: a.stats, size: a.level, region: 'EU' as WorldRegion, maxIcaoCode: a.maxIcaoCode };
}

function founder(personality: RivalPersonality, hub: string): CompanyState {
  const id = `k-${personality}`;
  const aircraft = startFleetKinds('hard').map((kind, i) => {
    const index = pickStartAircraft(personality, kind, aircraftList, M, () => 0.5);
    return rivalAircraft(personality, aircraftList[index], M, `${id}-a${i}`);
  });
  const cash = rivalStartCash('hard', M, 0);
  const setup = rivalStartSetup();
  return {
    id,
    cash,
    reputation: setup.reputation,
    inputs: { ...RIVAL_INPUTS, campaigns: [], subsidized: true },
    aircraft,
    routes: [],
    airports: { [hub]: { managementTier: setup.managementTier, slots: {}, stands: {}, desks: { ...setup.desks }, facilities: [] } },
    preorders: [],
    overdrawnMonths: 0,
    profitStreak: 0,
    ledger: newLedger(cash, fleetValue(aircraft, M), 0),
    reports: [],
    hubs: [hub],
    agent: newRivalAgent(personality, 'hard'),
  };
}

/** Eine Welt mit fünf KI (je Persönlichkeit eine), nach einigen Monaten mit Strecken, Fahrplänen und Umsteigern. */
function grownWorld(): ModelState {
  const personalities: RivalPersonality[] = ['flag', 'lcc', 'expansionist', 'optimizer', 'boutique'];
  let state: ModelState = {
    month: M,
    seed: 3,
    airports: AIRPORTS,
    randomEvents: [],
    disruptions: [],
    badLuck: false,
    resold: [],
    catalog: aircraftList,
    companies: personalities.map((p, i) => founder(p, ['FRA', 'CDG', 'AMS', 'LHR', 'MAD'][i])),
  };
  for (let i = 0; i < 8; i++) state = closeMonth(state, rivalDecisions).state;
  return state;
}

const WORLD = grownWorld();

describe('Planer-Rechnungen nur auf den gebrauchten Märkten (3.9b)', () => {
  it('die Welt hat Strecken auf gemeinsamen Paaren und Umsteiger', () => {
    const routes = WORLD.companies.flatMap((c) => c.routes);
    assert.ok(routes.length >= 20, `nur ${routes.length} Strecken`);
    const ops = monthOperations(WORLD);
    assert.ok(Object.values(ops).some((o) => o.transferPassengers > 0), 'keine Umsteiger');
  });

  it('plannerRouteFigures = monthOperations auf dem Planer-Spielstand, für jede Strecke', () => {
    for (const company of WORLD.companies) {
      for (const route of company.routes) {
        for (const departures of [route.departuresPerWeek, route.departuresPerWeek + 2]) {
          const fast = plannerRouteFigures(WORLD, company.id, route.id, departures);
          const full = monthOperations(plannerState(WORLD, company.id, route.id, (r) => ({ ...r, departuresPerWeek: departures })));
          assert.deepEqual(fast, full[company.id].routes.find((r) => r.routeId === route.id));
        }
      }
    }
  });

  it('routeClassPassengersAt / -Curve = monthOperations auf dem Planer-Spielstand', () => {
    for (const company of WORLD.companies) {
      for (const route of company.routes) {
        const plane = company.aircraft.find((a) => a.id === route.aircraftId);
        for (const c of CABIN_CLASSES) {
          if (!((plane?.seats[c] ?? 0) > 0)) continue;
          const curve = routeClassPassengersCurve(WORLD, company.id, route.id, c);
          for (const ratio of [0.4, 1, 1.37, 3.2]) {
            const full = monthOperations(plannerState(WORLD, company.id, route.id, (r) => ({ ...r, fareRatios: { ...r.fareRatios, [c]: ratio } })));
            const expected = (full[company.id].routes.find((r) => r.routeId === route.id) as { passengers: Record<string, number> }).passengers[c];
            assert.equal(curve(ratio), expected);
            assert.equal(routeClassPassengersAt(WORLD, company.id, route.id, c, ratio), expected);
          }
        }
      }
    }
  });
});

describe('Planer mit einem Flugzeug, das schon eine andere Strecke fliegt (Paket 5.4f)', () => {
  it('rechnet die neue Strecke wie monthOperations; die andere Strecke zählt nur für den Flugzeug-Anteil', () => {
    const company = WORLD.companies.find((c) => c.routes.length > 0) as CompanyState;
    const first = company.routes[0];
    const used = new Set(company.routes.flatMap((r) => [r.from, r.to]));
    const to = IDS.find((id) => AIRPORTS[id] && !used.has(id)) as string;
    const added = { ...first, id: `${first.id}-zweite`, to, departuresPerWeek: 4, ageMonths: 0 };
    const state: ModelState = {
      ...WORLD,
      companies: WORLD.companies.map((c) => (c.id === company.id ? { ...c, routes: [...c.routes, added] } : c)),
    };
    const fast = plannerRouteFigures(state, company.id, added.id, 4);
    const full = monthOperations(plannerState(state, company.id, added.id, (r) => ({ ...r, departuresPerWeek: 4 })));
    assert.deepEqual(fast, full[company.id].routes.find((r) => r.routeId === added.id));
    assert.ok(fast.fixed.aircraftShare > 0);
  });
});


describe('Zwischenspeicher der Rechenzeit (O108) ändern kein Ergebnis', () => {
  // Eine Kopie ohne gemeinsame Objekte trifft keinen Zwischenspeicher (sie hängen an den Objekten des Spielstands).
  const fresh = () => structuredClone(WORLD);

  it('monthOperations: gleiches Ergebnis wie auf einer frischen Kopie, auch nach Planer-Rechnungen', () => {
    for (const company of WORLD.companies) for (const route of company.routes) plannerRouteFigures(WORLD, company.id, route.id, route.departuresPerWeek);
    assert.deepEqual(monthOperations(WORLD), monthOperations(fresh()));
    assert.equal(monthOperations(WORLD), monthOperations(WORLD), 'derselbe Spielstand wird nur einmal gerechnet');
  });

  it('Planer-Rechnungen und Preis-Kurven: gleich mit warmen Speichern und auf einer frischen Kopie', () => {
    for (const company of WORLD.companies) {
      for (const route of company.routes) {
        const copy = fresh();
        for (const departures of [route.departuresPerWeek, route.departuresPerWeek + 2]) {
          assert.deepEqual(
            plannerRouteFigures(WORLD, company.id, route.id, departures),
            plannerRouteFigures(copy, company.id, route.id, departures),
          );
        }
        const plane = company.aircraft.find((a) => a.id === route.aircraftId);
        for (const c of CABIN_CLASSES) {
          if (!((plane?.seats[c] ?? 0) > 0)) continue;
          const warm = routeClassPassengersCurve(WORLD, company.id, route.id, c);
          const cold = routeClassPassengersCurve(copy, company.id, route.id, c);
          for (const ratio of [0.25, 0.9, 1.21, 4]) assert.equal(warm(ratio), cold(ratio));
        }
      }
    }
  });

  it('Monatsabschluss mit allen KI-Entscheidungen: gleich auf einer frischen Kopie', () => {
    assert.deepEqual(closeMonth(WORLD, rivalDecisions).state, closeMonth(fresh(), rivalDecisions).state);
  });

  it('Prüfung des Spielstands: ein doppeltes Flugzeug fällt auch auf, wenn nur eine Flotte neu ist', () => {
    monthOperations(WORLD);
    const [a, b] = WORLD.companies.filter((c) => c.aircraft.length > 0);
    const state: ModelState = {
      ...WORLD,
      companies: WORLD.companies.map((c) => (c.id === b.id ? { ...c, aircraft: [...c.aircraft, a.aircraft[0]] } : c)),
    };
    assert.throws(() => monthOperations(state), /doppelt/);
    const route = b.routes[0];
    assert.throws(() => plannerRouteFigures(state, b.id, route.id, route.departuresPerWeek), /doppelt/);
  });
});
