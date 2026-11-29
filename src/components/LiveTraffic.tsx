import React, { useMemo } from 'react';
import { AircraftLink, AirportLink, RivalLink, RouteLink } from './ui/EntityLink';
import { Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import { getRoutePath } from '../lib/geoUtils';
import { aircraftList } from "../data/aircraft";
import { MAP_YELLOW, MAP_CONGESTION_COLORS, TOKENS, isHexColor } from '../lib/theme';

interface LiveTrafficProps {
  routes: any[];
  aiRoutes: any[];
  airports: any[];
  /** World copies to draw on, e.g. [-360, 0, 360]. */
  offsets?: number[];
  fleet?: any[];
  /** The player's brand colour. Rival aircraft wear their airline's (route.airlineColor). */
  playerColor?: string;
}

const PLANE_STROKE = TOKENS.ground;

// Plain SVG strings rather than react-dom/server: this used to run a full React
// server render for every marker on every tick.
function getPlaneSvgPath(aircraftId: string, planeClass: string, icaoClass: string): { d: string; stroke: number; extra?: string } {
  const id = (aircraftId || '').toLowerCase();
  const scaleClass = (planeClass || 'narrowbody').toLowerCase();

  // Flightradar24-style silhouettes: a slender fuselage and a thin stroke read as
  // a precise vector glyph. The old 1.1-1.3 stroke on a ~3-unit-wide fuselage made
  // every marker look like a bold cartoon blob instead of a clean aircraft icon.

  // 1. Sleek delta wing: Concorde
  if (id === 'concorde') {
    return {
      d: "M16,1 L14.6,12 L1,24 L14.6,21.5 L14.6,28 L11.5,29.8 L11.5,30.6 L16,30.1 L20.5,30.6 L20.5,29.8 L17.4,28 L17.4,21.5 L31,24 L17.4,12 Z",
      stroke: 0.5,
      extra: '<path d="M16,4 L16,10" stroke="#000" stroke-width="0.4" opacity="0.35" />'
    };
  }

  // 2. Giant Quad-Engine Heavy Jumbo (A380, B747)
  if (icaoClass === 'F' || icaoClass === 'E' || id.includes('380') || id.includes('747')) {
    return {
      d: "M16,1 C15,1 14.4,4 14.4,10 L14.4,13.2 L0,18.5 L0,21 L14.4,19 L14.4,27 L5.5,29 L5.5,30.4 L16,29.5 L26.5,30.4 L26.5,29 L17.6,27 L17.6,19 L32,21 L32,18.5 L17.6,13.2 L17.6,10 C17.6,4 17,1 16,1 Z",
      stroke: 0.5
    };
  }

  // 3. Widebody Dual-Engine Heavy (B777, B787, A350, A330)
  if (scaleClass === 'widebody' || icaoClass === 'D') {
    return {
      d: "M16,1.5 C15.1,1.5 14.6,4 14.6,9.5 L14.6,14 L0.5,18.8 L0.5,21 L14.6,19.2 L14.6,27 L6.5,29 L6.5,30.4 L16,29.5 L25.5,30.4 L25.5,29 L17.4,27 L17.4,19.2 L31.5,21 L31.5,18.8 L17.4,14 L17.4,9.5 C17.4,4 16.9,1.5 16,1.5 Z",
      stroke: 0.5
    };
  }

  // 4. Regional Jets / Turboprops (ATR, CRJ, ERJ, etc.)
  if (scaleClass === 'regional' || icaoClass === 'A' || icaoClass === 'B') {
    return {
      d: "M16,2.5 C15.3,2.5 14.9,4 14.9,9 L14.9,13 L3,15 L3,17 L14.9,16.3 L14.9,24.8 L8.5,26.6 L8.5,28 L16,27.2 L23.5,28 L23.5,26.6 L17.1,24.8 L17.1,16.3 L29,17 L29,15 L17.1,13 L17.1,9 C17.1,4 16.7,2.5 16,2.5 Z",
      stroke: 0.45
    };
  }

  // 5. Narrowbody Jets (Default - A320, B737 family)
  return {
    d: "M16,2 C15.3,2 14.8,4.5 14.8,9.5 L14.8,14.2 L1,17.8 L1,20 L14.8,18.3 L14.8,26.5 L8,28.3 L8,29.7 L16,28.9 L24,29.7 L24,28.3 L17.2,26.5 L17.2,18.3 L31,20 L31,17.8 L17.2,14.2 L17.2,9.5 C17.2,4.5 16.7,2 16,2 Z",
    stroke: 0.5
  };
}

// Icons are shared between every aircraft with the same silhouette, size and
// (5-degree-rounded) heading, so Leaflet gets a handful of objects, not hundreds.
const iconCache = new Map<string, L.DivIcon>();

function getPlaneIcon(aircraftId: string, planeClass: string, icaoClass: string, size: number, heading: number, fill: string): L.DivIcon {
  const shape = getPlaneSvgPath(aircraftId, planeClass, icaoClass);
  const roundedHeading = Math.round(heading / 5) * 5;
  const key = `${shape.d.length}-${shape.stroke}-${size}-${roundedHeading}-${shape.extra ? 1 : 0}-${fill}`;

  const cached = iconCache.get(key);
  if (cached) return cached;

  const html =
    `<div style="transform:rotate(${roundedHeading}deg);width:${size}px;height:${size}px">` +
    `<svg viewBox="0 0 32 32" width="${size}" height="${size}" style="filter:drop-shadow(0px 1px 2px rgba(0,0,0,0.85))">` +
    `<path d="${shape.d}" fill="${fill}" stroke="${PLANE_STROKE}" stroke-width="${shape.stroke}" stroke-linejoin="round" />` +
    (shape.extra || '') +
    `</svg></div>`;

  const icon = L.divIcon({
    html,
    className: '',
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2]
  });
  iconCache.set(key, icon);
  return icon;
}

