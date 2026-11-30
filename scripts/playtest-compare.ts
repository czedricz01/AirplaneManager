/**
 * Vergleich zweier Läufe der Spieltest-Matrix (`scripts/playtest-matrix.ts`), z. B. vor und nach einer Änderung an den
 * Test-Strategien (Paket T1). Mittel über die Startwerte; Beträge in Mio. $ des jeweiligen Monats.
 *
 *   tsx scripts/playtest-compare.ts <Ordner alt> <Ordner neu>
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PlayResult } from '../src/balance/playtest';

const [dirOld, dirNew] = process.argv.slice(2);
if (!dirOld || !dirNew) throw new Error('Aufruf: tsx scripts/playtest-compare.ts <Ordner alt> <Ordner neu>');

interface Figures { profit12: number; routes: number; value: number; minCash: number; bankrupt: number; seeds: number; posShare: number }

/** Kennzahlen je Gruppe „Zeitalter Stufe Strategie“, gemittelt über die Startwerte. */
function load(dir: string): Map<string, Figures> {
  const sum = new Map<string, Figures>();
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    const r = JSON.parse(readFileSync(join(dir, f), 'utf8')) as PlayResult;
    const l = r.settings.label;
    if (l.startsWith('probe-')) continue;
    const key = `${l.split('-')[0]} ${r.settings.difficulty} ${r.settings.strategy.name}`;
    const m = r.months;
    const rs = r.routes.filter((x) => Number.isFinite(x.avgMonthlyAfterRamp));
    const x: Figures = {
      profit12: m.slice(-12).reduce((a, y) => a + y.profit, 0),
      routes: m.at(-1)?.routes ?? 0,
      value: m.at(-1)?.companyValue ?? 0,
      minCash: Math.min(...m.map((y) => y.cash)),
      bankrupt: r.bankrupt ? 1 : 0,
      seeds: 1,
      posShare: rs.length > 0 ? rs.filter((y) => y.avgMonthlyAfterRamp > 0).length / rs.length : NaN,
    };
    const s = sum.get(key);
    sum.set(key, s ? {
      profit12: s.profit12 + x.profit12, routes: s.routes + x.routes, value: s.value + x.value, minCash: Math.min(s.minCash, x.minCash),
      bankrupt: s.bankrupt + x.bankrupt, seeds: s.seeds + 1, posShare: s.posShare + x.posShare,
    } : x);
  }
  for (const [k, s] of sum) sum.set(k, { ...s, profit12: s.profit12 / s.seeds, routes: s.routes / s.seeds, value: s.value / s.seeds, posShare: s.posShare / s.seeds });
  return sum;
}

const a = load(dirOld);
const b = load(dirNew);
const mio = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? '–' : (n / 1e6).toFixed(Math.abs(n) < 1e7 ? 1 : 0));
const pct = (n: number | undefined) => (n === undefined || !Number.isFinite(n) ? '–' : `${Math.round(n * 100)} %`);
const eras = ['free1995', 'normal1970', 'free2025'];
const diffs = ['Easy', 'Normal', 'Hard'];
const strategies = [...new Set([...a.keys(), ...b.keys()].map((k) => k.split(' ')[2]))];

for (const era of eras) {
  const rows = strategies.filter((s) => diffs.some((d) => a.has(`${era} ${d} ${s}`) || b.has(`${era} ${d} ${s}`)));
  if (rows.length === 0) continue;
  console.log(`\n#### ${era}: Ergebnis letzte 12 Monate alt → neu (Easy / Normal / Hard), Strecken am Ende, Hard ÷ Easy\n`);
  console.log('| Strategie | Easy | Normal | Hard | Strecken Easy | Strecken mit Gewinn Easy | tiefste Kasse Hard | Pleiten | Hard ÷ Easy | Firmenwert Hard ÷ Easy |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (const s of rows) {
    const g = (m: Map<string, Figures>, d: string) => m.get(`${era} ${d} ${s}`);
    const cell = (d: string) => `${mio(g(a, d)?.profit12)} → ${mio(g(b, d)?.profit12)}`;
    const ratio = (m: Map<string, Figures>, f: keyof Figures) => {
      const e = g(m, 'Easy')?.[f];
      const h = g(m, 'Hard')?.[f];
      return e !== undefined && h !== undefined && e > 0 ? h / e : NaN;
    };
    const pleiten = diffs.map((d) => `${g(a, d)?.bankrupt ?? '–'}→${g(b, d)?.bankrupt ?? '–'}`).join(' / ');
    console.log(`| ${s} | ${cell('Easy')} | ${cell('Normal')} | ${cell('Hard')} | ${g(a, 'Easy')?.routes.toFixed(0) ?? '–'} → ${g(b, 'Easy')?.routes.toFixed(0) ?? '–'}`
      + ` | ${pct(g(a, 'Easy')?.posShare)} → ${pct(g(b, 'Easy')?.posShare)} | ${mio(g(a, 'Hard')?.minCash)} → ${mio(g(b, 'Hard')?.minCash)} | ${pleiten}`
      + ` | ${pct(ratio(a, 'profit12'))} → ${pct(ratio(b, 'profit12'))} | ${pct(ratio(a, 'value'))} → ${pct(ratio(b, 'value'))} |`);
  }
}
