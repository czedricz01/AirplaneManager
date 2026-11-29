/**
 * "Change aircraft": the one dialog that puts routes on another aircraft.
 *
 * It opens from the aircraft page (every route of the aircraft ticked) and
 * from the route page (only that route ticked). The player ticks the routes
 * to move and picks the new aircraft from one list:
 *
 *   - "Fits": it can take them over now. If it is busy at the current
 *     times, all moved flights shift together to the nearest free time; if
 *     that cannot work (a longer turnaround, regional to narrowbody), each
 *     flight is re-timed on its own and those that no longer fit are dropped
 *     ("fewer flights", shown before the click).
 *   - "Needs slots": only slots of its class are missing (a change of class,
 *     e.g. regional to narrowbody). One button buys them and moves the routes.
 *   - "Not possible": range, runway, hub or no free time; the reasons are listed.
 *
 * The rules live in lib/aircraftAssignment, the slot purchase in
 * lib/slotClearance; this file only shows what they decide.
 */
import { useMemo, useState } from 'react';
import { AlertTriangle, ArrowLeftRight, Check, Clock, Coins, Info } from 'lucide-react';
import type { OwnedAircraft } from './MyFleetView';
import { Badge } from './ui/Badge';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { airportsMapAdjusted } from '../data/airportRegistry';
import { formatCurrency, formatNumber, routeFlightNumber } from '../lib/format';
import type { AirportInfrastructure } from '../lib/gameTypes';
import type { AirportPricing } from '../lib/modelAirport';
import { planSlotPurchase, type SlotPurchasePlan } from '../lib/slotClearance';
import {
  AssignmentCheck,
  AssignmentContext,
  RouteLike,
  RoutePatch,
  checkReassignment,
  routesOf,
  seatCount,
  weeklyUtilisation
} from '../lib/aircraftAssignment';

/** What the check found: first what stops the move, then what changes with it. */
export function CheckDetails({ check, hideSlots = false }: { check: AssignmentCheck; hideSlots?: boolean }) {
  const issues = hideSlots ? check.issues.filter(i => i.kind !== 'slots') : check.issues;
  return (
    <div className="flex flex-col gap-1.5">
      {issues.map((issue, i) => (
        <div key={`i${i}`} className="flex gap-2 items-start text-2xs text-bad leading-snug">
          <AlertTriangle size={12} className="shrink-0 mt-0.5" />
          <span>{issue.message}</span>
        </div>
      ))}
      {check.notes.map((note, i) => (
        <div key={`n${i}`} className="flex gap-2 items-start text-2xs text-muted leading-snug">
          {note.kind === 'times' || note.kind === 'flights' ? <Clock size={12} className="shrink-0 mt-0.5" /> : <Info size={12} className="shrink-0 mt-0.5" />}
          <span>{note.message}</span>
        </div>
      ))}
    </div>
  );
}

type Verdict = 'fits' | 'slots' | 'no';

interface Candidate {
  plane: OwnedAircraft;
  check: AssignmentCheck;
  verdict: Verdict;
  /** Only for 'slots': the purchase that makes it fit. */
  purchase?: SlotPurchasePlan;
  /** Only the timetable stands in the way: the player may pick the times in the editor. */
  timesOnly: boolean;
}

const VERDICT_ORDER: Record<Verdict, number> = { fits: 0, slots: 1, no: 2 };

export interface ChangeAircraftDialogProps {
  /** The aircraft the routes come from. */
  source: OwnedAircraft;
  /** Routes ticked when the dialog opens; every route of the aircraft when left out. */
  initialRouteIds?: readonly string[];
  fleet: OwnedAircraft[];
  routes: RouteLike[];
  airportManagement: Record<string, AirportInfrastructure>;
  airlineCode?: string;
  /** Prices and the shared slot pool, for buying missing slots. */
  pricing: AirportPricing;
  capital: number;
  /** Stores the moved routes, and buys the slots first when `purchase` is given. */
  onApply: (patches: RoutePatch[], note: string, purchase?: SlotPurchasePlan) => void;
  /** One route only: opens the timetable editor to pick the times on `registration` by hand. */
  onPickTimes?: (routeId: string, registration: string) => void;
  onClose: () => void;
}

