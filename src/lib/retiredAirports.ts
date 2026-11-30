/**
 * Gestrichene Flughafen-Codes (Z5) und das Umschreiben alter Spielstände.
 *
 * Basel-Mulhouse stand dreimal im Spiel (EAP, BSL, MLH), Verona zweimal (VRN und VVR, kein echter Code). Je Anlage
 * bleibt ein Eintrag; sein Verkehr ist die Summe der früheren Einträge (`scripts/airport-traffic/data-europe.ts`).
 *
 * Ein Spielstand speichert Flughafen-Codes an vielen Stellen: Strecken (`origin`/`destination`, `from`/`to`),
 * Drehkreuze, `selectedHub`, Flughafen-Bestände als Objekt-Schlüssel (`airportManagement`, `company.airports`),
 * KI-Schlüssel wie `Flughafen|Slot-Art` und Städtepaare `A|B` bzw. `A>B`. Statt jedes Feld einzeln zu kennen, geht
 * `remapRetiredAirports` einmal durch den ganzen Stand:
 * - Ein Text, der genau ein gestrichener Code ist, wird der neue Code.
 * - Ein Text oder Schlüssel aus Teilen mit `|` oder `>` bekommt den neuen Code im passenden Teil; ein sortiertes
 *   Städtepaar bleibt sortiert.
 * - Treffen zwei Schlüssel zusammen (Bestand an EAP und an BSL), werden sie zusammengelegt: Slots, Standplätze und
 *   Schalter addiert, sonst der größere Wert (Stufe), Listen aus Texten vereinigt.
 * - Eine Strecke, deren beide Enden erst durch das Umschreiben derselbe Flughafen werden (EAP–MLH), fällt weg.
 * - Eine Liste aus Texten (Drehkreuze), in der das Umschreiben ein Doppel erzeugt, behält jeden Eintrag einmal.
 * Fließtext (Nachrichten, Chronik) bleibt, wie er ist.
 */

/** Gestrichener Code → verbleibender Code. */
export const RETIRED_AIRPORTS: Readonly<Record<string, string>> = {
  EAP: 'BSL',
  MLH: 'BSL',
  VVR: 'VRN',
};

/** Der heutige Code für `id` (unverändert, wenn er nicht gestrichen ist). */
export function currentAirportId(id: string): string {
  return RETIRED_AIRPORTS[id] ?? id;
}

const AIRPORT_CODE = /^[A-Z0-9]{3}$/;
const SEPARATORS = ['|', '>'] as const;
/** Unter diesen Schlüsseln stehen Stückzahlen: Beim Zusammenlegen addieren. */
const COUNT_KEYS = new Set(['slots', 'stands', 'desks']);

function remapText(s: string): string {
  const exact = RETIRED_AIRPORTS[s];
  if (exact) return exact;
  for (const sep of SEPARATORS) {
    if (!s.includes(sep)) continue;
    const parts = s.split(sep);
    if (!parts.some((p) => RETIRED_AIRPORTS[p])) continue;
    const next = parts.map(currentAirportId);
    const sortedPair = parts.length === 2 && parts.every((p) => AIRPORT_CODE.test(p)) && parts[0] <= parts[1];
    if (sortedPair) next.sort();
    return next.join(sep);
  }
  return s;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Legt zwei Werte unter demselben (neuen) Schlüssel zusammen; `kept` ist der Wert, der schon da war. */
function merge(kept: unknown, extra: unknown, counts: boolean): unknown {
  if (typeof kept === 'number' && typeof extra === 'number') return counts ? kept + extra : Math.max(kept, extra);
  if (Array.isArray(kept) && Array.isArray(extra)) {
    const texts = [...kept, ...extra].every((v) => typeof v === 'string');
    return texts ? [...new Set([...kept, ...extra])] : kept;
  }
  if (isObject(kept) && isObject(extra)) {
    const out: Record<string, unknown> = { ...kept };
    for (const [k, v] of Object.entries(extra)) {
      out[k] = k in out ? merge(out[k], v, counts || COUNT_KEYS.has(k)) : v;
    }
    return out;
  }
  return kept === undefined ? extra : kept;
}

/** Strecke, deren Enden vorher verschieden waren und jetzt gleich sind. */
function collapsedRoute(before: unknown, after: unknown): boolean {
  if (!isObject(before) || !isObject(after)) return false;
  const ends = [['origin', 'destination'], ['from', 'to']] as const;
  return ends.some(([a, b]) =>
    typeof after[a] === 'string' && after[a] === after[b] && before[a] !== before[b]);
}

function walk(value: unknown): unknown {
  if (typeof value === 'string') return remapText(value);
  if (Array.isArray(value)) {
    const out: unknown[] = [];
    let changedText = false;
    for (const item of value) {
      const next = walk(item);
      if (collapsedRoute(item, next)) continue;
      if (typeof item === 'string' && next !== item) changedText = true;
      out.push(next);
    }
    return changedText && out.every((v) => typeof v === 'string') ? [...new Set(out)] : out;
  }
  if (isObject(value)) {
    const out: Record<string, unknown> = {};
    // Erst die unveränderten Schlüssel, damit beim Zusammenlegen der Wert des verbleibenden Codes vorne steht.
    const entries = Object.entries(value).sort(([a], [b]) => Number(remapText(a) !== a) - Number(remapText(b) !== b));
    for (const [key, v] of entries) {
      const k = remapText(key);
      const next = walk(v);
      out[k] = k in out ? merge(out[k], next, COUNT_KEYS.has(k)) : next;
    }
    // Ursprüngliche Reihenfolge der Schlüssel, soweit möglich.
    const ordered: Record<string, unknown> = {};
    for (const key of Object.keys(value)) {
      const k = remapText(key);
      if (!(k in ordered)) ordered[k] = out[k];
    }
    return ordered;
  }
  return value;
}

/** Kommt in `value` irgendwo ein gestrichener Code vor (als Text, Schlüssel oder Teil davon)? */
export function usesRetiredAirports(value: unknown): boolean {
  if (typeof value === 'string') return remapText(value) !== value;
  if (Array.isArray(value)) return value.some(usesRetiredAirports);
  if (isObject(value)) return Object.entries(value).some(([k, v]) => remapText(k) !== k || usesRetiredAirports(v));
  return false;
}

/**
 * Kopie von `save`, in der jeder gestrichene Flughafen-Code durch den verbleibenden ersetzt ist (Regeln oben). Ändert
 * die Eingabe nicht; ohne gestrichene Codes kommt sie unverändert zurück.
 */
export function remapRetiredAirports<T>(save: T): T {
  return usesRetiredAirports(save) ? (walk(save) as T) : save;
}
