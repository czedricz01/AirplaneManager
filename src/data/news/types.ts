/**
 * Real news for the newspaper: for every month from 01/1960 to 11/2026 the
 * most important world event and one aviation event of that month.
 *
 * Sources: the facts were written from general knowledge and checked against
 * the English Wikipedia pages of each month ("January 1960" … , world news)
 * and of each year in aviation ("1960 in aviation" …); 2025 and 2026 were
 * taken from the pages "2025", "2026", "2025 in aviation" and "2026 in
 * aviation". `newsSources` builds the two links for a month. The texts are
 * short paraphrases written for the game, in English like every in-game text.
 *
 * Importance decides the size in the paper: 3 = era-defining (takes the front
 * page), 2 = a large box beside the lead, 1 = a column.
 */

export type NewsImportance = 1 | 2 | 3;

/** One month: key "YYYY-MM", importance of the world news, world headline and text, aviation headline and text. */
export type NewsRow = readonly [key: string, importance: NewsImportance, worldHeadline: string, worldText: string, aviationHeadline: string, aviationText: string];

export interface NewsStory {
  headline: string;
  text: string;
}

export interface MonthNews {
  /** "YYYY-MM" of the month the news is from. */
  key: string;
  importance: NewsImportance;
  world: NewsStory;
  aviation: NewsStory;
  /** Months after the last researched one: invented for the game world, and marked so in the paper. */
  fictional: boolean;
}

const MONTH_NAMES = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

/** The Wikipedia pages a month's news was checked against. */
export function newsSources(key: string): { world: string; aviation: string } {
  const [y, m] = key.split('-').map(Number);
  return {
    world: `https://en.wikipedia.org/wiki/${MONTH_NAMES[m - 1]}_${y}`,
    aviation: `https://en.wikipedia.org/wiki/${y}_in_aviation`,
  };
}

export function rowToNews(row: NewsRow): MonthNews {
  const [key, importance, wh, wt, ah, at] = row;
  return { key, importance, world: { headline: wh, text: wt }, aviation: { headline: ah, text: at }, fictional: false };
}
