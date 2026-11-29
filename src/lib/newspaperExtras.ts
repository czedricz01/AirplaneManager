/**
 * The smaller parts of the monthly paper, around the front page and the
 * columns (lib/newspaper.ts):
 *
 *   - letters to the editor and a quote, written from the month's figures
 *     (full planes, empty planes, a record, a crisis, a strike, a rival);
 *   - classified ads of the decade, from invented firms;
 *   - travel weather for four regions, by season;
 *   - a box of numbers: airlines by capital, the best and worst route.
 *
 * Everything is picked by the month and the airline's name (Variety), never
 * at random, so the same month always prints the same paper. The people and
 * firms are invented.
 */
import type { EditionInput } from './newspaper';
import { CALENDAR_START_YEAR, formatCurrency } from './format';

// --- Choosing deterministically ---------------------------------------------------

/** Picks from lists by a seed made of the month and the airline's name. */
export interface Variety {
  /** One entry of `list`; `salt` keeps different choices of the same month independent. */
  pick<T>(list: readonly T[], salt: number): T;
}

export function variety(offset: number, airlineName: string): Variety {
  let h = (Math.imul(offset + 1, 2654435761) >>> 0) ^ 0x9e3779b9;
  for (let i = 0; i < airlineName.length; i++) h = Math.imul(h ^ airlineName.charCodeAt(i), 16777619) >>> 0;
  return {
    pick<T>(list: readonly T[], salt: number): T {
      let x = (h ^ Math.imul(salt + 1, 0x85ebca6b)) >>> 0;
      x = Math.imul(x ^ (x >>> 15), 0x2c1b3c6d) >>> 0;
      x = (x ^ (x >>> 12)) >>> 0;
      return list[x % list.length];
    },
  };
}

// --- Letters and quotes --------------------------------------------------------------

export interface Letter {
  text: string;
  from: string;
}

const FIRST = ['A.', 'B.', 'C.', 'D.', 'E.', 'F.', 'G.', 'H.', 'J.', 'K.', 'L.', 'M.', 'N.', 'P.', 'R.', 'S.', 'T.', 'W.'];
const LAST = ['Hartley', 'Okafor', 'Lindqvist', 'Moreau', 'Tanaka', 'Becker', 'Alvarez', 'Novak', 'Fitzgerald', 'Rossi', 'Kowalski', 'Mendes', 'Nakamura', 'Andersen', 'Dubois', 'Schultz', 'Haddad', 'Oyelaran', 'Park', 'Whitfield'];
const ANALYST_FIRMS = ['Meridian Capital', 'Northgate Research', 'Halcyon Securities', 'Aerostat Partners', 'Bluewater Advisory'];

type Writer = (ctx: LetterContext) => string | null;

interface LetterContext {
  name: string;
  /** A route of the airline, "FRA–LHR". */
  route: string | null;
  loadFactor: number | null;
  profit: number;
  profitBefore: number | null;
  reputation: number | null;
  crisis: string | null;
  strike: boolean;
  decade: number;
}

