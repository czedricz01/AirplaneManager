/**
 * News after the last researched month (11/2026): invented for the game world
 * and marked as such in the paper. Plain, general stories that could happen
 * in some year; none names a real person. Picked by the month, so the same
 * month always prints the same story, and each pool runs through before a
 * story repeats.
 */
import type { MonthNews, NewsStory } from './types';

const WORLD: readonly NewsStory[] = [
  { headline: 'Leaders Sign Sweeping Climate Accord', text: 'Delegates from over 150 nations agree binding cuts in emissions and a fund to help the poorest countries adapt.' },
  { headline: 'Crewed Mission Lands on Mars', text: 'After a seven-month voyage, the first astronauts set foot on the red planet as billions watch the pictures arrive.' },
  { headline: 'World Population Passes Nine Billion', text: 'Demographers mark the milestone as growth slows in most regions and cities keep swelling.' },
  { headline: 'Fusion Plant Feeds Power Into the Grid', text: 'A demonstration reactor delivers electricity to homes for the first time, decades after the idea was born.' },
  { headline: 'Global Pandemic Treaty Takes Effect', text: 'Countries commit to share data, vaccines and early warnings after years of negotiation.' },
  { headline: 'Arctic Shipping Route Opens Year-Round', text: 'Ice loss lets cargo ships cross the top of the world in every season, shortening routes between Asia and Europe.' },
  { headline: 'Quantum Computers Break Old Encryption', text: 'Governments and banks rush to new codes after researchers crack a widely used standard.' },
  { headline: 'Megacity Floods Spur Coastal Defence Plans', text: 'Record storm surges push several coastal capitals to approve sea walls on a scale never built before.' },
  { headline: 'Moon Base Welcomes Its First Long-Stay Crew', text: 'An international team begins a six-month stay at the lunar south pole.' },
  { headline: 'Trade Pact Creates World’s Largest Market', text: 'A new agreement removes most tariffs between dozens of economies across three continents.' },
  { headline: 'Universal Cancer Vaccine Approved', text: 'Regulators approve a treatment that trains the immune system against many tumour types.' },
  { headline: 'Global Election Year Ends Peacefully', text: 'More than half the world’s voters went to the polls this year, and observers report few disputes.' },
  { headline: 'Desalination Ends Drought Emergency', text: 'Solar-powered plants bring water to a region that had rationed it for years.' },
  { headline: 'Self-Driving Cars Outnumber Taxis', text: 'In several large cities more passengers now ride in driverless cars than in cabs with a driver.' },
  { headline: 'Scientists Revive Extinct Species', text: 'A herd of animals bred from preserved DNA is released into a protected reserve.' },
  { headline: 'Space Telescope Finds Signs of Distant Life', text: 'Astronomers report gases in an exoplanet’s air that are hard to explain without living things.' },
];

const AVIATION: readonly NewsStory[] = [
  { headline: 'Hydrogen Airliner Enters Service', text: 'The first passenger jet burning hydrogen flies its debut route, emitting only water vapour.' },
  { headline: 'Electric Commuter Planes Link Island Chains', text: 'Battery aircraft take over short hops between islands, cutting fares and noise.' },
  { headline: 'Supersonic Travel Returns to the Atlantic', text: 'A new generation of quieter supersonic jets offers London to New York in three and a half hours.' },
  { headline: 'Air Taxis Begin Rooftop Service', text: 'Electric vertical-take-off aircraft start scheduled flights between city-centre vertiports.' },
  { headline: 'Sustainable Fuel Mandate Tightens', text: 'Airlines must now blend a larger share of sustainable fuel into every tank.' },
  { headline: 'Biometric Boarding Goes Worldwide', text: 'Passengers at most large airports now walk through without showing a passport or boarding pass.' },
  { headline: 'Blended-Wing Airliner Makes First Flight', text: 'A wide, flat airliner that is all wing promises a fifth less fuel per seat.' },
  { headline: 'Single-Pilot Cargo Flights Approved', text: 'Regulators allow freighters to fly with one pilot on board and a second watching from the ground.' },
  { headline: 'Mega-Hub Opens in the Desert', text: 'A new airport built for 200 million passengers a year opens its first terminal.' },
  { headline: 'Open-Rotor Engine Certified', text: 'An engine with uncovered fan blades wins approval, promising large cuts in fuel burn.' },
  { headline: 'Ultra-Long-Haul Record Broken', text: 'A twin-engine jet flies more than 20 hours nonstop between two continents with paying passengers.' },
  { headline: 'Contrail Avoidance Becomes Standard', text: 'Airlines now route flights around air that would form warming contrails, at a small cost in fuel.' },
  { headline: 'Space Hops Sold to Tourists', text: 'A rocket-plane takes paying passengers to the edge of space and back in under two hours.' },
  { headline: 'Air Traffic Control Goes Fully Digital', text: 'Remote towers and satellite tracking replace radar on the busiest corridors.' },
];

const pick = <T,>(pool: readonly T[], n: number): T => pool[((n % pool.length) + pool.length) % pool.length];

/** The invented news of a month after 11/2026. Importance stays at 1 or 2: the game's own story keeps the front page. */
export function futureNews(offset: number): MonthNews {
  const year = 1960 + Math.floor(offset / 12);
  const month = (((offset % 12) + 12) % 12) + 1;
  return {
    key: `${year}-${String(month).padStart(2, '0')}`,
    importance: offset % 5 === 0 ? 2 : 1,
    // Different strides, so world and aviation stories do not always come in the same pairs.
    world: pick(WORLD, offset * 7),
    aviation: pick(AVIATION, offset * 5 + 3),
    fictional: true,
  };
}
