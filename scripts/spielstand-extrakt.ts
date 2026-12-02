/**
 * Zieht aus einem exportierten Spielstand (JSON) die Zahlen, die die Balance braucht, und legt sie als
 * kleine CSV-Dateien ab. Aufruf:
 *
 *   npx tsx scripts/spielstand-extrakt.ts <spielstand.json> [ausgabe-ordner]
 *
 * Ohne Ordner: `docs/balance/spielstaende/<name>-<jjjj-mm>/`. Der Spielstand selbst wird gepackt
 * (`spielstand.json.gz`) mitgelegt, damit man später anders auswerten kann. Beschreibung der Dateien:
 * `docs/balance/spielstaende/README.md`.
 */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

type Obj = Record<string, any>;

const [, , input, outArg] = process.argv;
if (!input) {
  console.error('Aufruf: npx tsx scripts/spielstand-extrakt.ts <spielstand.json> [ausgabe-ordner]');
  process.exit(1);
}
const raw = fs.readFileSync(input);
const s: Obj = JSON.parse(raw.toString('utf8'));

/** Monats-Nummer des Spiels (0 = 1960-01) als "jjjj-mm". */
const ym = (offset: number) => `${1960 + Math.floor(offset / 12)}-${String((offset % 12) + 1).padStart(2, '0')}`;
const slug = (t: string) => t.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 1000) / 1000 : '');
const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);

const month: number = s.currentDateOffset;
const start: number = s.startDateOffset;
const name = String(s._export?.name ?? s.airlineName ?? 'spielstand');
const dir = outArg ?? path.join('docs', 'balance', 'spielstaende', `${slug(name)}-${ym(month)}`);
fs.mkdirSync(dir, { recursive: true });