interface ScheduleEntry {
  dayId: number;
  startHour: number;
  startMin: number;
  durMin: number;
  turnoverMin: number;
  isOneWay?: boolean;
  flightNumOut?: string | number;
  flightNumIn?: string | number;
}

// Rival routes store a weekly departure count rather than a timetable. Without this
// they were skipped entirely and no competitor aircraft ever appeared on the map.
const syntheticScheduleCache = new WeakMap<object, ScheduleEntry[]>();

function getScheduleFor(route: any): ScheduleEntry[] {
  if (Array.isArray(route.schedule) && route.schedule.length > 0) return route.schedule;

  const cached = syntheticScheduleCache.get(route);
  if (cached) return cached;

  const departures = Number(route.departures) || 0;
  const durMin = Number(route.durMin) || 90;
  const synthetic: ScheduleEntry[] = [];

  for (let i = 0; i < departures; i++) {
    const weekMin = Math.round((i * 10080) / departures);
    synthetic.push({
      dayId: Math.floor(weekMin / 1440) + 1,
      startHour: Math.floor((weekMin % 1440) / 60),
      startMin: weekMin % 60,
      durMin,
      turnoverMin: 45,
      isOneWay: false
    });
  }

  syntheticScheduleCache.set(route, synthetic);
  return synthetic;
}

function bearingBetween(p1: [number, number], p2: [number, number]): number {
  const lat1 = p1[0] * Math.PI / 180;
  const lat2 = p2[0] * Math.PI / 180;
  const dLon = (p2[1] - p1[1]) * Math.PI / 180;
  const y = Math.sin(dLon) * Math.cos(lat2);
  const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon);
  return (Math.atan2(y, x) * (180 / Math.PI) + 360) % 360;
}

interface ActiveFlight {
  key: string;
  lat: number;
  lng: number;
  heading: number;
  progress: number;
  size: number;
  aircraftId: string;
  planeClass: string;
  icaoCode: string;
  labelName: string;
  registration: string;
  carrier: string;
  flightRef: string;
  /** The player's route id, for a link to the route; null for a rival. */
  routeId: string | null;
  /** The rival's airline id, for a link to its page; null for the player. */
  airlineId: string | null;
  fromId: string;
  toId: string;
  isReturn: boolean;
  cruiseSpeed: number;
  /** Fill colour: the airline's brand or rival colour. */
  color: string;
  /** Load factor 0-100, or null when it can't be computed (rivals carry no realized pax data). */
  loadFactor: number | null;
}