export function ChangeAircraftDialog({
  source, initialRouteIds, fleet, routes, airportManagement, airlineCode = '', pricing, capital, onApply, onPickTimes, onClose
}: ChangeAircraftDialogProps) {
  const own = useMemo(() => routesOf(routes, source.registration), [routes, source.registration]);
  const [ticked, setTicked] = useState<Set<string>>(
    () => new Set(initialRouteIds && initialRouteIds.length > 0 ? initialRouteIds : own.map(r => r.id))
  );
  const moving = useMemo(() => own.filter(r => ticked.has(r.id)), [own, ticked]);
  const [selectedReg, setSelectedReg] = useState<string | null>(null);
  const [showImpossible, setShowImpossible] = useState(false);

  const ctx: AssignmentContext = useMemo(
    () => ({ fleet, routes, airports: airportsMapAdjusted, airportManagement, airlineCode }),
    [fleet, routes, airportManagement, airlineCode]
  );

  const candidates = useMemo<Candidate[]>(() => {
    if (moving.length === 0) return [];
    const airportSize = (id: string) => airportsMapAdjusted.get(id)?.level ?? 1;
    return fleet
      .filter(p => p.registration !== source.registration)
      .map(plane => {
        const check = checkReassignment(moving, plane, ctx, { allowShift: true, allowRepack: true });
        const blocking = check.issues.filter(i => i.kind !== 'slots');
        const slotIssues = check.issues.filter(i => i.kind === 'slots' && i.airportId && i.slotKind && i.missing);
        let verdict: Verdict = check.ok ? 'fits' : 'no';
        let purchase: SlotPurchasePlan | undefined;
        if (!check.ok && blocking.length === 0 && slotIssues.length === check.issues.length) {
          purchase = planSlotPurchase(
            slotIssues.map(i => ({ airportId: i.airportId!, kind: i.slotKind!, missing: i.missing! })),
            airportManagement, pricing, airportSize
          );
          verdict = 'slots';
        }
        const timesOnly = !check.ok && check.issues.every(i => i.kind === 'timetable');
        return { plane, check, verdict, purchase, timesOnly };
      })
      .sort((a, b) =>
        VERDICT_ORDER[a.verdict] - VERDICT_ORDER[b.verdict]
        || weeklyUtilisation(routes, a.plane.registration) - weeklyUtilisation(routes, b.plane.registration)
        || a.plane.registration.localeCompare(b.plane.registration)
      );
  }, [moving, fleet, source.registration, ctx, airportManagement, pricing, routes]);

  const possible = candidates.filter(c => c.verdict !== 'no');
  const impossible = candidates.filter(c => c.verdict === 'no');

  const toggle = (id: string) => setTicked(prev => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const apply = (c: Candidate, withPurchase: boolean) => {
    const n = c.check.patches.length;
    const what = n === 1 ? `${routeLabel(moving[0], airlineCode)}` : `${n} routes of ${source.registration}`;
    const bought = withPurchase && c.purchase ? ` (bought ${c.purchase.slots} slots for ${formatCurrency(c.purchase.total)})` : '';
    onApply(c.check.patches, `${c.plane.registration} now flies ${what}${bought}`, withPurchase ? c.purchase : undefined);
    onClose();
  };

  const row = (c: Candidate) => {
    const selected = c.plane.registration === selectedReg;
    const badge = c.verdict === 'fits'
      ? c.check.notes.some(n => n.kind === 'flights')
        ? <Badge tone="warn"><Check size={10} /> Fits · fewer flights</Badge>
        : <Badge tone="good"><Check size={10} /> Fits{c.check.notes.some(n => n.kind === 'times') ? ' · new times' : ''}</Badge>
      : c.verdict === 'slots'
        ? <Badge tone="warn"><Coins size={10} /> {c.purchase!.slots} slots · {formatCurrency(c.purchase!.total)}</Badge>
        : <Badge tone="neutral">Not possible</Badge>;
    return (
      <div key={c.plane.registration} className={`border rounded-sm ${selected ? 'border-accent bg-accent/5' : 'border-line bg-ground/30'}`}>
        <button
          type="button"
          onClick={() => setSelectedReg(selected ? null : c.plane.registration)}
          className="w-full text-left px-3 py-2 flex items-center gap-3 hover:bg-raised/40 transition-colors"
          aria-expanded={selected}
        >
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono font-semibold text-ink">{c.plane.registration}</span>
              <span className="text-2xs text-muted truncate">{c.plane.manufacturer} {c.plane.type}</span>
            </div>
            <div className="text-2xs font-label uppercase tracking-label text-muted mt-0.5 flex flex-wrap gap-x-3">
              <span>{c.plane.class}</span>
              <span>{seatCount(c.plane)} seats</span>
              <span>{formatNumber(c.plane.maxRange)} km</span>
              <span>Hub {c.plane.hubId || 'none'}</span>
              <span>{Math.round(weeklyUtilisation(routes, c.plane.registration) * 100)}% of week booked</span>
            </div>
          </div>
          <div className="shrink-0">{badge}</div>
        </button>
        {selected && (
          <div className="px-3 pb-3 pt-1 flex flex-col gap-3 border-t border-line/60">
            {c.check.issues.length === 0 && c.check.notes.length === 0
              ? <div className="text-2xs text-good">No problems found. The flights keep their times.</div>
              : <CheckDetails check={c.check} hideSlots={c.verdict === 'slots'} />}

            {c.verdict === 'slots' && c.purchase && (
              <div className="flex flex-col gap-1 text-2xs">
                <span className="text-muted">The {c.plane.class.toLowerCase()} needs slots of its own class:</span>
                {c.purchase.lines.map(l => (
                  <div key={`${l.airportId}-${l.kind}`} className="flex justify-between gap-3 font-mono">
                    <span>{l.airportId} · {l.missing} {l.kind}</span>
                    <span>{formatCurrency(l.total)}</span>
                  </div>
                ))}
                {!c.purchase.possible && <span className="text-bad">{c.purchase.reason}</span>}
              </div>
            )}

            <div className="flex flex-wrap gap-2">
              {c.verdict === 'fits' && (
                <Button variant="primary" icon={<ArrowLeftRight size={12} />} onClick={() => apply(c, false)}>
                  Move to {c.plane.registration}
                </Button>
              )}
              {c.verdict === 'slots' && c.purchase && (
                <Button
                  variant="primary"
                  icon={<Coins size={12} />}
                  disabled={!c.purchase.possible || capital < c.purchase.total}
                  title={capital < c.purchase.total ? `You have ${formatCurrency(capital)}.` : undefined}
                  onClick={() => apply(c, true)}
                >
                  Buy {c.purchase.slots} slots ({formatCurrency(c.purchase.total)}) and move
                </Button>
              )}
              {onPickTimes && moving.length === 1 && (c.verdict === 'fits' || c.timesOnly) && (
                <Button
                  icon={<Clock size={12} />}
                  onClick={() => { onClose(); onPickTimes(moving[0].id, c.plane.registration); }}
                >
                  Choose times myself
                </Button>
              )}
            </div>
            {c.verdict === 'slots' && c.purchase && capital < c.purchase.total && (
              <span className="text-2xs text-bad">Not enough cash: you have {formatCurrency(capital)}.</span>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <Modal open layer="top" onClose={onClose} size="xl" title={`Change aircraft · ${source.registration}`} icon={<ArrowLeftRight size={18} />}>
      <div className="flex flex-col gap-4">
        {/* 1. Which routes */}
        <section className="flex flex-col gap-2">
          <h4 className="text-2xs font-label uppercase tracking-label text-muted">1 · Routes to move</h4>
          {own.length === 0 ? (
            <p className="text-2xs text-muted">{source.registration} flies no routes.</p>
          ) : (
            <div className="flex flex-col gap-1">
              {own.map(r => (
                <label key={r.id} className="flex items-center gap-3 px-3 py-1.5 border border-line rounded-sm bg-ground/30 cursor-pointer hover:border-rule text-xs">
                  <input type="checkbox" checked={ticked.has(r.id)} onChange={() => toggle(r.id)} className="accent-[var(--color-accent)]" />
                  <span className="font-mono text-ink w-20">{routeFlightNumber(r, airlineCode)}</span>
                  <span className="font-mono">{r.origin}–{r.destination}</span>
                  <span className="ml-auto text-2xs text-muted font-mono">{r.schedule?.length || 0}/wk</span>
                </label>
              ))}
            </div>
          )}
        </section>

        {/* 2. Which aircraft */}
        <section className="flex flex-col gap-2">
          <h4 className="text-2xs font-label uppercase tracking-label text-muted">2 · New aircraft</h4>
          {moving.length === 0 ? (
            <p className="text-2xs text-muted">Tick at least one route.</p>
          ) : (
            <>
              <p className="text-2xs text-muted leading-relaxed">
                Flights keep their times where the aircraft is free. Otherwise they move to the nearest free time, and
                with a longer turnaround (e.g. regional to narrowbody) the timetable is re-timed flight by flight; any
                flight that no longer fits is listed before you confirm.
              </p>
              {possible.length === 0 ? (
                <div className="p-4 border border-line bg-ground/30 text-2xs text-muted text-center">
                  No aircraft in your fleet can take {moving.length === 1 ? 'this route' : 'these routes'}.
                </div>
              ) : (
                <div className="flex flex-col gap-2">{possible.map(row)}</div>
              )}
              {impossible.length > 0 && (
                <div className="flex flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => setShowImpossible(v => !v)}
                    className="self-start text-2xs font-label uppercase tracking-label text-muted hover:text-ink"
                  >
                    {showImpossible ? 'Hide' : 'Show'} {impossible.length} aircraft that cannot take {moving.length === 1 ? 'it' : 'them'}
                  </button>
                  {showImpossible && <div className="flex flex-col gap-2 opacity-80">{impossible.map(row)}</div>}
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </Modal>
  );
}

function routeLabel(route: RouteLike, airlineCode: string): string {
  const num = route.schedule?.[0]?.flightNumOut;
  return `${num ? `${route.airlineCode || airlineCode}${num} ` : ''}${route.origin}-${route.destination}`;
}
