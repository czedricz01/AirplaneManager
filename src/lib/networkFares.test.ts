/**
 * Regeltests E118: bester Preis im Netz mit Umsteigern (`networkPricer`, `routeBestFares`, `networkFareAdjuster`).
 * Jede Zahl muss die sein, die der Abschluss rechnet (R2): Summe der Strecken-Ergebnisse aus `monthOperations` mit den
 * Preisen ab X+1 und ohne Störungen.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import type { OwnedAircraft } from '../components/MyFleetView';
import { aircraftList } from '../data/aircraft';
import { monthOperations, networkPricer, type ModelState } from '../model/monthClose';
import { createOwnedAircraft, defaultCabin } from './fleet';
import { createGameSystems } from './gameState';
import type { AirportInfrastructure, ScheduledTrip, SimulatedRoute } from './gameTypes';
import { PLAYER_ID, defaultModelEnv, modelGame, type AppGame } from './modelMonth';
import { networkFareAdjuster, plannedNetwork, routeBestFares, routeMarketFares, type PlannedRoute } from './modelRoute';

const M = (1995 - 1960) * 12 + 5; // Juni 1995
const ENV = defaultModelEnv();
const A320 = aircraftList.find((a) => a.id === 'a320ceo')!;

function plane(reg: string): OwnedAircraft {
  const { config, baseInteriorPop } = defaultCabin(A320);
  const [p] = createOwnedAircraft(A320, 1, { config, baseInteriorPop, hub: 'FRA', existingRegistrations: [], purchasedAt: M - 24 });
  return { ...p, registration: reg };
}

const infra = (level: 1 | 2 | 3, narrowbody: number): AirportInfrastructure => ({
  level,
  slots: { regional: 0, narrowbody, widebody: 0 },
  stands: { narrowbody: 2, widebody: 0 },
  desks: { normal: 2, self: 0 },
});

/** Täglich Umläufe ab FRA (Abflug `hours`), damit Umsteiger in FRA Anschluss finden. */
function daily(hours: readonly number[]): ScheduledTrip[] {
  const trips: ScheduledTrip[] = [];
  for (let day = 1; day <= 7; day++) {
    for (const h of hours) {
      trips.push({ id: `${day}-${h}`, flightNumOut: 'XA1', flightNumIn: 'XA2', dayId: day, startHour: h, startMin: 0, durMin: 90, turnoverMin: 45 });
    }
  }
  return trips;
}

const route = (id: string, destination: string, aircraft: string, hours: readonly number[], economy: number): SimulatedRoute => ({
  id, airline: 'Player', origin: 'FRA', destination, distance: 0, aircraft, weeklyFlights: 14, paxPerWeek: 0,
  classConfigs: { economy: { catering: [['b15']], extras: [], service: [] } },
  ticketPrices: { economy },
  openedOffset: M - 24,
  schedule: daily(hours),
});

// r1 billig: Direktgäste füllen das Flugzeug, Umsteiger LHR–FRA–VIE finden kaum Platz; r2 hat freie Sitze.
const ROUTES = [route('r1', 'LHR', 'D-AAAA', [6, 15], 90), route('r2', 'VIE', 'D-AAAB', [10, 19], 200)];

function game(routes: readonly SimulatedRoute[] = ROUTES): AppGame {
  const sys = createGameSystems();
  return {
    month: M, startMonth: M - 60, airlineCode: 'XA', selectedHub: 'FRA', difficulty: 'Normal', aiDifficulty: 'Normal', aiAirlinesCount: 0,
    capital: 150e6, monthlyCapex: [], fleet: [plane('D-AAAA'), plane('D-AAAB')], routes: [...routes],
    airportManagement: { FRA: infra(2, 60), LHR: infra(1, 30), VIE: infra(1, 30) },
    reputation: 55, profitStreak: 0, staff: { salaryPct: 100, morale: 70, strike: null }, marketing: sys.marketing, eventChoices: {},
    career: sys.career, milestones: [], annualGoal: null, scenario: null, reportHistory: [], aiAirlines: [], randomEvents: [], disruptions: [],
  };
}

const STATE = modelGame(game(), ENV).state;

/** Summe der Strecken-Ergebnisse des Abschlusses mit den Preisen ab X+1, ohne Störungen. */
function closeResult(state: ModelState): number {
  const next: ModelState = {
    ...state,
    disruptions: [],
    companies: state.companies.map((c) => ({
      ...c,
      routes: c.routes.map((r) => ({ ...r, fareRatios: r.nextFareRatios ?? r.fareRatios, nextFareRatios: undefined })),
    })),
  };
  return monthOperations(next)[PLAYER_ID].routes.reduce((sum, r) => sum + r.result, 0);
}

/** Spielstand, in dem r1 in Economy das Preisniveau `ratio` hat. */
const withR1 = (ratio: number): ModelState => {
  const fare = ratio * routeMarketFares(STATE, ROUTES[0]).economy;
  return modelGame(game([{ ...ROUTES[0], ticketPrices: { economy: fare } }, ROUTES[1]]), ENV).state;
};