/** Letters that fit the month; each returns null when its subject is not in the news. */
const LETTERS: readonly Writer[] = [
  c => c.loadFactor !== null && c.loadFactor > 0.92 && c.route
    ? `Three weeks I waited for a seat on ${c.name}’s ${c.route} flight. Every one was full. Is it too much to ask for another departure?` : null,
  c => c.loadFactor !== null && c.loadFactor > 0.92 && c.route
    ? `Packed to the last seat again on ${c.route}. Good for ${c.name}’s accounts, I am sure, less so for my knees.` : null,
  c => c.loadFactor !== null && c.loadFactor < 0.55 && c.route
    ? `I had a whole row to myself on ${c.name}’s ${c.route} service last week. Lovely for me, but how long can they keep that up?` : null,
  c => c.loadFactor !== null && c.loadFactor < 0.55
    ? `Half-empty planes and high fares: perhaps ${c.name} should try lower prices before it runs out of passengers altogether.` : null,
  c => c.reputation !== null && c.reputation >= 70
    ? `A word of thanks to the crew of ${c.name}. Courteous, punctual and a decent meal. More airlines should take note.` : null,
  c => c.reputation !== null && c.reputation < 40
    ? `Late again, luggage lost again. ${c.name} would do well to spend less on advertising and more on its passengers.` : null,
  c => c.crisis ? `With ${c.crisis} in the headlines, who can afford to fly? I have put my holiday off for another year.` : null,
  c => c.crisis ? `The airlines tell us ${c.crisis} is to blame for every fare rise. I wonder whether they will be as quick to cut fares when it is over.` : null,
  c => c.strike ? `My sympathies are with the ${c.name} staff. Nobody strikes for fun. Management should sit down and listen.` : null,
  c => c.strike ? `Stranded by the ${c.name} strike with two children and a dog. Somebody please explain how this is fair to passengers.` : null,
];

/** Letters about flying in general, by decade, for months with little else to write about. */
const NOSTALGIA: Record<number, readonly string[]> = {
  1960: ['Flying used to mean dressing up. Now I see men boarding jets without a tie. Whatever next?', 'My first jet flight halved the journey to my sister’s. I shall never take the boat again.'],
  1970: ['The jumbo is magnificent, but must the queue for the lavatory be as long as the aircraft?', 'Package holidays have made Spain as close as the seaside. My grandmother would not believe it.'],
  1980: ['Since the fares were freed I fly twice a year instead of once a decade. Long may it last.', 'Is there any airline left that serves a hot meal in economy? I ask for a friend with an appetite.'],
  1990: ['Two engines across the Atlantic? I still count the engines before I board, and I like to see four.', 'Frequent flyer miles are the only thing in my wallet that grows.'],
  2000: ['I booked my ticket on the internet in five minutes and spent ninety in the security queue.', 'Ten pounds to fly to Rome, thirty to bring a suitcase. Modern travel in a sentence.'],
  2010: ['The wi-fi worked over the Atlantic. I am not sure that is entirely a good thing.', 'Paper boarding passes are history. My phone battery has never been so important.'],
  2020: ['After the lockdowns, the hum of a full departure hall sounds like music.', 'I now check the carbon figure next to the fare. Others should too.'],
};

/** Up to two letters for the month; a general one when nothing in the news fits. */
export function lettersFor(input: EditionInput, v: Variety): Letter[] {
  const r = input.report;
  const routes = (r.routes || []).filter(x => x.capacity && x.capacity > 0);
  const pax = routes.reduce((s, x) => s + (x.paxPerWeek || 0), 0);
  const cap = routes.reduce((s, x) => s + (x.capacity || 0), 0);
  const year = CALENDAR_START_YEAR + Math.floor(input.offset / 12);
  const ctx: LetterContext = {
    name: input.airlineName || 'Your airline',
    route: routes.length > 0 ? v.pick(routes, 21).name : null,
    loadFactor: cap > 0 ? pax / cap : null,
    profit: r.totalProfit,
    profitBefore: input.prevReport?.totalProfit ?? null,
    reputation: Number.isFinite(r.reputation) ? r.reputation! : null,
    crisis: (input.eventsRunning || [])[0]?.title ?? null,
    strike: !!input.strike,
    decade: Math.min(2020, Math.floor(year / 10) * 10),
  };
  const fitting = LETTERS.map(w => w(ctx)).filter((t): t is string => !!t);
  const texts: string[] = [];
  if (fitting.length > 0) texts.push(v.pick(fitting, 22));
  const rest = fitting.filter(t => !texts.includes(t));
  texts.push(rest.length > 0 && v.pick([true, false], 23) ? v.pick(rest, 24) : v.pick(NOSTALGIA[ctx.decade] ?? NOSTALGIA[2020], 25));
  const city = (id: string | undefined) => (id ? input.airportName?.(id) || id : null);
  const home = city(input.homeAirport);
  return texts.slice(0, 2).map((text, i) => ({
    text,
    from: `${v.pick(FIRST, 30 + i)} ${v.pick(LAST, 40 + i)}${home && i === 0 ? `, ${home}` : ''}`,
  }));
}

