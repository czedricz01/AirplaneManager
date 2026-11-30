/**
 * Rechenzeit der KI-Planung messen und Gleichheit prüfen (Paket „Rechenzeit der KI-Planung“, O108 = A).
 *
 *   tsx scripts/bench-rivals.ts [--years 13] [--ai 24] [--diff Hard] [--start 1960] [--hub FRA] [--seed 1] [--out datei.json]
 *                               [--buys 1] [--budget 50000000]
 *                               [--prof-from 1970 --prof-out datei.cpuprofile]
 *
 * Spielt ein Spiel mit dem Spieltest-Spieler „standard“ (`src/balance/playtest.ts`) und schreibt je Spieljahr:
 * (mit `--buys 0` kauft der Spieler nichts und geht in langen Läufen nicht pleite; „standard“ ist ab 1960 etwa 1974 pleite)
 * Sekunden je Monat, KI-Flugzeuge am Jahresende und einen Fingerabdruck (SHA-256) des ganzen Spielstands. Zwei Läufe
 * mit gleichen Einstellungen vor und nach einer Änderung müssen dieselben Fingerabdrücke haben („byte-gleich“).
 */
import { createHash } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { Session } from 'node:inspector';
import { play, type Difficulty, type PlaySettings } from '../src/balance/playtest';

const args = process.argv.slice(2);
const opt = (n: string, d: string) => (args.indexOf(n) >= 0 ? args[args.indexOf(n) + 1] : d);

const settings: PlaySettings = {
  label: 'bench', hub: opt('--hub', 'FRA'), startYear: Number(opt('--start', '1960')), years: Number(opt('--years', '13')),
  difficulty: opt('--diff', 'Hard') as Difficulty, aiDifficulty: opt('--diff', 'Hard') as Difficulty, aiCount: Number(opt('--ai', '24')),
  budget1960: Number(opt('--budget', '50000000')), mode: 'free', seed: Number(opt('--seed', '1')),
  strategy: {
    name: 'standard', style: 'default', price: 1, pick: 'popular', plane: 'mid', trips: 7, cutAfter: 0, reserve1960: 1_000_000,
    maxRoutes: 0, needPositiveForecast: false, buysPerMonth: Number(opt('--buys', '1')),
  },
};

interface YearRow { year: number; secondsPerMonth: number; rivalPlanes: number; hash: string }
const rows: YearRow[] = [];
const out = opt('--out', '');
// CPU-Profil ab einem Spieljahr (für die späten Jahre, in denen die Rechenzeit liegt).
const profFrom = Number(opt('--prof-from', '0'));
const session = profFrom > 0 ? new Session() : undefined;
session?.connect();
const post = (method: string) => new Promise<unknown>((resolve, reject) => session?.post(method, (err, res) => (err ? reject(err) : resolve(res))));
let last = Date.now();
const result = play(settings, (year, _cash, game) => {
  if (session && year === profFrom) {
    void post('Profiler.enable');
    void post('Profiler.start');
  }
  const now = Date.now();
  const hash = createHash('sha256').update(JSON.stringify(game)).digest('hex').slice(0, 16);
  const rivalPlanes = (game.rivals ?? []).reduce((n, r) => n + r.company.aircraft.length, 0);
  const row = { year: year - 1, secondsPerMonth: (now - last) / 12000, rivalPlanes, hash };
  rows.push(row);
  console.error(`${row.year}: ${row.secondsPerMonth.toFixed(2)} s je Monat · ${rivalPlanes} KI-Flugzeuge · ${hash}`);
  // Nach jedem Jahr schreiben: Lange Läufe lassen sich so auch nach einem Abbruch auswerten.
  if (out) writeFileSync(out, JSON.stringify({ settings, rows }, null, 1));
  last = Date.now();
});
const total = createHash('sha256').update(JSON.stringify(result.months)).update(JSON.stringify(result.events)).digest('hex').slice(0, 16);
console.error(`ganzes Spiel ${(result.ms / 60000).toFixed(1)} min · Protokoll ${total}${result.bankrupt ? ' · Spieler pleite' : ''}`);
if (session) {
  session.post('Profiler.stop', (err, res) => {
    if (!err) writeFileSync(opt('--prof-out', 'bench.cpuprofile'), JSON.stringify(res.profile));
    session.disconnect();
  });
}
if (out) writeFileSync(out, JSON.stringify({ settings, rows, total, ms: result.ms }, null, 1));
