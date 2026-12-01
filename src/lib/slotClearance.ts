/**
 * Bulk slot trades.
 *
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
import { infraAvailability, NO_INFRASTRUCTURE, slotBuyPrice, slotCapacity, slotSalePrice, type AirportPricing, type SlotKind } from './modelAirport';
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
      const unitPrice = slotSalePrice(kind, pricing, airportId);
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

// --- Buying the slots a move of routes needs ------------------------------------------

/** Slots one airport is short of, as checkReassignment reports them. */
export interface SlotNeed {
  airportId: string;
  kind: SlotKind;
  missing: number;
}

export interface SlotPurchaseLine extends SlotNeed {
  unitPrice: number;
  total: number;
  /** Slots of the shared pool still for sale there (model 5.10, E50). */
  available: number;
}

export interface SlotPurchasePlan {
  lines: SlotPurchaseLine[];
  slots: number;
  total: number;
  /** Every airport has enough slots for sale. */
  possible: boolean;
  /** Why not, for the first airport that falls short. */
  reason?: string;
  /** The airports after the purchase (only when possible). */
  airportManagement: Record<string, AirportInfrastructure>;
}

/**
 * What buying the missing slots costs, and the airports after it. Buys
 * through applyInfrastructureChange like the airport page, with the same
 * stand rules (a stand with every slot from management tier 2 or with
 * auto-buy). Pure.
 */
export function planSlotPurchase(
  needs: readonly SlotNeed[],
  airportManagement: Record<string, AirportInfrastructure>,
  pricing: AirportPricing,
  airportSize: (airportId: string) => number,
): SlotPurchasePlan {
  const next: Record<string, AirportInfrastructure> = { ...airportManagement };
  const lines: SlotPurchaseLine[] = [];
  let reason: string | undefined;
  for (const need of needs) {
    if (need.missing <= 0) continue;
    const infra = next[need.airportId] ?? NO_INFRASTRUCTURE;
    const size = airportSize(need.airportId);
    const avail = infraAvailability(size, pricing.month);
    const available = need.kind === 'widebody' && !avail.widebodySlots
      ? 0
      : slotCapacity(need.airportId, size, infra, pricing).free;
    const unitPrice = slotBuyPrice(need.kind, pricing, need.airportId);
    lines.push({ ...need, unitPrice, total: unitPrice * need.missing, available });
    if (available < need.missing) {
      reason ??= available === 0
        ? `${need.airportId} has no ${need.kind} slots for sale.`
        : `${need.airportId} has only ${available} ${need.kind} slots for sale, ${need.missing} are needed.`;
      continue;
    }
    const result = applyInfrastructureChange({
      infra,
      type: 'slots',
      subType: need.kind,
      requestedAmount: need.missing,
      hubAutoUpgrade: infra.level >= 2,
      autoBuyStands: !!infra.autoBuyStands,
      standsAvailable: avail.stands,
      availableSlots: available,
      utilizedSlots: 0,
      costPerUnit: unitPrice,
    });
    next[need.airportId] = result.infra;
  }
  const possible = !reason;
  return {
    lines,
    slots: lines.reduce((s, l) => s + l.missing, 0),
    total: lines.reduce((s, l) => s + l.total, 0),
    possible,
    ...(reason ? { reason } : {}),
    airportManagement: possible ? next : airportManagement,
  };
}
