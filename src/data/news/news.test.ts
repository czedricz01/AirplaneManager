import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import rows1960 from './news1960s';
import rows1970 from './news1970s';
import rows1980 from './news1980s';
import rows1990 from './news1990s';
import rows2000 from './news2000s';
import rows2010 from './news2010s';
import rows2020 from './news2020s';
import { LAST_REAL_NEWS_OFFSET, loadMonthNews, newsKey, newsSources } from './index';
import { futureNews } from './future';

const ALL = [rows1960, rows1970, rows1980, rows1990, rows2000, rows2010, rows2020];

describe('Echte Nachrichten je Monat', () => {
  it('jeder Monat von 01/1960 bis 11/2026 genau einmal, im richtigen Jahrzehnt', () => {
    const seen = new Set<string>();
    ALL.forEach((rows, i) => {
      for (const r of rows) {
        const year = Number(r[0].slice(0, 4));
        assert.equal(Math.floor(year / 10) * 10, 1960 + i * 10, `${r[0]} im falschen Jahrzehnt`);
        assert.ok(!seen.has(r[0]), `${r[0]} doppelt`);
        seen.add(r[0]);
        assert.ok([1, 2, 3].includes(r[1]), `${r[0]}: Stufe ${r[1]}`);
        for (const text of r.slice(2) as string[]) assert.ok(text.length > 3, `${r[0]}: leerer Text`);
      }
    });
    for (let o = 0; o <= LAST_REAL_NEWS_OFFSET; o++) assert.ok(seen.has(newsKey(o)), `${newsKey(o)} fehlt`);
    assert.equal(seen.size, LAST_REAL_NEWS_OFFSET + 1);
  });

  it('nur wenige Monate übernehmen die Titelseite', () => {
    const top = ALL.flat().filter(r => r[1] === 3).length;
    assert.ok(top >= 10 && top <= 40, `${top} Monate mit Stufe 3`);
  });

  it('lädt einen Monat, danach erfundene Meldungen, gekennzeichnet', async () => {
    const moon = await loadMonthNews((1969 - 1960) * 12 + 6);
    assert.equal(moon?.key, '1969-07');
    assert.equal(moon?.importance, 3);
    assert.equal(moon?.fictional, false);
    const later = await loadMonthNews(LAST_REAL_NEWS_OFFSET + 1);
    assert.equal(later?.fictional, true);
    assert.equal(later?.key, '2026-12');
    assert.equal(await loadMonthNews(-1), null);
    assert.deepEqual(futureNews(900), futureNews(900));
    assert.deepEqual(newsSources('1969-07'), {
      world: 'https://en.wikipedia.org/wiki/July_1969',
      aviation: 'https://en.wikipedia.org/wiki/1969_in_aviation',
    });
  });
});
