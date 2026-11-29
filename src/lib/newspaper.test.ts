import test from 'node:test';
import assert from 'node:assert/strict';

import { FILLER_STORIES, buildEdition, fillerFor, rivalMoves, type EditionInput } from './newspaper';
import { setDecimalSymbol } from './format';

setDecimalSymbol('.');

const quiet = (over: Partial<EditionInput> = {}): EditionInput => ({
  offset: 180, // 01/1975, the paper is dated February 1975
  airlineName: 'Neo Airlines',
  report: { totalProfit: 1_000_000, routeRevenues: 8_000_000, paxTotal: 30_000, transferPax: 1_200, reputation: 62 },
  prevReport: { totalProfit: 900_000, routeRevenues: 7_500_000, reputation: 61 },
  ...over
});

const oil = { title: '1973 Oil Crisis', description: 'An oil embargo.', demandMultiplier: 0.9, fuelMultiplier: 2, duration: 18 };
const surge = { title: 'Summer Vacation Surge', demandMultiplier: 1.12, fuelMultiplier: 1.05, duration: 3 };
const expansion = { airline: 'Lufthansa', code: 'LH', hub: 'FRA', kind: 'expansion' as const, destinations: ['JFK', 'ORD'], count: 2 };
const defect = { kind: 'technical' as const, title: 'Technical defect: D-ABXA', text: 'Technical defect: D-ABXA: 25% of flights cancelled on FRA-LHR.', cancelShare: 0.25 };

test('the headline goes to the biggest news, in a fixed order', () => {
  const airportStrike = { kind: 'airport-strike' as const, title: 'Airport strike at CDG', text: 'Airport strike at CDG: 30% of flights cancelled on FRA-CDG, LHR-CDG.', cancelShare: 0.3, routeCount: 2, ref: 'CDG' };
  const everything: Partial<EditionInput> = {
    eventsStarted: [surge, oil],
    strike: { morale: 28 },
    disruptions: [defect, airportStrike],
    milestones: [{ title: 'Ten aircraft', detail: 'A fleet rather than a handful of aeroplanes.' }],
    chronicle: [{ offset: 180, kind: 'record', key: 'record:profit', value: 1e6, text: 'Best month yet: $1,000,000 operating profit.' }],
    rivalMoves: [expansion],
    eventsEnded: [{ title: 'Economic Slump' }],
    scenario: { title: 'Jet Age', won: true, reason: 'Every goal met in 01/1975, 23 months before the deadline.' }
  };
  // Each story, and what to take away so the next one leads.
  const steps: [string, Partial<EditionInput>][] = [
    ['scenario', { scenario: null }],
    ['crisis', { eventsStarted: [surge] }],
    ['strike', { strike: null }],
    ['disruption', { disruptions: [defect] }], // across routes: above a milestone
    ['milestone', { milestones: [] }],
    ['record', { chronicle: [] }],
    ['disruption', { disruptions: [] }], // one grounded aircraft: below the records
    ['rival', { rivalMoves: [] }],
    ['event', { eventsStarted: [], eventsEnded: [] }],
    ['filler', {}]
  ];
  let input = quiet(everything);
  for (const [kind, drop] of steps) {
    assert.equal(buildEdition(input).kind, kind);
    input = { ...input, ...drop };
  }
  assert.equal(buildEdition(quiet({ ...everything, scenario: null, eventsStarted: [surge], strike: null })).headline, 'Airport Strike at CDG Snarls Neo Airlines Schedule');
});

test('the brief lists every disruption but the one on the front page', () => {
  const weather = { kind: 'weather' as const, title: 'Winter weather in Europe', text: 'Winter weather.', cancelShare: 0.15, routeCount: 5, ref: 'EU' };
  const strike = { kind: 'airport-strike' as const, title: 'Airport strike at CDG', text: 'x', cancelShare: 0.3, routeCount: 2, ref: 'CDG' };
  const paper = buildEdition(quiet({ disruptions: [defect, strike, weather] }));
  assert.equal(paper.kind, 'disruption');
  const brief = paper.columns.find(c => c.title === 'In brief')!;
  assert.match(brief.body, /Technical defect: D-ABXA and Winter weather in Europe will cost flights next month/);
  assert.doesNotMatch(brief.body, /Airport strike/);
});

test('a strike called in a month with bigger news still makes the paper', () => {
  const strikeEntry = { offset: 181, kind: 'strike' as const, text: 'Staff strike called for 02/1975, with morale at 28.' };
  const scenario = { title: 'Jet Age', won: true, reason: 'Every goal met in 01/1975.' };
  const paper = buildEdition(quiet({ scenario, strike: { morale: 27.6 }, chronicle: [strikeEntry] }));
  assert.equal(paper.kind, 'scenario');
  const brief = paper.columns.find(c => c.title === 'In brief')!;
  assert.ok(brief, 'the brief carries it');
  assert.match(brief.body, /Staff at Neo Airlines walk out: the unions have called a strike for February 1975, with morale at 28\./);
  assert.equal(brief.body.match(/strike/gi)!.length, 1, 'once, not again from the chronicle');

  // Behind a crisis as well.
  const crisis = buildEdition(quiet({ eventsStarted: [oil], strike: { morale: 30 } }));
  assert.equal(crisis.kind, 'crisis');
  assert.match(crisis.columns.find(c => c.title === 'In brief')!.body, /called a strike for February 1975/);

  // On the front page itself it is not repeated underneath.
  const front = buildEdition(quiet({ strike: { morale: 28 }, chronicle: [strikeEntry] }));
  assert.equal(front.kind, 'strike');
  assert.ok(front.columns.every(c => !/strike/i.test(c.body)));
});