function csv(file: string, header: string[], rows: unknown[][]): void {
  const cell = (v: unknown) => {
    const t = v === undefined || v === null ? '' : String(v);
    return /[",\n;]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
  };
  fs.writeFileSync(path.join(dir, file), [header.join(','), ...rows.map((r) => r.map(cell).join(','))].join('\n') + '\n');
  console.log(`${file.padEnd(28)} ${rows.length} Zeilen`);
}

// ---- Spieler: Monatsberichte ------------------------------------------------------------------------------------
const reports: Obj[] = s.reportHistory ?? [];
const BREAKDOWN = Object.keys(reports[reports.length - 1]?.breakdown ?? {});
csv(
  'spieler-monate.csv',
  ['monat', 'offset', 'kasse_ende', 'kasse_anfang', 'gewinn', 'strecken_erloes', 'strecken_kosten', 'fluggaeste', 'umsteiger',
    'flotte', 'strecken', 'marktanteil', 'ruf', 'moral', 'flottenwert', 'kreditlinie', 'capex', ...BREAKDOWN.map((k) => `kosten_${k}`)],
  reports.map((r, i) => [
    `${r.year}-${String(r.month).padStart(2, '0')}`, start + i, num(r.capitalAfter), num(r.cash?.start), num(r.totalProfit), num(r.routeRevenues),
    num(r.routeCosts), num(r.paxTotal), num(r.transferPax), r.fleetSize, r.routeCount, num(r.marketShare), num(r.reputation), num(r.morale),
    num(r.cash?.fleetValue), num(r.cash?.creditLimit), num(r.capex), ...BREAKDOWN.map((k) => num(r.breakdown?.[k])),
  ]),
);

// Je Monat und Strecke (Erlös, Kosten, Gewinn, Sitze, Fluggäste).
const monthRows: unknown[][] = [];
reports.forEach((r, i) => {
  for (const x of r.routes ?? []) {
    monthRows.push([`${r.year}-${String(r.month).padStart(2, '0')}`, start + i, x.id, x.name, num(x.revenue), num(x.cost), num(x.profit), x.capacity, num(x.paxPerWeek), num(x.transferPax)]);
  }
});
csv('spieler-strecken-monate.csv', ['monat', 'offset', 'strecke', 'name', 'erloes', 'kosten', 'gewinn', 'sitze', 'pax_woche', 'umsteiger'], monthRows);

// ---- Spieler: Strecken heute --------------------------------------------------------------------------------------
const planes = new Map<string, Obj>((s.fleet ?? []).map((p: Obj) => [p.registration, p]));
const lastReport = reports[reports.length - 1];
const lastById = new Map<string, Obj>((lastReport?.routes ?? []).map((x: Obj) => [x.id, x]));
csv(
  'spieler-strecken.csv',
  ['strecke', 'von', 'nach', 'km', 'flugzeug', 'typ', 'klasse', 'fluege_woche', 'eroeffnet', 'preis_eco', 'preis_prem', 'preis_bus', 'preis_first',
    'letzter_monat_erloes', 'letzter_monat_kosten', 'letzter_monat_gewinn', 'letzter_monat_sitze', 'letzter_monat_pax_woche', 'letzter_monat_umsteiger'],
  (s.routes ?? []).map((r: Obj) => {
    const p = planes.get(r.aircraft);
    const l = lastById.get(r.id);
    const t = r.activeTicketPrices ?? r.ticketPrices ?? {};
    return [r.id, r.origin, r.destination, r.distance, r.aircraft, p?.type, p?.class, r.weeklyFlights, ym(r.openedOffset ?? start), num(t.economy), num(t.premium),
      num(t.business), num(t.first), num(l?.revenue), num(l?.cost), num(l?.profit), l?.capacity, num(l?.paxPerWeek), num(l?.transferPax)];
  }),
);

// ---- Spieler: Flotte, Flughäfen ---------------------------------------------------------------------------------
csv(
  'spieler-flotte.csv',
  ['kennzeichen', 'typ', 'klasse', 'familie', 'heimat', 'sitze_eco', 'sitze_prem', 'sitze_bus', 'sitze_first', 'kapazitaet', 'reichweite_km', 'listenpreis',
    'gekauft', 'zustand_zelle', 'zustand_kabine', 'umbauten', 'checks'],
  (s.fleet ?? []).map((p: Obj) => [p.registration, p.type, p.class, p.family, p.hubId, p.config?.economy, p.config?.premium, p.config?.business, p.config?.first,
    p.capacity, p.maxRange, p.basePrice, ym(p.purchasedAt ?? start), num(p.conditionGeneral), num(p.conditionInterior), p.refitsDone ?? 0, p.generalChecksDone ?? 0]),
);
csv(
  'spieler-flughaefen.csv',
  ['flughafen', 'stufe', 'slots_regional', 'slots_narrow', 'slots_wide', 'staende_narrow', 'staende_wide', 'schalter_normal', 'schalter_self'],
  Object.entries<Obj>(s.airportManagement ?? {}).map(([id, a]) => [id, a.level, a.slots?.regional ?? 0, a.slots?.narrowbody ?? 0, a.slots?.widebody ?? 0,
    a.stands?.narrowbody ?? 0, a.stands?.widebody ?? 0, a.desks?.normal ?? 0, a.desks?.self ?? 0]),
);

// ---- KI ---------------------------------------------------------------------------------------------------------
const rivals: Obj[] = s.rivals ?? [];
const viewByCode = new Map<string, Obj>((s.aiAirlines ?? []).map((a: Obj) => [a.code, a]));
const last12 = (c: Obj) => (c.reports ?? []).slice(-12);
const revenueOf = (r: Obj) => (typeof r.revenue === 'number' ? r.revenue : sum((r.routes ?? []).map((x: Obj) => Number(x.revenue) || 0)));
const aiRows = rivals.map((r) => {
  const c = r.company;
  const rep = last12(c);
  const v = viewByCode.get(r.code);
  const profit12 = sum(rep.map((x: Obj) => Number(x.result) || 0));
  const rev12 = sum(rep.map(revenueOf));
  return [r.code, r.name, r.isReal ? 1 : 0, c.agent?.personality, c.agent?.strength, c.hubs?.join('|'), num(c.cash), (c.aircraft ?? []).length, (c.routes ?? []).length,
    num(c.reputation), num(profit12), num(rev12), rev12 > 0 ? num(profit12 / rev12) : '', c.agent?.distress?.status, c.profitStreak, v?.capital !== undefined ? num(v.capital) : ''];
});
csv('ki-gesellschaften.csv', ['kuerzel', 'name', 'echt', 'persoenlichkeit', 'staerke', 'drehkreuze', 'kasse', 'flugzeuge', 'strecken', 'ruf', 'gewinn_12m', 'erloes_12m',
  'marge_12m', 'status', 'gewinnserie', 'kapital_ansicht'], aiRows);

const aiMonths: unknown[][] = [];
for (const r of rivals) {
  for (const x of r.company.reports ?? []) {
    aiMonths.push([r.code, ym(x.month), x.month, num(x.cashStart), num(x.cashEnd), num(x.result), num(revenueOf(x)), num(x.costs?.total), num(x.passengers && typeof x.passengers === 'object' ? sum(Object.values<number>(x.passengers)) : x.passengers),
      num(x.fleetValueEnd), num(x.reputation), (x.routes ?? []).length, num(x.costs?.fuel), num(x.costs?.landingFees), num(x.costs?.depreciation), num(x.costs?.profitLevy)]);
  }
}
csv('ki-monate.csv', ['kuerzel', 'monat', 'offset', 'kasse_anfang', 'kasse_ende', 'gewinn', 'erloes', 'kosten', 'fluggaeste', 'flottenwert', 'ruf', 'strecken',
  'kosten_fuel', 'kosten_landung', 'kosten_abschreibung', 'kosten_gewinnabgabe'], aiMonths);

const aiRoutes: unknown[][] = [];
for (const r of rivals) {
  const c = r.company;
  const lastRep = (c.reports ?? [])[(c.reports ?? []).length - 1];
  const fig = new Map<string, Obj>((lastRep?.routes ?? []).map((x: Obj) => [x.routeId, x]));
  const planesById = new Map<string, Obj>((c.aircraft ?? []).map((p: Obj) => [p.id, p]));
  for (const rt of c.routes ?? []) {
    const f = fig.get(rt.id);
    const p = planesById.get(rt.aircraftId);
    const pax = f?.passengers ? sum(Object.values<number>(f.passengers)) : '';
    const seats = f?.offeredSeats ? sum(Object.values<number>(f.offeredSeats)) : '';
    aiRoutes.push([r.code, rt.id, rt.from, rt.to, num(f?.greatCircleKm), p?.typeId, p?.aircraftClass, rt.ageMonths, f?.plannedLegs, num(f?.revenue), num(f?.fixed?.total), num(f?.result),
      num(pax), num(seats), seats ? num(Number(pax) / Number(seats)) : '', num(f?.fares?.economy), num(f?.fares?.business), num(rt.fareRatios?.economy)]);
  }
}
csv('ki-strecken.csv', ['kuerzel', 'strecke', 'von', 'nach', 'km', 'typ', 'klasse', 'alter_monate', 'fluege_woche', 'erloes', 'kosten', 'gewinn', 'pax', 'sitze',
  'auslastung', 'preis_eco', 'preis_bus', 'preisverhaeltnis_eco'], aiRoutes);

// ---- Kennzahlen (Spieler gegen KI) ----------------------------------------------------------------------------------
const p12 = reports.slice(-12);
const playerProfit12 = sum(p12.map((r) => r.totalProfit ?? 0));
const playerRevenue12 = sum(p12.map((r) => r.routeRevenues ?? 0));
const aiProfit12 = aiRows.map((r) => Number(r[10]) || 0).sort((a, b) => a - b);
const aiMargin = aiRows.map((r) => r[12]).filter((v): v is number => typeof v === 'number').sort((a, b) => a - b);
const median = (xs: number[]) => (xs.length ? xs[Math.floor(xs.length / 2)] : null);
const byPersonality: Record<string, number[]> = {};
for (const r of aiRows) (byPersonality[String(r[3])] ??= []).push(Number(r[10]) || 0);
const meta = {
  quelle: { datei: path.basename(input), exportiert: s._export?.exportedAt ?? null, saveVersion: s.saveVersion },
  einstellungen: {
    schwierigkeit: s.difficulty, ki_schwierigkeit: s.aiDifficulty, ki_anzahl: s.aiAirlinesCount, startkapital: s.startingBudget, modus: s.career?.mode,
    drehkreuz: s.selectedHub, startmonat: ym(start), aktueller_monat: ym(month), gespielte_monate: month - start,
  },
  spieler: {
    kasse: num(s.capital), ruf: num(s.reputation), rang: s.career?.rank, flugzeuge: (s.fleet ?? []).length, strecken: (s.routes ?? []).length,
    flughaefen_verwaltet: Object.keys(s.airportManagement ?? {}).length, forschung_fertig: (s.career?.research?.done ?? []).length, meilensteine: (s.milestones ?? []).length,
    karriere_fluggaeste: num(s.career?.careerPax), gewinnserie_monate: s.profitStreak, gewinn_12m: num(playerProfit12), erloes_12m: num(playerRevenue12),
    marge_12m: playerRevenue12 > 0 ? num(playerProfit12 / playerRevenue12) : null, flottenwert: num(lastReport?.cash?.fleetValue),
    jahresziel: s.annualGoal ?? null, kennzahlen_letzter_monat: lastReport ? { gewinn: num(lastReport.totalProfit), marktanteil: num(lastReport.marketShare), umsteiger: num(lastReport.transferPax) } : null,
  },
  ki: {
    anzahl: rivals.length,
    gewinn_12m: { min: num(aiProfit12[0]), median: num(median(aiProfit12) ?? NaN), max: num(aiProfit12[aiProfit12.length - 1]) },
    marge_12m: { min: aiMargin[0] ?? null, median: median(aiMargin), max: aiMargin[aiMargin.length - 1] ?? null },
    gewinn_12m_je_persoenlichkeit: Object.fromEntries(Object.entries(byPersonality).map(([k, v]) => [k, { n: v.length, mittel: num(sum(v) / v.length) }])),
    spieler_gewinn_gegen_ki_median: median(aiProfit12) ? num(playerProfit12 / (median(aiProfit12) as number)) : null,
  },
  forschung: s.career?.research?.done ?? [],
  zufallsereignisse: (s.randomEvents ?? []).map((e: Obj) => ({ titel: e.title, ab: ym(e.startOffset), monate: e.duration, nachfrage: num(e.demandMultiplier), treibstoff: num(e.fuelMultiplier) })),
  entscheidungen: s.eventChoices ?? {},
};
fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2) + '\n');
fs.writeFileSync(path.join(dir, 'spielstand.json.gz'), zlib.gzipSync(raw, { level: 9 }));
console.log(`meta.json, spielstand.json.gz → ${dir}`);
