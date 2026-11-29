/**
 * "Sell unused slots" in the airport list: every slot the airline owns above
 * what its timetable uses, at every airport and for every aircraft class.
 *
 * The sale goes through applyInfrastructureChange, the one place that may
 * change slots, so stands shrink with the slots exactly as when selling one
 * by one on the airport page. The price is today's resale price
 * (slotSalePrice, model 5.10).
 */
import type { AirportInfrastructure } from './gameTypes';
import { applyInfrastructureChange } from './financeUtils';
import { slotSalePrice, type AirportPricing, type SlotKind } from './modelAirport';
import { getUsedWeeklySlots } from './scheduleUtils';

const KINDS: readonly SlotKind[] = ['regional', 'narrowbody', 'widebody'];

/** One line of the sale: unused slots of one class at one airport. */
export interface SlotSaleLine {
  airportId: string;
  kind: SlotKind;
  /** Slots sold. */
  count: number;
  /** Slots the timetable keeps using. */
  kept: number;
  unitPrice: number;
  /** Money in: count × unitPrice. */
  total: number;
}

export interface SlotSalePlan {
  lines: SlotSaleLine[];
  slots: number;
  total: number;
  /** The airports after the sale; only airports with a line are changed. */
  airportManagement: Record<string, AirportInfrastructure>;
}

type RouteLike = Parameters<typeof getUsedWeeklySlots>[0][number];

/**
 * What selling every unused slot would bring. Pure: nothing is changed until
 * the caller stores `airportManagement` and books `total`.
 */
export function planUnusedSlotSale(
  airportManagement: Record<string, AirportInfrastructure>,
  routes: readonly RouteLike[],
  fleet: readonly { registration: string; class: string }[],
  pricing: AirportPricing,
): SlotSalePlan {
  const fleetByReg = new Map(fleet.map(p => [p.registration, p]));
  const lines: SlotSaleLine[] = [];
  const next: Record<string, AirportInfrastructure> = { ...airportManagement };

  for (const airportId of Object.keys(airportManagement).sort()) {
    let infra = airportManagement[airportId];
    if (!infra?.slots) continue;
    for (const kind of KINDS) {
      const owned = Number(infra.slots[kind]) || 0;
      if (owned <= 0) continue;
      const used = getUsedWeeklySlots(routes as RouteLike[], fleetByReg, airportId, kind);
      if (owned <= used) continue;
      const unitPrice = slotSalePrice(kind, pricing);
      const result = applyInfrastructureChange({
        infra,
        type: 'slots',
        subType: kind,
        requestedAmount: -(owned - used),
        hubAutoUpgrade: false,
        autoBuyStands: false,
        availableSlots: 0,
        utilizedSlots: used,
        costPerUnit: 0,
        refundPerUnit: unitPrice,
      });
      if (result.actualAmount >= 0) continue;
      infra = result.infra;
      const count = -result.actualAmount;
      lines.push({ airportId, kind, count, kept: used, unitPrice, total: -result.cost });
    }
    if (infra !== airportManagement[airportId]) next[airportId] = infra;
  }

  return {
    lines,
    slots: lines.reduce((s, l) => s + l.count, 0),
    total: lines.reduce((s, l) => s + l.total, 0),
    airportManagement: next,
  };
}