/** A quote of the month: an analyst on the results, or a rival chief on its expansion. */
export function quoteFor(input: EditionInput, v: Variety): { text: string; who: string } | null {
  const name = input.airlineName || 'Your airline';
  const analyst = `${v.pick(FIRST, 50)} ${v.pick(LAST, 51)}, ${v.pick(ANALYST_FIRMS, 52)}`;
  const rival = (input.rivalMoves || []).find(m => m.kind === 'expansion' || m.kind === 'founded');
  if (rival && v.pick([true, false], 53)) {
    return {
      text: v.pick([
        `We are not here to make up the numbers. Passengers will see what ${rival.airline} can do.`,
        `Every new route is a promise to our customers, and we keep our promises.`,
        `Competition is good for travellers, and we intend to be very good for travellers.`,
      ], 54),
      who: `Chief executive, ${rival.airline}`,
    };
  }
  const p = input.report.totalProfit;
  const before = input.prevReport?.totalProfit;
  if (!Number.isFinite(p)) return null;
  const text = p < 0
    ? v.pick([
        `${name} has to show us a path back to profit, and soon. The market’s patience is not endless.`,
        `Losses like these are survivable once. Twice, and the questions get much harder.`,
      ], 55)
    : before !== undefined && p > before
      ? v.pick([
          `${name} is doing the boring things well: full planes, sensible fares, costs under control.`,
          `We are raising our forecast for ${name}. The network is starting to pay off.`,
        ], 56)
      : v.pick([
          `${name} remains profitable, but growth is slowing. We would like to see new routes.`,
          `A solid month for ${name}. Nothing spectacular, nothing to worry about.`,
        ], 57);
  return { text, who: analyst };
}

// --- Ads --------------------------------------------------------------------------

export interface Ad {
  title: string;
  text: string;
}

