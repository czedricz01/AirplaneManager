/**
 * Mehrere Monate am Stück („Simulate“, Wunsch im Chat 30.11.2026, E119).
 *
 * Jeder Monat ist ein normaler Abschluss (`modelMonthClose`), genau wie „Next month“. Zwischen den Monaten trifft der
 * Spieler keine Entscheidung: Fragen der Zwischenmonate (Krise, Streik, Charter) bleiben unbeantwortet, das Modell
 * rechnet dann wie ohne Antwort (Krise ohne Wahl, Flüge gestrichen, Jahresziel das sichere). Gezeigt werden nur die
 * Fragen des letzten Monats. Die Simulation hält früher an, wenn etwas den Spieler selbst braucht:
 * Pleite, Szenario entschieden oder Streik ausgerufen.
 */
import type { GameMessage } from './gameTypes';
import { modelMonthClose, type ModelClose, type ModelCloseInput } from './modelMonthClose';
import { defaultModelEnv, type ModelEnv } from './modelMonth';
import { nextMessageId } from './messages';

/** Höchstens so viele Monate auf einmal. */
export const MAX_SIMULATE_MONTHS = 24;

/** Warum die Simulation vor der gewünschten Zahl angehalten hat. */
export type SimulateStop = 'bankrupt' | 'scenario' | 'strike';

/** Eingabe für den nächsten Abschluss: alles, was `App.tsx` nach `close` setzen würde. */
export function nextCloseInput(input: ModelCloseInput, close: ModelClose): ModelCloseInput {
  const m = close.month;
  return {
    ...input,
    month: m.month,
    capital: m.capital,
    monthlyCapex: m.monthlyCapex,
    ledgerValues: m.ledgerValues ?? null,
    overdrawnMonths: m.overdrawnMonths,
    fleet: m.fleet,
    routes: m.routes,
    airportManagement: m.airportManagement,
    reputation: m.reputation,
    profitStreak: m.profitStreak,
    staff: m.staff,
    marketing: m.marketing,
    career: m.career,
    milestones: m.milestones,
    annualGoal: m.annualGoal,
    scenario: m.scenario,
    reportHistory: m.reportHistory,
    aiAirlines: m.aiAirlines,
    rivals: m.rivals,
    modelWorld: m.modelWorld,
    randomEvents: m.randomEvents,
    disruptions: m.disruptions,
    chronicle: close.chronicle,
    scenarioStars: close.scenarioStars ?? input.scenarioStars,
    latestReport: m.report,
  };
}

/** Grund zum Anhalten nach `close`, sonst `null`. */
export function stopReason(close: ModelClose): SimulateStop | null {
  if (close.month.bankrupt) return 'bankrupt';
  if (close.scenarioResultOpen) return 'scenario';
  if (close.decisions.some((d) => d.kind === 'strike')) return 'strike';
  return null;
}

/** Ergebnis mehrerer Abschlüsse in der Form eines einzelnen, dazu Zahl der Monate und Grund zum Anhalten. */
export interface SimulatedClose extends ModelClose {
  readonly monthsRun: number;
  readonly stoppedBy: SimulateStop | null;
}

/**
 * Fasst die Abschlüsse (älteste zuerst) zusammen: Spielstand, Zeitung, Fragen und Dialoge des letzten; Nachrichten und
 * Vogelschlag-Hinweise aller Monate (neueste zuerst); Sterne der letzten Änderung; Autosave, wenn einer fällig war.
 */
export function mergeCloses(closes: readonly ModelClose[], stoppedBy: SimulateStop | null): SimulatedClose {
  const last = closes[closes.length - 1];
  if (!last) throw new Error('mergeCloses: no month was closed');
  const messages: GameMessage[] = [];
  for (let i = closes.length - 1; i >= 0; i--) messages.push(...closes[i].messages);
  let scenarioStars = null;
  for (const c of closes) if (c.scenarioStars) scenarioStars = c.scenarioStars;
  return {
    ...last,
    messages,
    birdStrikeAlerts: closes.flatMap((c) => c.birdStrikeAlerts),
    scenarioStars,
    autosave: closes.some((c) => c.autosave),
    monthsRun: closes.length,
    stoppedBy,
  };
}

/**
 * Rechnet bis zu `count` Monate (1 bis `MAX_SIMULATE_MONTHS`). `onMonth` wird nach jedem Monat gerufen (Fortschritt)
 * und darf warten, damit die Oberfläche zwischendurch zeichnen kann.
 */
export async function simulateMonths(
  input: ModelCloseInput,
  count: number,
  onMonth: (done: number, total: number) => void | Promise<void> = () => {},
  env: ModelEnv = defaultModelEnv(),
  newId: () => number = nextMessageId,
): Promise<SimulatedClose> {
  const total = Math.max(1, Math.min(MAX_SIMULATE_MONTHS, Math.floor(count) || 1));
  const closes: ModelClose[] = [];
  let current = input;
  let stoppedBy: SimulateStop | null = null;
  for (let i = 0; i < total; i++) {
    const close = modelMonthClose(current, env, newId);
    closes.push(close);
    await onMonth(i + 1, total);
    stoppedBy = stopReason(close);
    if (stoppedBy) break;
    current = nextCloseInput(current, close);
  }
  return mergeCloses(closes, stoppedBy);
}
