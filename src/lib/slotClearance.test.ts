import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { AirportInfrastructure } from './gameTypes';
import { slotBuyPrice, slotSalePrice, type AirportPricing } from './modelAirport';
import { planSlotPurchase, planUnusedSlotSale } from './slotClearance';

const PRICING: AirportPricing = { month: (1995 - 1960) * 12, completedResearch: [], milestoneSlotFactor: 1, rivalSlots: {} };

const infra = (slots: Partial<AirportInfrastructure['slots']>, stands: Partial<AirportInfrastructure['stands']> = {}): AirportInfrastructure => ({
  level: 1,
  slots: { regional: 0, narrowbody: 0, widebody: 0, ...slots },
  stands: { narrowbody: 0, widebody: 0, ...stands },
  desks: { normal: 1, self: 0 },
} as AirportInfrastructure);

const trips = (n: number) => Array.from({ length: n }, () => ({ isOneWay: false }));

describe('Unbenutzte Slots verkaufen', () => {
  const fleet = [{ registration: 'D-A', class: 'narrowbody' }];
  // 7 Hin- und Rückflüge FRA–LHR: je 7 Slots an beiden Enden.
  const routes = [{ id: 'r1', origin: 'FRA', destination: 'LHR', aircraft: 'D-A', schedule: trips(7) }];

  it('verkauft alles über dem Flugplan, je Flughafen und Klasse, zum Verkaufspreis', () => {
    const plan = planUnusedSlotSale(
      { FRA: infra({ narrowbody: 10, regional: 3 }), LHR: infra({ narrowbody: 7 }), CDG: infra({ widebody: 2 }) },
      routes, fleet, PRICING,
    );
    assert.deepEqual(
      plan.lines.map(l => [l.airportId, l.kind, l.count, l.kept]),
      [['CDG', 'widebody', 2, 0], ['FRA', 'regional', 3, 0], ['FRA', 'narrowbody', 3, 7]],
    );
    assert.equal(plan.slots, 8);
    const expected = 2 * slotSalePrice('widebody', PRICING) + 3 * slotSalePrice('regional', PRICING) + 3 * slotSalePrice('narrowbody', PRICING);
    assert.ok(Math.abs(plan.total - expected) < 1e-6);
    assert.equal(plan.airportManagement.FRA.slots.narrowbody, 7);
    assert.equal(plan.airportManagement.FRA.slots.regional, 0);
    assert.equal(plan.airportManagement.CDG.slots.widebody, 0);
  });

  it('lässt Flughäfen ohne Überschuss unverändert und kürzt Abstellplätze mit', () => {
    const lhr = infra({ narrowbody: 7 });
    const plan = planUnusedSlotSale({ FRA: infra({ narrowbody: 10 }, { narrowbody: 10 }), LHR: lhr }, routes, fleet, PRICING);
    assert.equal(plan.airportManagement.LHR, lhr);
    assert.equal(plan.airportManagement.FRA.stands.narrowbody, 7);
  });

  it('ohne Überschuss: leerer Plan', () => {
    const plan = planUnusedSlotSale({ FRA: infra({ narrowbody: 7 }), LHR: infra({ narrowbody: 7 }) }, routes, fleet, PRICING);
    assert.equal(plan.lines.length, 0);
    assert.equal(plan.total, 0);
  });
});

describe('Fehlende Slots für einen Flugzeugtausch kaufen', () => {
  it('kauft die fehlenden Slots zum Kaufpreis und legt sie an', () => {
    const plan = planSlotPurchase(
      [{ airportId: 'FRA', kind: 'regional', missing: 7 }, { airportId: 'LHR', kind: 'regional', missing: 4 }],
      { FRA: infra({}), LHR: infra({ regional: 3 }) }, PRICING, () => 5,
    );
    assert.equal(plan.possible, true);
    assert.equal(plan.slots, 11);
    assert.equal(plan.total, 11 * slotBuyPrice('regional', PRICING));
    assert.equal(plan.airportManagement.FRA.slots.regional, 7);
    assert.equal(plan.airportManagement.LHR.slots.regional, 7);
  });

  it('meldet, wenn der Flughafen nicht genug Slots hat, und ändert nichts', () => {
    const am = { FRA: infra({}) };
    const plan = planSlotPurchase([{ airportId: 'FRA', kind: 'narrowbody', missing: 5 }], am, { ...PRICING, rivalSlots: { FRA: 1e6 } }, () => 5);
    assert.equal(plan.possible, false);
    assert.match(plan.reason!, /FRA has no narrowbody slots for sale/);
    assert.equal(plan.airportManagement, am);
  });
});