/** Invented firms and their ads, by decade. */
const ADS: Record<number, readonly Ad[]> = {
  1960: [
    { title: 'Skyline Luggage Co.', text: 'Matched cases for the jet traveller. Light as a feather, strong as an ox.' },
    { title: 'Hotel Belvedere', text: 'Steps from the air terminal. Telephone in every room.' },
    { title: 'Learn to Fly!', text: 'Private pilot licence in twelve weeks. Clearwater Aero Club.' },
    { title: 'Aurora Wristwatches', text: 'Two time zones on one dial. Made for the jet age.' },
    { title: 'Coastal Travel Bureau', text: 'Sun, sea and sky. Ask about our jet holidays to the Mediterranean.' },
  ],
  1970: [
    { title: 'Sunburst Holidays', text: 'Fourteen nights in Majorca by jumbo jet. Prices from just £79.' },
    { title: 'Polaroid-Style Cameras at Kestrel’s', text: 'Snap your holiday and see it in a minute.' },
    { title: 'Nimbus Duty Free', text: 'Perfume, spirits and cigarettes at airport prices.' },
    { title: 'Air Cadet Recruitment', text: 'Earn your wings. Apply today.' },
    { title: 'Grandview Airport Hotels', text: 'Colour television and a heated pool. Shuttle every 20 minutes.' },
  ],
  1980: [
    { title: 'Velocity Car Rental', text: 'Pick up at the gate, drop off at the gate. Members go first.' },
    { title: 'Executive Class Luggage', text: 'Wheels on a suitcase! The future of travel is here.' },
    { title: 'Portable Cassette Players', text: 'Your music on every flight. Only at Harmon & Grey.' },
    { title: 'Club Paradiso', text: 'All-inclusive Caribbean holidays. Fly direct from your local airport.' },
    { title: 'Learn a Language in Six Weeks', text: 'Business travellers love the Linguaphone method.' },
  ],
  1990: [
    { title: 'Mobile Phones at Cellnet Plus', text: 'Stay in touch from the departure lounge.' },
    { title: 'Horizon Laptops', text: 'Work at 35,000 feet. Battery lasts a whole flight.' },
    { title: 'Eurotour Rail & Fly', text: 'One ticket, train to the airport and on to 80 cities.' },
    { title: 'Global Phone Cards', text: 'Call home from any airport for less.' },
    { title: 'Pinewood Lodge Hotels', text: 'Free airport parking for a fortnight with every stay.' },
  ],
  2000: [
    { title: 'FlyCheap.com', text: 'Compare fares from 400 airlines in seconds.' },
    { title: 'Noise-Cancelling Headphones', text: 'Sleep through the engines. Quietude Audio.' },
    { title: 'Airport Lounge Pass', text: 'Escape the crowds in over 600 lounges worldwide.' },
    { title: 'Compass Travel Insurance', text: 'Volcanoes, strikes, lost bags: we have you covered.' },
    { title: 'Digital Cameras at Pixelworks', text: 'Ten megapixels for your next adventure.' },
  ],
  2010: [
    { title: 'Roamly eSIM', text: 'Land and you are online. Data in 190 countries.' },
    { title: 'Carry-On Smart Cases', text: 'GPS tracking and a built-in charger. Never lose a bag again.' },
    { title: 'Carbon Offset Your Flight', text: 'Plant trees for every kilometre. GreenSky Trust.' },
    { title: 'Ride-Share to the Airport', text: 'Book in one tap. Fixed price, no surprises.' },
    { title: 'Global Entry Express', text: 'Skip the passport queue with biometric gates.' },
  ],
  2020: [
    { title: 'Sustainable Fuel Pledge', text: 'Add SAF to your ticket and cut your flight’s emissions.' },
    { title: 'Work From Anywhere Visas', text: 'Live by the sea, work in the cloud. Ask our travel desk.' },
    { title: 'Smart Neck Pillow', text: 'Inflates in seconds, tracks your sleep.' },
    { title: 'Electric Air Taxi Preview', text: 'Book a seat on the first city flights. Limited places.' },
    { title: 'Rail & Air Pass', text: 'Night trains and short flights on one booking.' },
  ],
};

/** Two ads of the decade. */
export function adsFor(offset: number, v: Variety): Ad[] {
  const year = CALENDAR_START_YEAR + Math.floor(offset / 12);
  const pool = ADS[Math.min(2020, Math.floor(year / 10) * 10)] ?? ADS[2020];
  const first = v.pick(pool, 60);
  const rest = pool.filter(a => a !== first);
  return [first, v.pick(rest, 61)];
}

// --- Weather ----------------------------------------------------------------------

type Season = 'winter' | 'spring' | 'summer' | 'autumn';

/** Northern seasons by month; the southern hemisphere has them the other way round. */
const SEASON: readonly Season[] = ['winter', 'winter', 'spring', 'spring', 'spring', 'summer', 'summer', 'summer', 'autumn', 'autumn', 'autumn', 'winter'];