test('a scenario decided at the close makes the front page, won or lost', () => {
  const won = buildEdition(quiet({ scenario: { title: 'Jet Age', won: true, reason: 'Every goal met in 01/1975.' } }));
  assert.equal(won.kind, 'scenario');
  assert.match(won.headline, /Neo Airlines/);
  assert.match(won.headline, /Jet Age/);
  assert.equal(won.subhead, 'Every goal met in 01/1975.');
  const lost = buildEdition(quiet({ scenario: { title: 'Oil Shock', won: false, reason: 'Capital fell below $0 at the end of 01/1975.' } }));
  assert.match(lost.headline, /Oil Shock/);
  assert.match(lost.lead, /The Oil Shock challenge is over for Neo Airlines/);
});

test('front-page stories name what happened', () => {
  const crisis = buildEdition(quiet({ eventsStarted: [oil] }));
  assert.match(crisis.headline, /^(1973 Oil Crisis|Airlines Reel as 1973 Oil Crisis)/);
  assert.match(crisis.subhead, /Demand −10%, fuel \+100%/);
  assert.equal(crisis.date, 'February 1975');
  assert.equal(crisis.issue, 'Vol. 16 · No. 2');
  assert.equal(crisis.price, '25¢');

  assert.match(buildEdition(quiet({ strike: { morale: 28.4 } })).headline, /Neo Airlines/);
  assert.equal(buildEdition(quiet({ disruptions: [{ ...defect, cancelShare: 0.1 }] })).kind, 'filler', 'a small disruption is no front-page news');
  assert.equal(buildEdition(quiet({ disruptions: [{ kind: 'airport-strike', title: 'Airport strike at CDG', text: 'x', cancelShare: 0.3, ref: 'CDG' }] })).headline,
    'Airport Strike at CDG Snarls Neo Airlines Schedule');

  const loss = buildEdition(quiet({ report: { totalProfit: -2e6, routeRevenues: 1e6 }, profitHistory: [5e5, -1e6, 2e5, 3e5, 1e5, 0] }));
  assert.equal(loss.kind, 'record');
  assert.match(loss.headline, /Neo Airlines/);
  assert.equal(buildEdition(quiet({ report: { totalProfit: -2e6, routeRevenues: 1e6 }, profitHistory: [-3e6] })).kind, 'filler', 'not with too little history');

  const names: Record<string, string> = { FRA: 'Frankfurt', JFK: 'New York', ORD: 'Chicago' };
  const rival = buildEdition(quiet({ rivalMoves: [expansion, { ...expansion, airline: 'Air France', code: 'AF', hub: 'CDG', destinations: ['JFK'], count: 1 }], airportName: id => names[id] || id }));
  assert.match(rival.headline, /^Lufthansa (Spreads|on the March|Goes on)/, 'the bigger expansion');
  assert.match(rival.lead, /New York and Chicago/);
  const watch = rival.columns.find(c => c.title === 'Rival watch')!;
  assert.equal(watch.body, 'Air France adds New York to its CDG network.');
  assert.doesNotMatch(watch.body, /Lufthansa/, 'the front-page story is not repeated');
});

test('the columns always carry results, markets and rivals, and the brief when there is one', () => {
  const plain = buildEdition(quiet({ ticker: { fuelPerLitre: 0.575, fuelTrend: '-4.0%', demand: 0.96, demandTrend: '+1.0%', rank: 2, airlines: 6 } }));
  assert.deepEqual(plain.columns.map(c => c.title), ['Neo Airlines results', 'Markets', 'Rival watch']);
  assert.match(plain.columns[0].body, /operating profit of \$1,000,000, up from \$900,000/);
  const recovery = buildEdition(quiet({ prevReport: { totalProfit: -5e5, routeRevenues: 1 } }));
  assert.match(recovery.columns[0].body, /\$1,000,000, against a loss of \$500,000 the month before/);
  assert.match(plain.columns[0].body, /30,000 passengers flew with the airline, 1,200 of them changing planes/);
  assert.match(plain.columns[0].body, /reputation rises to 62/);
  assert.match(plain.columns[1].body, /\$0\.575 a litre \(-4\.0% on the month\)/);
  assert.deepEqual(plain.ticker.map(t => t.value), ['$0.575/L', '96', '#2 of 6']);

  const busy = buildEdition(quiet({
    chronicle: [{ offset: 180, kind: 'network', key: 'region:NA', text: 'First route to North America: FRA-JFK.' }],
    launches: [{ tier: 'National', region: 'EU' }],
    ffpStarted: true
  }));
  assert.equal(busy.columns.length, 4);
  assert.equal(busy.columns[3].title, 'In brief');
  assert.match(busy.columns[3].body, /First route to North America.*national advertising campaign in Europe.*frequent flyer programme/);
});

