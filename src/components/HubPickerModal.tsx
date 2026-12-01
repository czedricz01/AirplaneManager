import { useMemo, useState } from 'react';
import { MapContainer, TileLayer, CircleMarker, Tooltip } from 'react-leaflet';
import { Lock, Search, X } from 'lucide-react';
import { Airport, getAirportStats } from '../data/airports';
import { formatNumber } from '../lib/format';
import { MAP_CONGESTION_COLORS, MAP_YELLOW, TOKENS } from '../lib/theme';

interface HubPickerModalProps {
  /** Every airport shown on the map. */
  airports: Airport[];
  /** Airports with a level above this are shown but cannot be chosen (rank restriction). */
  maxLevel: number;
  /** Title of the rank that sets the restriction, for the explanation text. */
  rankTitle: string;
  /** Year whose Tourism and Business values are shown. */
  year: number;
  selectedId: string;
  onSelect: (id: string) => void;
  onClose: () => void;
}

/** Marker colour by airport level, like the main map. */
function levelColor(level: number): string {
  if (level <= 1) return MAP_CONGESTION_COLORS.low;
  if (level === 2) return MAP_CONGESTION_COLORS.medium;
  return MAP_CONGESTION_COLORS.high;
}

/**
 * World map for choosing the home hub on the new-game screen. Airports above
 * the allowed level are grey and cannot be chosen. Hover or click an airport
 * to see its level and its Tourism and Business demand for the start year.
 */
export function HubPickerModal({ airports, maxLevel, rankTitle, year, selectedId, onSelect, onClose }: HubPickerModalProps) {
  const [pickedId, setPickedId] = useState(selectedId);
  const byId = useMemo(() => new Map(airports.map(a => [a.id, a])), [airports]);
  const picked = byId.get(pickedId);
  const pickedStats = getAirportStats(picked, year);
  const pickedLocked = !!picked && picked.level > maxLevel;
  const [search, setSearch] = useState('');
  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return airports
      .filter(a => a.id.toLowerCase().includes(q) || a.name.toLowerCase().includes(q))
      .sort((a, b) => b.level - a.level || a.name.localeCompare(b.name))
      .slice(0, 8);
  }, [airports, search]);
  const lockedCount = useMemo(() => airports.filter(a => a.level > maxLevel).length, [airports, maxLevel]);

  return (
    <div className="fixed inset-0 z-[200] flex flex-col bg-raised" role="dialog" aria-label="Select hub">
      <div className="flex items-center justify-between gap-4 border-b border-line p-4 short:p-2">
        <h3 className="font-label text-lg font-semibold">
          Select <span className="text-accent">Hub</span>
        </h3>
        <button onClick={onClose} aria-label="Close" className="text-muted hover:text-accent transition-colors">
          <X size={20} />
        </button>
      </div>

      <div className="relative border-b border-line p-2">
        <label className="flex items-center gap-2 bg-surface border border-line px-2">
          <Search size={14} className="text-muted shrink-0" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search airport or code"
            aria-label="Search airport"
            className="w-full bg-transparent py-1.5 text-sm outline-none"
          />
        </label>
        {matches.length > 0 && (
          <ul className="absolute left-2 right-2 top-full z-[500] bg-raised border border-line max-h-64 overflow-auto">
            {matches.map(a => (
              <li key={a.id}>
                <button
                  onClick={() => { setPickedId(a.id); setSearch(''); }}
                  className="w-full text-left px-2 py-1.5 text-sm hover:bg-surface flex justify-between gap-2"
                >
                  <span>{a.name} ({a.id})</span>
                  <span className="text-muted">Level {a.level}{a.level > maxLevel ? ' · locked' : ''}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative flex-1 min-h-0">
        <MapContainer
          center={[30, 10]}
          zoom={2}
          minZoom={2}
          maxZoom={8}
          preferCanvas
          worldCopyJump
          className="w-full h-full"
          style={{ backgroundColor: TOKENS.ground }}
          zoomControl={false}
        >
          <TileLayer
            url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
            attribution="&copy; Esri"
          />
          {airports.map(a => {
            const locked = a.level > maxLevel;
            const isPicked = a.id === pickedId;
            const stats = getAirportStats(a, year);
            return (
              <CircleMarker
                key={a.id}
                center={a.coords}
                radius={isPicked ? 9 : 4 + a.level}
                pathOptions={{
                  color: isPicked ? '#fff' : 'black',
                  weight: isPicked ? 3 : 1,
                  fillColor: locked ? '#6b7280' : isPicked ? MAP_YELLOW : levelColor(a.level),
                  fillOpacity: locked ? 0.45 : 0.95
                }}
                eventHandlers={{ click: () => setPickedId(a.id) }}
              >
                <Tooltip>
                  <div className="font-mono text-xs">
                    <div className="font-semibold">{a.name} ({a.id})</div>
                    <div>Level {a.level}</div>
                    <div>Tourism: {formatNumber(stats.tourism)}</div>
                    <div>Business: {formatNumber(stats.business)}</div>
                    {locked && <div>Locked: {rankTitle} cannot use this airport</div>}
                  </div>
                </Tooltip>
              </CircleMarker>
            );
          })}
        </MapContainer>
      </div>

      <div className="border-t border-line p-4 short:p-2 space-y-3 short:space-y-1">
        {lockedCount > 0 && (
          <p className="text-2xs text-muted flex items-center gap-2">
            <Lock size={12} className="shrink-0" />
            Rank restriction: as a {rankTitle} you can start at airports up to level {maxLevel}.
            Grey airports ({lockedCount}) open with a higher rank; Free Mode has no restriction.
          </p>
        )}
        {picked ? (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="font-mono text-sm">
              <div className="font-semibold text-ink">{picked.name} ({picked.id}) - Level {picked.level}</div>
              <div className="text-muted">
                Tourism: <span className="text-accent">{formatNumber(pickedStats.tourism)}</span>
                {' | '}
                Business: <span className="text-accent">{formatNumber(pickedStats.business)}</span>
                <span className="text-muted"> (year {year})</span>
              </div>
              {pickedLocked && <div className="text-bad">Locked at your rank.</div>}
            </div>
            <button
              disabled={pickedLocked}
              onClick={() => { onSelect(picked.id); onClose(); }}
              className="px-6 py-3 short:py-1.5 bg-accent text-on-accent text-sm disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Choose as hub
            </button>
          </div>
        ) : (
          <p className="text-sm text-muted">Click an airport on the map.</p>
        )}
      </div>
    </div>
  );
}