const WEATHER: Record<string, Record<Season, readonly string[]>> = {
  Europe: {
    winter: ['Snow and fog at northern airports; de-icing queues likely.', 'Cold and clear over the Alps; gales in the North Sea.'],
    spring: ['Mild and showery; good flying weather.', 'Changeable, with spring storms in the west.'],
    summer: ['Hot and sunny in the south; thunderstorms in the afternoons.', 'Heatwave over the Mediterranean; holiday airports busy.'],
    autumn: ['Fog in the mornings, wind in the evenings.', 'Autumn gales sweep in from the Atlantic.'],
  },
  'North America': {
    winter: ['Blizzards in the Midwest and the Northeast; expect delays.', 'Lake-effect snow around Chicago; Florida warm and dry.'],
    spring: ['Tornado season on the plains; storms in the south.', 'Mild on both coasts; thunderstorms inland.'],
    summer: ['Afternoon thunderstorms around the hubs.', 'Hot and humid in the east; wildfire smoke in the west.'],
    autumn: ['Hurricane watch along the Gulf coast.', 'Crisp and clear; the best flying weather of the year.'],
  },
  Asia: {
    winter: ['Dry and cold in the north; mild in the south-east.', 'Snow in Japan and Korea; clear skies over India.'],
    spring: ['Dust in the north of China; warm in the tropics.', 'Cherry blossom weather in Japan; pre-monsoon heat in India.'],
    summer: ['Monsoon rains over South Asia; typhoon risk in the Pacific.', 'Typhoons threaten Hong Kong and Taiwan; heavy rain in India.'],
    autumn: ['Late typhoons in the Pacific; the monsoon retreats.', 'Clear and pleasant across most of the region.'],
  },
  'Southern Hemisphere': {
    winter: ['Cool and wet in Sydney and Cape Town; snow in the Andes.', 'Winter storms in the Southern Ocean; clear over Brazil.'],
    spring: ['Warming up in Australia; storms over the pampas.', 'Mild and breezy from Perth to Buenos Aires.'],
    summer: ['Hot and dry in Australia; bushfire risk high.', 'Summer storms over São Paulo; long sunny days in New Zealand.'],
    autumn: ['Settled weather across the region.', 'Cooler nights, calm days; ideal flying.'],
  },
};

const FLIP: Record<Season, Season> = { winter: 'summer', summer: 'winter', spring: 'autumn', autumn: 'spring' };

/** Travel weather for the coming month (`dated`, the month the paper is dated). */
export function weatherFor(dated: number, v: Variety): { region: string; text: string }[] {
  const north = SEASON[((dated % 12) + 12) % 12];
  return Object.entries(WEATHER).map(([region, bySeason], i) => {
    const season = region === 'Southern Hemisphere' ? FLIP[north] : north;
    return { region, text: v.pick(bySeason[season], 70 + i) };
  });
}

// --- Numbers ----------------------------------------------------------------------

export interface NumbersBox {
  /** Airlines by capital, the largest first, at most five, the player always included. */
  ranking: { name: string; value: string; you: boolean }[];
  best?: { name: string; value: string };
  worst?: { name: string; value: string };
  /** Seats filled on all routes, "84%". */
  loadFactor?: string;
}

export function numbersFor(input: EditionInput): NumbersBox {
  const box: NumbersBox = { ranking: [] };
  const list = [...(input.ranking || [])].filter(a => Number.isFinite(a.capital)).sort((a, b) => b.capital - a.capital);
  if (list.length > 0) {
    const top = list.slice(0, 5);
    const you = list.find(a => a.you);
    if (you && !top.includes(you)) top[top.length - 1] = you;
    box.ranking = top.map(a => ({ name: a.name, value: formatCurrency(a.capital), you: !!a.you }));
  }
  const routes = (input.report.routes || []).filter(r => Number.isFinite(r.profit));
  if (routes.length > 0) {
    const sorted = [...routes].sort((a, b) => b.profit - a.profit);
    box.best = { name: sorted[0].name, value: formatCurrency(sorted[0].profit) };
    if (sorted.length > 1) {
      const w = sorted[sorted.length - 1];
      box.worst = { name: w.name, value: formatCurrency(w.profit) };
    }
    const cap = routes.reduce((s, r) => s + (r.capacity || 0), 0);
    const pax = routes.reduce((s, r) => s + (r.paxPerWeek || 0), 0);
    if (cap > 0) box.loadFactor = `${Math.round((pax / cap) * 100)}%`;
  }
  return box;
}
