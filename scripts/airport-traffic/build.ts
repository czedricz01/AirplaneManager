/**
 * Schreibt die Jahreswerte Tourismus/Geschäft aus den Quelldaten in die Spieldaten:
 * `src/data/airportsRows.ts` und `src/data/moreAirportsRows.ts`. Name, Lage, Stufe und ICAO-Code bleiben.
 *
 * Aufruf: `npx tsx scripts/airport-traffic/build.ts`
 * Neu ausführen nach jeder Änderung in `scripts/airport-traffic/data-*.ts`. Herleitung: `series.ts`,
 * Quellen in den Kopfzeilen der Daten-Dateien, Erklärung in `docs/neubau/balance/D1-stadtwerte.md`.
 */
import { writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AirportRow } from '../../src/data/airportTypes';
import { airportRows } from '../../src/data/airportsRows';
import { moreAirportRows } from '../../src/data/moreAirportsRows';
import { RETIRED_AIRPORTS } from '../../src/lib/retiredAirports';
import { TRAFFIC } from './data';
import { statsRow } from './series';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

const HEADER = `// Generiert von scripts/airport-traffic/build.ts -- nicht von Hand ändern.
//
// Je Flughafen: [Code, Name, Breite, Länge, Stufe, ICAO-Code, Tabelle]. Die Tabelle enthält ab 1960 je Jahr
// zwei Werte, Tourismus und Geschäft: Ziel- und Quellverkehr der Stadt in tausend Fluggästen je Jahr, aus
// realen Passagierzahlen (Quellen: scripts/airport-traffic/data-*.ts).
import type { AirportRow } from './airportTypes';
`;

function render(name: string, rows: readonly AirportRow[], comment: string): string {
  const lines = rows.map((r) => {
    const entry = TRAFFIC[r[0]];
    if (!entry) throw new Error(`keine Quelldaten für ${r[0]}`);
    const row: AirportRow = [r[0], r[1], r[2], r[3], r[4], r[5], statsRow(entry)];
    return JSON.stringify(row);
  });
  return `${HEADER}//\n// ${comment}\n\nexport const ${name}: AirportRow[] = [\n${lines.join(',\n')},\n];\n`;
}

/**
 * Eine Stadt, ein Flughafen-Eintrag je Anlage (Z5): Basel-Mulhouse stand dreimal im Spiel (EAP, BSL, MLH), Verona
 * zweimal (VRN, VVR). Gestrichene Codes dürfen nicht zurückkommen, und zwei Einträge an derselben Stelle (unter 1 km)
 * sind dieselbe Anlage. Alte Spielstände schreibt `src/lib/retiredAirports.ts` beim Laden um.
 */
function checkNoDoubles(rows: readonly AirportRow[]): void {
  for (const r of rows) {
    if (RETIRED_AIRPORTS[r[0]]) throw new Error(`${r[0]} ist gestrichen (jetzt ${RETIRED_AIRPORTS[r[0]]})`);
  }
  for (const id of Object.keys(TRAFFIC)) {
    if (!rows.some((r) => r[0] === id)) throw new Error(`Quelldaten für ${id}, aber kein Flughafen im Spiel`);
  }
  for (let i = 0; i < rows.length; i++) {
    for (let j = i + 1; j < rows.length; j++) {
      const [a, b] = [rows[i], rows[j]];
      const km = 111 * Math.hypot(a[2] - b[2], (a[3] - b[3]) * Math.cos((a[2] * Math.PI) / 180));
      if (km < 1) throw new Error(`${a[0]} und ${b[0]} liegen an derselben Stelle (doppelter Eintrag?)`);
    }
  }
}
checkNoDoubles([...airportRows, ...moreAirportRows]);

writeFileSync(
  path.join(root, 'src/data/airportsRows.ts'),
  render('airportRows', airportRows, `${airportRows.length} Hauptflughäfen; nur sie zählen zur Weltsumme (worldScale).`),
);
writeFileSync(
  path.join(root, 'src/data/moreAirportsRows.ts'),
  render('moreAirportRows', moreAirportRows, `${moreAirportRows.length} weitere Flughäfen.`),
);
console.log(`geschrieben: ${airportRows.length} + ${moreAirportRows.length} Flughäfen`);