test('a quiet month prints an era-appropriate filler, the same one every time', () => {
  for (const offset of [0, 45, 180, 230, 400, 700]) {
    const year = 1960 + Math.floor(offset / 12);
    const story = fillerFor(offset);
    assert.ok(year >= story.from && year <= story.to, `${story.headline} fits ${year}`);
  }
  assert.equal(fillerFor(0).headline, 'The Jet Age Takes Hold');
  assert.notEqual(fillerFor(0).headline, fillerFor(1).headline, 'consecutive months differ');
  assert.ok(FILLER_STORIES.every(f => f.from <= f.to));

  const a = buildEdition(quiet({ rivalMoves: [expansion], chronicle: [], eventsRunning: [{ title: '1973 Oil Crisis' }] }));
  const b = buildEdition(quiet({ rivalMoves: [expansion], chronicle: [], eventsRunning: [{ title: '1973 Oil Crisis' }] }));
  assert.deepEqual(a, b);
  assert.equal(buildEdition(quiet()).headline, fillerFor(180).headline);
});

test('rival moves compare the airlines before and after their turn', () => {
  const before = [
    { id: 'a', name: 'Alpha', code: 'AA', hub: 'FRA', fleet: [1, 2], routes: [{ origin: 'FRA', destination: 'LHR' }, { origin: 'FRA', destination: 'CDG' }] },
    { id: 'b', name: 'Beta', code: 'BB', hub: 'AMS', fleet: [1], routes: [] },
    { id: 'z', name: 'Zulu', code: 'ZZ', hub: 'MAD', fleet: [], routes: [] }
  ];
  const after = [
    { id: 'a', name: 'Alpha', code: 'AA', hub: 'FRA', fleet: [1, 2, 3], routes: [{ origin: 'FRA', destination: 'LHR' }, { origin: 'FRA', destination: 'JFK' }] },
    { id: 'b', name: 'Beta', code: 'BB', hub: 'AMS', fleet: [1], routes: [] },
    { id: 'c', name: 'Gamma', code: 'GG', hub: 'VIE', fleet: [1], routes: [{ origin: 'VIE', destination: 'FCO' }] }
  ];
  assert.deepEqual(rivalMoves(before, after).map(m => [m.airline, m.kind, m.destinations, m.count]), [
    ['Alpha', 'expansion', ['JFK'], 1],
    ['Alpha', 'closure', ['CDG'], 1],
    ['Alpha', 'fleet', [], 1],
    ['Gamma', 'founded', ['FCO'], 1],
    ['Zulu', 'folded', [], 0]
  ]);
  assert.deepEqual(rivalMoves(after, after), []);
});

test('the wording varies from month to month but not between two prints of one month', () => {
  const strike = (offset: number) => buildEdition(quiet({ offset, strike: { morale: 20 } })).headline;
  const headlines = new Set(Array.from({ length: 24 }, (_, i) => strike(180 + i)));
  assert.ok(headlines.size >= 3, `only ${headlines.size} wordings in two years`);
  assert.equal(strike(200), strike(200));
});

test('letters, quote, ads, weather and the numbers box', () => {
  const paper = buildEdition(quiet({
    offset: 186, // July 1975: summer in the north
    report: {
      totalProfit: 1_000_000, routeRevenues: 8_000_000, reputation: 75,
      routes: [
        { name: 'FRA–LHR', profit: 400_000, paxPerWeek: 950, capacity: 1000 },
        { name: 'FRA–CDG', profit: -50_000, paxPerWeek: 960, capacity: 1000 },
      ],
    },
    ranking: [{ name: 'Neo Airlines', capital: 5e7, you: true }, { name: 'Lufthansa', capital: 9e7 }, { name: 'Alitalia', capital: 2e7 }],
    homeAirport: 'FRA',
    airportName: id => (id === 'FRA' ? 'Frankfurt' : id),
  }));
  assert.equal(paper.newsOffset, 186);
  assert.equal(paper.letters!.length, 2);
  assert.match(paper.letters![0].from, /, Frankfurt$/);
  assert.ok(paper.quote && paper.quote.text.length > 10);
  assert.equal(paper.ads!.length, 2);
  assert.notEqual(paper.ads![0].title, paper.ads![1].title);
  assert.deepEqual(paper.weather!.map(w => w.region), ['Europe', 'North America', 'Asia', 'Southern Hemisphere']);
  assert.match(paper.weather![3].text, /Cool|Winter|winter|cool|snow|storm/i, 'winter in the south in August');
  assert.deepEqual(paper.numbers!.ranking.map(r => [r.name, r.you]), [['Lufthansa', false], ['Neo Airlines', true], ['Alitalia', false]]);
  assert.equal(paper.numbers!.best!.name, 'FRA–LHR');
  assert.equal(paper.numbers!.worst!.name, 'FRA–CDG');
  assert.equal(paper.numbers!.loadFactor, '96%');
});
