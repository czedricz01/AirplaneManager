import { clickOnKey } from '../lib/a11y';
import React, { useState, useMemo } from 'react';
import { Airport, getAirportStats } from '../data/airports';
// One shared list. This module used to build its own, letting moreAirports
// overwrite core entries, so the eight duplicate ids showed a different level
// and demand here than in the planner -- and it skipped the era adjustment
// entirely, so the demand column disagreed with what routes actually earned.
import { airports } from '../data/airportRegistry';

import { Search, ChevronDown, ChevronUp, Lock, Coins, Check } from 'lucide-react';
import { ViewHeader } from './ui/ViewHeader';
import { TableScrollContainer, Table, Thead, Th, Td } from './ui/Table';
import { Button } from './ui/Button';
import { Modal } from './ui/Modal';
import { slotCapacity, departingSeatsByAirport, deskState, NO_INFRASTRUCTURE, type AirportPricing } from '../lib/modelAirport';
import type { OwnedAircraft } from './MyFleetView';
import { holdingState } from '../lib/modelBridge';
import { formatCurrency, formatNumber } from '../lib/format';
import { planUnusedSlotSale, type SlotSalePlan } from '../lib/slotClearance';
import type { SimulatedRoute } from '../lib/gameTypes';

type SortField = 'id' | 'name' | 'business' | 'tourism' | 'level' | 'maxIcaoCode' | 'deskLoad';
type SortDir = 'asc' | 'desc';

interface Props {
  currentYear: number;
  onSelectAirport?: (airport: Airport) => void;
  airportManagement: Record<string, import('../lib/gameTypes').AirportInfrastructure>;
  /** The rivals' slots per airport and the month (model, E50): the free slots are what is left of the shared pool. */
  pricing: Pick<AirportPricing, 'rivalSlots' | 'expansions'>;
  /** Why an airport is closed at the airline's rank, or null when it is open; see airportAccess.ts. */
  airportLock?: (airport: Airport) => string | null;
  /** For "Sell unused slots": the timetable decides which slots are in use. Without `onSellSlots` no button. */
  routes?: readonly SimulatedRoute[];
  fleet?: readonly OwnedAircraft[];
  fullPricing?: AirportPricing;
  /** Stores the airports after the sale and books the money. */
  onSellSlots?: (plan: SlotSalePlan) => void;
}

const SLOT_KIND_LABEL = { regional: 'Regional', narrowbody: 'Narrowbody', widebody: 'Widebody' } as const;