function LiveTrafficImpl({ routes, aiRoutes, airports, offsets = [0], fleet = [], playerColor = MAP_YELLOW }: LiveTrafficProps) {
  /**
   * The live-traffic clock lives here, not in App.
   *
   * It used to be App state, so every tick re-rendered the whole application --
   * including the ~750 map polylines and every mounted view -- to move a few
   * aircraft markers. Nothing outside this component reads it.
   */
  const [realTime, setRealTime] = React.useState(() => new Date());
  React.useEffect(() => {
    const interval = setInterval(() => setRealTime(new Date()), 20000);
    return () => clearInterval(interval);
  }, []);

  const airportsMap = useMemo(() => new Map(airports.map(a => [a.id, a])), [airports]);
  const fleetByRegistration = useMemo(() => new Map(fleet.map(f => [f.registration, f])), [fleet]);
  const aircraftById = useMemo(() => new Map(aircraftList.map(a => [a.id, a])), []);

  // Positions depend only on the clock tick, the network and the fleet — not on the
  // world copies we draw them on, so this is computed once for all offsets.
  const activeFlights = useMemo<ActiveFlight[]>(() => {
    const nowDayOfWeek = realTime.getDay() === 0 ? 7 : realTime.getDay();
    const nowWeeklyMins = (nowDayOfWeek - 1) * 1440 + realTime.getHours() * 60 + realTime.getMinutes() + realTime.getSeconds() / 60;

    const flights: ActiveFlight[] = [];

    const processRoutes = (routeList: any[], isRival: boolean) => {
      routeList.forEach((r, routeIndex) => {
        const o = airportsMap.get(r.origin);
        const d = airportsMap.get(r.destination);
        if (!o || !d) return;

        const schedule = getScheduleFor(r);
        if (schedule.length === 0) return;

        // Player routes key the fleet by registration; rival routes carry the
        // aircraft type id directly.
        const ownedPlane = isRival ? null : fleetByRegistration.get(r.aircraft);
        const spec = ownedPlane || aircraftById.get(r.aircraft) || null;

        const planeClass = spec?.class || r.aircraftClass || 'Narrowbody';
        const icaoCode = spec?.icaoCode || 'C';
        const aircraftId = ownedPlane?.id || r.aircraft || '';
        const labelName = spec ? `${spec.manufacturer} ${spec.type}` : (r.aircraft || 'Aircraft');
        const registration = ownedPlane?.registration || r.aircraftReg || 'N/A';
        const cruiseSpeed = spec?.cruiseSpeed || 800;
        const color = isRival
          ? (isHexColor(r.airlineColor) ? r.airlineColor : MAP_CONGESTION_COLORS.bad)
          : playerColor;

        let size = 34;
        if (aircraftId.toLowerCase() === 'concorde') size = 36;
        else if (String(planeClass).toLowerCase() === 'regional') size = 29;
        else if (String(planeClass).toLowerCase() === 'widebody') size = 40;
        if (icaoCode === 'F' || icaoCode === 'E') size = 46;

        // The player's load factor is the model's (docs/neubau 4.7b, W7): passengers / seats flown this month, so
        // cancelled flights (strike, disruption) are left out as in the route list. Rivals show none here.
        const loadFactor: number | null = !isRival && typeof r.loadFactor === 'number' ? Math.round(r.loadFactor * 100) : null;

        const routeKey = r.id || `${isRival ? 'ai' : 'own'}-${routeIndex}-${r.origin}-${r.destination}`;
        // One shared cache with App: the same pair is no longer computed twice.
        const points = getRoutePath(o, d, 0);

        const pushFlight = (progress: number, reversed: boolean, legKey: string, flightNum?: string | number) => {
          // Routes are drawn with a point count that depends on their length,
          // so the aircraft is placed between the two points it is flying
          // between rather than snapped to a fixed 1/100 of the path.
          const last = points.length - 1;
          if (last < 1) return;
          const along = Math.min(1, Math.max(0, reversed ? 1 - progress : progress)) * last;
          const i = Math.min(last - 1, Math.floor(along));
          const f = along - i;
          const p0 = points[i];
          const p1 = points[i + 1];
          const point: [number, number] = [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f];
          const heading = reversed ? bearingBetween(p1, p0) : bearingBetween(p0, p1);

          flights.push({
            key: legKey,
            lat: point[0],
            lng: point[1],
            heading,
            progress,
            size,
            aircraftId,
            planeClass: String(planeClass),
            icaoCode,
            labelName,
            registration,
            carrier: isRival ? (r.airlineName || 'Rival Carrier') : 'Your Airline',
            // The player's real flight number; rivals carry none, so a short reference stands in.
            flightRef: !isRival && flightNum ? `${r.airlineCode || ''}${flightNum}` : String(routeKey).substring(0, 5).toUpperCase(),
            routeId: isRival ? null : (r.id ?? null),
            airlineId: isRival ? (r.airlineId ?? null) : null,
            fromId: reversed ? d.id : o.id,
            toId: reversed ? o.id : d.id,
            isReturn: reversed,
            cruiseSpeed,
            color,
            loadFactor
          });
        };

        schedule.forEach((s, sIdx) => {
          const dayOffset = (s.dayId - 1) * 1440;
          const flightDuration = s.durMin || 60;
          const turnover = s.turnoverMin || 45;

          const outboundStart = dayOffset + (s.startHour * 60 + s.startMin) + 30; // boarding buffer
          const outboundEnd = outboundStart + flightDuration;
          const inboundStart = outboundEnd + turnover + 30;

          const outboundDiff = (nowWeeklyMins - outboundStart + 10080) % 10080;
          if (outboundDiff <= flightDuration) {
            pushFlight(outboundDiff / Math.max(flightDuration, 1), false, `${routeKey}-${sIdx}-out`, s.flightNumOut);
          }

          if (!s.isOneWay) {
            const inboundDiff = (nowWeeklyMins - inboundStart + 10080) % 10080;
            if (inboundDiff <= flightDuration) {
              pushFlight(inboundDiff / Math.max(flightDuration, 1), true, `${routeKey}-${sIdx}-ret`, s.flightNumIn);
            }
          }
        });
      });
    };

    processRoutes(routes, false);
    processRoutes(aiRoutes, true);

    return flights;
  }, [realTime, routes, aiRoutes, airportsMap, fleetByRegistration, aircraftById, playerColor]);

  return (
    <>
      {offsets.map(offset =>
        activeFlights.map(f => (
          <Marker
            key={`${f.key}-${offset}`}
            position={[f.lat, f.lng + offset]}
            icon={getPlaneIcon(f.aircraftId, f.planeClass, f.icaoCode, f.size, f.heading, f.color)}
          >
            <Popup>
              <div className="bg-raised border-l-2 border-accent p-3 rounded-sm text-2xs leading-relaxed text-ink min-w-[260px] select-none">
                {/* Carrier & Callsign Banner */}
                <div className="flex justify-between items-center border-b border-line pb-2 mb-2">
                  <span className="text-muted font-semibold uppercase tracking-label text-2xs flex items-center gap-2">
                    <span className="inline-block w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: f.color }} />
                    {f.airlineId ? <RivalLink airlineId={f.airlineId}>{f.carrier}</RivalLink> : f.carrier}
                  </span>
                  <span className="bg-ground border border-line text-ink text-2xs px-2 py-0.5 uppercase tracking-label font-semibold">
                    FLIGHT {f.routeId ? <RouteLink routeId={f.routeId}>{f.flightRef}</RouteLink> : f.flightRef}
                  </span>
                </div>

                {/* Aircraft Info */}
                <div className="mb-3 text-2xs font-semibold text-ink">
                  {f.labelName} <span className="text-muted font-normal">({f.airlineId ? <RivalLink airlineId={f.airlineId}>{f.registration}</RivalLink> : <AircraftLink registration={f.registration} />})</span>
                </div>

                {/* Route Info */}
                <div className="flex items-center justify-between mb-3 bg-ground p-2 border border-line">
                  <div className="flex flex-col items-start">
                    <span className="text-muted text-2xs uppercase">From</span>
                    <span className="font-semibold text-lg text-ink"><AirportLink id={f.fromId} /></span>
                  </div>
                  <div className="flex-1 px-4 flex flex-col items-center relative">
                    <div className="w-full h-[1px] bg-raised absolute top-1/2 -translate-y-1/2"></div>
                    <div
                      className="absolute h-[3px] w-[3px] bg-accent rounded-full top-1/2 -translate-y-1/2 transition-all duration-1000"
                      style={{ left: `${f.progress * 100}%` }}
                    ></div>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-muted text-2xs uppercase">To</span>
                    <span className="font-semibold text-lg text-ink"><AirportLink id={f.toId} /></span>
                  </div>
                </div>

                {/* Flight Details Grid */}
                <div className="grid grid-cols-2 gap-2 text-2xs border-t border-line pt-2">
                  <div className="flex flex-col">
                    <span className="text-muted uppercase">Status</span>
                    <span className="text-muted uppercase">{f.isReturn ? 'Inbound' : 'Outbound'}</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="text-muted uppercase">Progress</span>
                    <span className="text-ink">{(f.progress * 100).toFixed(0)}%</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted uppercase">Speed</span>
                    <span className="text-ink">{f.cruiseSpeed} km/h</span>
                  </div>
                  <div className="flex flex-col text-right">
                    <span className="text-muted uppercase">Class</span>
                    <span className="text-ink">{f.planeClass.toUpperCase()}</span>
                  </div>
                  <div className="flex flex-col">
                    <span className="text-muted uppercase">Load</span>
                    <span className="text-ink">{f.loadFactor !== null ? `${f.loadFactor}%` : 'N/A'}</span>
                  </div>
                </div>
              </div>
            </Popup>
          </Marker>
        ))
      )}
    </>
  );
}

/**
 * Memoised: the map re-renders on every pan and zoom step, none of which
 * moves an aircraft. Only the clock tick above, or a change to the network,
 * redraws the traffic.
 */
export const LiveTraffic = React.memo(LiveTrafficImpl);
