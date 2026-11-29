/**
 * The real news of a month, loaded when the paper opens: one data file per
 * decade, fetched on demand so the game's first download stays small.
 * After the last researched month the news is invented (future.ts).
 */
import { futureNews } from './future';
import { rowToNews, type MonthNews, type NewsRow } from './types';

export { newsSources, type MonthNews, type NewsImportance, type NewsStory } from './types';

/** Months since 01/1960 of the last month with real news: 11/2026. */
export const LAST_REAL_NEWS_OFFSET = (2026 - 1960) * 12 + 10;

const LOADERS: Record<number, () => Promise<{ default: readonly NewsRow[] }>> = {
  1960: () => import('./news1960s'),
  1970: () => import('./news1970s'),
  1980: () => import('./news1980s'),
  1990: () => import('./news1990s'),
  2000: () => import('./news2000s'),
  2010: () => import('./news2010s'),
  2020: () => import('./news2020s'),
};

const pad2 = (n: number) => String(n).padStart(2, '0');

/** "YYYY-MM" of a month offset. */
export function newsKey(offset: number): string {
  return `${1960 + Math.floor(offset / 12)}-${pad2((((offset % 12) + 12) % 12) + 1)}`;
}

const cache = new Map<number, Map<string, MonthNews>>();

/** The news of a month (months since 01/1960), or null for a month before 1960 or one the data lacks. */
export async function loadMonthNews(offset: number): Promise<MonthNews | null> {
  if (offset < 0) return null;
  if (offset > LAST_REAL_NEWS_OFFSET) return futureNews(offset);
  const decade = Math.floor((1960 + Math.floor(offset / 12)) / 10) * 10;
  let byKey = cache.get(decade);
  if (!byKey) {
    const loader = LOADERS[decade];
    if (!loader) return null;
    const rows = (await loader()).default;
    byKey = new Map(rows.map(r => [r[0], rowToNews(r)]));
    cache.set(decade, byKey);
  }
  return byKey.get(newsKey(offset)) ?? null;
}