describe('E118: Netz-Rechnung für den besten Preis (R2)', () => {
  it('result() = Summe der Strecken-Ergebnisse des Abschlusses (Preise ab X+1, ohne Störungen)', () => {
    const pricer = networkPricer(STATE, PLAYER_ID);
    assert.ok(Math.abs(pricer.result() - closeResult(STATE)) < 1e-6);
    // Ein höherer Preis auf r1 gibt Sitze frei, auf die Umsteiger LHR–FRA–VIE kommen.
    const transfers = (state: ModelState) => monthOperations(state)[PLAYER_ID].routes.reduce((sum, r) => sum + r.transferPassengers.economy, 0);
    assert.ok(transfers(withR1(2.2)) > transfers(STATE), 'mehr Umsteiger bei höherem Preis');
  });

  it('curve() = Abschluss mit dem anderen Preis; set() übernimmt ihn', () => {
    const pricer = networkPricer(STATE, PLAYER_ID);
    const curve = pricer.curve('r1', 'economy');
    for (const ratio of [0.6, 1, 1.4, 2.2]) {
      assert.ok(Math.abs(curve(ratio) - closeResult(withR1(ratio))) < 1e-6, `Preisniveau ${ratio}`);
    }
    pricer.set('r1', 'economy', 1.4);
    assert.ok(Math.abs(pricer.result() - closeResult(withR1(1.4))) < 1e-6);
    // Die nächste Kurve rechnet mit dem gesetzten Preis von r1.
    const r2 = pricer.curve('r2', 'economy');
    assert.ok(Math.abs(r2(1.1) - closeResult(modelGame(game([
      { ...ROUTES[0], ticketPrices: { economy: 1.4 * routeMarketFares(STATE, ROUTES[0]).economy } },
      { ...ROUTES[1], ticketPrices: { economy: 1.1 * routeMarketFares(STATE, ROUTES[1]).economy } },
    ]), ENV).state)) < 1e-6);
  });

  it('routeBestFares mit Netz: über dem Preis nur für Direktgäste, Netz-Ergebnis höher', () => {
    const planned: PlannedRoute = { route: { ...ROUTES[0], ticketPrices: undefined }, isNew: false, startMonth: M - 60 };
    const net = routeBestFares(STATE, planned).economy!;
    const direct = routeBestFares(STATE, planned, { network: false }).economy!;
    // Hier liegt er klar darüber (1,79 statt 1,62): Die freien Sitze füllen Umsteiger LHR–FRA–VIE.
    assert.ok(net.fareRatio > direct.fareRatio + 0.05, `${net.fareRatio} ≤ ${direct.fareRatio} + 0,05`);
    const curve = networkPricer(STATE, PLAYER_ID).curve('r1', 'economy');
    assert.ok(curve(net.fareRatio) > curve(direct.fareRatio));
  });

  it('plannedNetwork: Netz und Strecke mit Umsteigern wie der Abschluss; ohne Abflüge null', () => {
    const ratio = 2.2;
    const fare = ratio * routeMarketFares(STATE, ROUTES[0]).economy;
    const planned: PlannedRoute = { route: { ...ROUTES[0], ticketPrices: { economy: fare } }, isNew: false, startMonth: M - 60 };
    const net = plannedNetwork(STATE, planned)!;
    assert.ok(Math.abs(net.weeklyResult - closeResult(withR1(ratio))) < 1e-6);
    const ops = monthOperations({ ...withR1(ratio), disruptions: [] })[PLAYER_ID].routes.find((r) => r.routeId === 'r1')!;
    assert.ok(Math.abs(net.routeResult - ops.result) < 1e-6);
    assert.ok(net.routeTransferPassengers > 0 && Math.abs(net.routeTransferPassengers - ops.transferPassengers.economy) < 1e-6);
    assert.ok(Math.abs(net.routeLoadFactor - (ops.passengers.economy + ops.transferPassengers.economy) / ops.offeredSeats.economy) < 1e-9);
    assert.equal(plannedNetwork(STATE, { ...planned, route: { ...ROUTES[0], weeklyFlights: 0, schedule: [] } }), null);
  });
});

describe('E118: Auto adjust fares (`networkFareAdjuster`)', () => {
  it('jede Strecke einmal, ganze Dollar, Netz-Ergebnis nicht schlechter; gleiche Eingabe, gleiche Preise', () => {
    const run = () => {
      const adjuster = networkFareAdjuster(STATE, ROUTES);
      const out: Record<string, Record<string, number>> = {};
      for (let step = adjuster.next(); step; step = adjuster.next()) out[step.routeId] = step.prices;
      return { adjuster, out };
    };
    const { adjuster, out } = run();
    assert.deepEqual(adjuster.routeIds, ['r1', 'r2']);
    assert.deepEqual(Object.keys(out).sort(), ['r1', 'r2']);
    for (const prices of Object.values(out)) {
      assert.deepEqual(Object.keys(prices), ['economy']);
      assert.ok(Number.isInteger(prices.economy) && prices.economy >= 1);
    }
    assert.ok(adjuster.result() >= adjuster.before, `${adjuster.result()} < ${adjuster.before}`);
    assert.ok(out.r1.economy > 90, 'zu billig: der Preis steigt');
    assert.deepEqual(run().out, out);
  });

  it('result() = Abschluss im nächsten Monat mit den neuen Preisen (Alter + 1, ohne Störungen)', () => {
    const adjuster = networkFareAdjuster(STATE, ROUTES);
    const out: Record<string, Record<string, number>> = {};
    for (let step = adjuster.next(); step; step = adjuster.next()) out[step.routeId] = step.prices;
    const state = modelGame(game(ROUTES.map((r) => ({ ...r, ticketPrices: out[r.id] }))), ENV).state;
    const older: ModelState = { ...state, companies: state.companies.map((c) => ({ ...c, routes: c.routes.map((r) => ({ ...r, ageMonths: r.ageMonths + 1 })) })) };
    assert.ok(Math.abs(adjuster.result() - closeResult(older)) < 1e-6);
  });
});