/** The lines of a slot sale as a small table. */
function SlotSaleTable({ plan }: { plan: SlotSalePlan }) {
  return (
    <table className="w-full text-xs">
      <thead>
        <tr className="text-2xs font-label uppercase tracking-label text-muted text-left border-b border-line">
          <th className="py-1.5 pr-2">Airport</th>
          <th className="py-1.5 pr-2">Class</th>
          <th className="py-1.5 pr-2 text-right">Sold</th>
          <th className="py-1.5 pr-2 text-right">Kept (in use)</th>
          <th className="py-1.5 text-right">Proceeds</th>
        </tr>
      </thead>
      <tbody>
        {plan.lines.map(l => (
          <tr key={`${l.airportId}-${l.kind}`} className="border-b border-line/60">
            <td className="py-1.5 pr-2 font-mono text-ink">{l.airportId}</td>
            <td className="py-1.5 pr-2">{SLOT_KIND_LABEL[l.kind]}</td>
            <td className="py-1.5 pr-2 text-right font-mono">{formatNumber(l.count)}</td>
            <td className="py-1.5 pr-2 text-right font-mono text-muted">{formatNumber(l.kept)}</td>
            <td className="py-1.5 text-right font-mono">{formatCurrency(l.total)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-semibold">
          <td className="pt-2" colSpan={2}>Total</td>
          <td className="pt-2 text-right font-mono">{formatNumber(plan.slots)}</td>
          <td />
          <td className="pt-2 text-right font-mono">{formatCurrency(plan.total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}

function AirportsViewImpl({ currentYear, onSelectAirport, airportManagement, pricing, airportLock, routes, fleet, fullPricing, onSellSlots }: Props) {
  // The sale: first a preview to confirm, then what was sold.
  const [salePreview, setSalePreview] = useState<SlotSalePlan | null>(null);
  const [saleDone, setSaleDone] = useState<SlotSalePlan | null>(null);
  const canSell = !!(onSellSlots && routes && fleet && fullPricing);
  const openSalePreview = () => {
    if (!canSell) return;
    setSalePreview(planUnusedSlotSale(airportManagement, routes!, fleet!, fullPricing!));
  };
  const confirmSale = () => {
    if (!salePreview || !canSell) return;
    // Worked out again on the current state, in case something changed while the preview was open.
    const plan = planUnusedSlotSale(airportManagement, routes!, fleet!, fullPricing!);
    if (plan.lines.length > 0) onSellSlots!(plan);
    setSalePreview(null);
    setSaleDone(plan);
  };

  const [search, setSearch] = useState("");
  const [icaoFilter, setIcaoFilter] = useState<string>("All");
  const [sortField, setSortField] = useState<SortField>('id');
  const [sortDir, setSortDir] = useState<SortDir>('asc');

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDir('asc');
    }
  };

  const getSortIcon = (field: SortField) => {
    if (sortField !== field) return null;
    return sortDir === 'asc' ? <ChevronUp size={12} className="inline ml-1" /> : <ChevronDown size={12} className="inline ml-1" />;
  };

  /**
   * Row windowing.
   *
   * The table drew all 562 airports at once -- about 4,500 DOM nodes -- and did
   * it again on every parent state change. Only the rows near the viewport are
   * rendered now; spacer rows above and below keep the scrollbar honest. Row
   * height is fixed by the cell padding, so a constant is enough and no
   * measurement pass is needed.
   */
  // A table row: 44 px (Td's h-11) and its 1 px line.
  const ROW_HEIGHT = 45;
  const OVERSCAN = 8;
  const scrollRef = React.useRef<HTMLDivElement>(null);
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(800);

  React.useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const measure = () => setViewportHeight(el.clientHeight || 800);
    measure();
    const onScroll = () => setScrollTop(el.scrollTop);
    el.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', measure);
    return () => {
      el.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', measure);
    };
  }, []);

  // Check-in desk load per airport (model 2.6.3), the same figure as in the airport detail view.
  // Worked out once for all airports; 0 where you have no departures.
  const deskLoads = useMemo(() => {
    const seats = departingSeatsByAirport(routes ?? [], fleet ?? []);
    const loads = new Map<string, { seats: number; load: number }>();
    for (const a of airports) {
      const dep = seats.get(a.id) ?? 0;
      const desks = holdingState(airportManagement[a.id] ?? NO_INFRASTRUCTURE).desks;
      loads.set(a.id, { seats: dep, load: deskState(desks, dep).load });
    }
    return loads;
  }, [routes, fleet, airportManagement]);

  const filteredAndSortedAirports = useMemo(() => {
    let result = airports;
    
    if (icaoFilter !== "All") {
      result = result.filter(a => a.maxIcaoCode === icaoFilter);
    }
    
    if (search) {
      const lowerSearch = search.toLowerCase();
      result = result.filter(a => 
        a.id.toLowerCase().includes(lowerSearch) || 
        a.name.toLowerCase().includes(lowerSearch)
      );
    }
    
    // Copy first: with no filter active `result` is the module-level airports
    // array, and sorting it in place destroyed the default order for the whole
    // session — including for every other view that reads it.
    return [...result].sort((a, b) => {
      let valA: any = a[sortField as keyof Airport];
      let valB: any = b[sortField as keyof Airport];

      if (sortField === 'business') {
         valA = getAirportStats(a, currentYear).business;
         valB = getAirportStats(b, currentYear).business;
      } else if (sortField === 'tourism') {
         valA = getAirportStats(a, currentYear).tourism;
         valB = getAirportStats(b, currentYear).tourism;
      } else if (sortField === 'deskLoad') {
         // No desk but departures = Infinity: overloaded, so it sorts to the top when descending.
         valA = deskLoads.get(a.id)?.load ?? 0;
         valB = deskLoads.get(b.id)?.load ?? 0;
      }

      if (valA < valB) return sortDir === 'asc' ? -1 : 1;
      if (valA > valB) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    // icaoFilter was missing here, so choosing an ICAO class changed nothing.
  }, [search, icaoFilter, sortField, sortDir, currentYear, deskLoads]);

  // A narrower result keeps the old scroll offset otherwise, and the window of
  // rendered rows then starts past the end of the list: an empty table.
  React.useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
    setScrollTop(0);
  }, [search, icaoFilter]);

  const totalRows = filteredAndSortedAirports.length;
  const firstVisible = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const lastVisible = Math.min(
    totalRows,
    Math.ceil((scrollTop + viewportHeight) / ROW_HEIGHT) + OVERSCAN
  );
  const visibleRows = filteredAndSortedAirports.slice(firstVisible, lastVisible);
  const padTop = firstVisible * ROW_HEIGHT;
  const padBottom = Math.max(0, (totalRows - lastVisible) * ROW_HEIGHT);

  return (
    <div className="w-full h-full text-ink px-3 py-3 lg:px-4 lg:py-4 short:py-1.5 flex flex-col font-sans overflow-hidden relative">
      <ViewHeader
        title="Airports"
        right={
          <div className="flex gap-2 md:gap-4 items-center">
            {canSell && (
              <Button
                icon={<Coins size={14} />}
                onClick={openSalePreview}
                title="Sell every slot your timetable does not use, at every airport"
                className="shrink-0"
              >
                <span className="hidden md:inline">Sell unused slots</span>
                <span className="md:hidden">Sell slots</span>
              </Button>
            )}
            <div className="relative w-32 md:w-40 shrink-0">
              <select
                value={icaoFilter}
                onChange={(e) => setIcaoFilter(e.target.value)}
                className="w-full bg-ground/40 border border-line rounded-sm py-2 pl-4 pr-8 text-sm text-ink focus:outline-none focus:border-accent/50 transition-colors appearance-none cursor-pointer"
              >
                <option value="All">All ICAO</option>
                {['A', 'B', 'C', 'D', 'E', 'F'].map(cls => (
                  <option key={cls} value={cls}>Class {cls}</option>
                ))}
              </select>
              <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-muted">
                <ChevronDown size={14} />
              </div>
            </div>
            <div className="relative flex-1 min-w-0 md:flex-none md:w-72">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <Search size={16} className="text-muted" />
              </div>
              <input
                type="text"
                className="w-full bg-ground/40 border border-line rounded-sm py-2 pl-10 pr-4 text-sm text-ink focus:outline-none focus:border-accent/50 transition-colors"
                placeholder="Search IATA or name..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        }
      />

      <TableScrollContainer ref={scrollRef}>
        {/* A minimum width on phones, upright or sideways, so the columns
            scroll sideways instead of being squeezed into each other. Between
            md and lg the desktop layout is scaled from 1280px (lib/layout.ts),
            which is wider than this minimum, so only phones are affected. */}
        <Table className="short:min-w-[720px] table-fixed rail:table-auto">
          <Thead>
            <Th first className="w-14 rail:w-auto" sortable onClick={() => toggleSort('id')}>IATA {getSortIcon('id')}</Th>
            <Th sortable onClick={() => toggleSort('name')}>Name {getSortIcon('name')}</Th>
            <Th className="w-16 rail:w-auto" sortable onClick={() => toggleSort('level')}>Level {getSortIcon('level')}</Th>
            <Th className="hidden rail:table-cell" sortable onClick={() => toggleSort('maxIcaoCode')}>ICAO {getSortIcon('maxIcaoCode')}</Th>
            <Th className="hidden rail:table-cell" sortable={false}>Slots free / total</Th>
            <Th className="hidden rail:table-cell" sortable onClick={() => toggleSort('deskLoad')}>Check-in load {getSortIcon('deskLoad')}</Th>
            <Th className="w-14 rail:w-auto" sortable onClick={() => toggleSort('business')}><span className="rail:hidden">Bus.</span><span className="hidden rail:inline">Business (k pax/yr)</span> {getSortIcon('business')}</Th>
            <Th className="w-14 rail:w-auto" sortable onClick={() => toggleSort('tourism')}><span className="rail:hidden">Tour.</span><span className="hidden rail:inline">Tourism (k pax/yr)</span> {getSortIcon('tourism')}</Th>
          </Thead>
          <tbody>
            {filteredAndSortedAirports.length === 0 ? (
              <tr>
                 <td colSpan={8} className="text-center py-16 text-muted uppercase tracking-label">
                   No airports match your search.
                 </td>
               </tr>
            ) : (
              <>
              {padTop > 0 && <tr style={{ height: padTop }} aria-hidden="true"><td colSpan={8} /></tr>}
              {visibleRows.map((airport, idx) => {
                const stats = getAirportStats(airport, currentYear);
                const businessDemand = stats.business;
                const tourismDemand = stats.tourism;
                // One pool per airport for every airline (model 5.10, E50): your slots and the rivals' bought slots.
                const slots = slotCapacity(airport.id, airport.level, airportManagement[airport.id], pricing);
                const lock = airportLock?.(airport) ?? null;
                const desk = deskLoads.get(airport.id);
                const deskLoadPct = (desk?.load ?? 0) * 100;

                return (
                  <tr
                    key={`${airport.id}-${firstVisible + idx}`}
                    title={lock ?? undefined}
                    className={`border-b border-line hover:bg-raised transition-colors text-muted cursor-pointer ${lock ? 'opacity-60' : ''}`} tabIndex={0} onKeyDown={clickOnKey}
                    onClick={() => onSelectAirport?.(airport)}
                  >
                    <Td className="pl-3 font-mono font-medium text-ink">
                      {airport.id}
                    </Td>
                    <Td className="truncate">{airport.name}</Td>
                    <Td className="text-xs font-mono">
                      {airport.level}
                      {lock && <Lock size={11} className="inline ml-1.5 text-bad" aria-label="Closed at your rank" />}
                    </Td>
                    <Td className="hidden rail:table-cell text-xs font-mono">{airport.maxIcaoCode}</Td>
                    <Td className="hidden rail:table-cell text-xs font-mono">{slots.free} <span className="text-muted">/</span> {slots.total}</Td>
                    <Td className={`hidden rail:table-cell text-xs font-mono ${deskLoadPct > 100 ? 'text-bad' : ''}`}>
                      {desk && desk.seats > 0 ? (Number.isFinite(deskLoadPct) ? `${formatNumber(deskLoadPct, 0)}%` : 'no desk') : '–'}
                    </Td>
                    <Td className="text-xs font-mono">{formatNumber(businessDemand)}</Td>
                    <Td className="text-xs font-mono">{formatNumber(tourismDemand)}</Td>
                  </tr>
                );
              })}
              {padBottom > 0 && <tr style={{ height: padBottom }} aria-hidden="true"><td colSpan={8} /></tr>}
              </>
            )}
          </tbody>
        </Table>
      </TableScrollContainer>

      {salePreview && (
        <Modal
          open
          onClose={() => setSalePreview(null)}
          size="xl"
          title="Sell unused slots"
          icon={<Coins size={18} />}
          footer={salePreview.lines.length > 0 ? (
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setSalePreview(null)}>Cancel</Button>
              <Button variant="primary" onClick={confirmSale}>Sell {formatNumber(salePreview.slots)} slots for {formatCurrency(salePreview.total)}</Button>
            </div>
          ) : undefined}
        >
          {salePreview.lines.length === 0 ? (
            <p className="text-sm text-muted">Every slot you own is used by your timetable. There is nothing to sell.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-2xs text-muted leading-relaxed">
                These slots are not used by any of your flights. They are sold at today's resale price; stands above
                the new slot count go with them. Slots in use stay.
              </p>
              <SlotSaleTable plan={salePreview} />
            </div>
          )}
        </Modal>
      )}

      {saleDone && (
        <Modal
          open
          onClose={() => setSaleDone(null)}
          size="xl"
          title="Slots sold"
          icon={<Check size={18} />}
          footer={<div className="flex justify-end"><Button variant="primary" onClick={() => setSaleDone(null)}>OK</Button></div>}
        >
          {saleDone.lines.length === 0 ? (
            <p className="text-sm text-muted">Nothing was sold: all your slots are in use now.</p>
          ) : (
            <div className="flex flex-col gap-3">
              <p className="text-sm">
                You sold {formatNumber(saleDone.slots)} slots at {new Set(saleDone.lines.map(l => l.airportId)).size} airports
                for {formatCurrency(saleDone.total)}.
              </p>
              <SlotSaleTable plan={saleDone} />
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

/**
 * Memoised: this view stays mounted while App re-renders for unrelated state
 * (messages, dialogs, settings), and it only needs to redraw when its own
 * props change. App passes stable callbacks for exactly this reason.
 */
export const AirportsView = React.memo(AirportsViewImpl);
