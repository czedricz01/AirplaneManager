import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { X } from 'lucide-react';
import type { Edition } from '../lib/newspaper';
import { CALENDAR_START_YEAR } from '../lib/format';
import { loadMonthNews, type MonthNews } from '../data/news';

/**
 * The month's newspaper. Its look follows the decade it is dated in: a
 * classic broadsheet in the 1960s, condensed type and warm paper in the
 * 1970s, a red masthead band in the 1980s, navy boxes in the 1990s, a blue
 * web-age front in the 2000s and a news-app layout from the 2010s on.
 *
 * Besides the game's own story it prints the real world and aviation news
 * of the month (data/news): a world event of the highest importance takes
 * the front page, a big one gets a box beside the lead, a smaller one a
 * column. After the last researched month the news is invented and marked.
 *
 * Closes on the button, on Escape and on a click beside the page.
 */

/** Fonts every platform has; no web font is loaded. */
const SERIF = 'Georgia, "Times New Roman", Times, "Liberation Serif", serif';
const CONDENSED = '"Arial Narrow", "Roboto Condensed", "Helvetica Neue Condensed", "Liberation Sans Narrow", "Arial", sans-serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';

interface Theme {
  /** Page and box colours. */
  paper: string;
  ink: string;
  muted: string;
  rule: string;
  accent: string;
  /** Background of the boxes; the page colour for the old papers. */
  box: string;
  head: string;
  body: string;
  label: string;
  /** The masthead: classic rules, a coloured band, or a slim app bar. */
  masthead: 'classic' | 'band' | 'app';
  /** Corner radius of boxes (the app look rounds them). */
  radius: number;
  /** Uppercase headlines (the 1970s tabloid feel). */
  shout?: boolean;
  tagline: string;
}

const THEMES: Record<number, Theme> = {
  1960: { paper: '#f4efe2', ink: '#1d1b17', muted: 'rgba(29,27,23,0.68)', rule: 'rgba(29,27,23,0.55)', accent: '#1d1b17', box: '#f4efe2', head: SERIF, body: SERIF, label: SERIF, masthead: 'classic', radius: 0, tagline: 'All the news that flies' },
  1970: { paper: '#efe3c8', ink: '#2a2118', muted: 'rgba(42,33,24,0.7)', rule: 'rgba(42,33,24,0.5)', accent: '#9a4a14', box: '#e8d9b8', head: CONDENSED, body: SERIF, label: CONDENSED, masthead: 'classic', radius: 0, shout: true, tagline: 'The jumbo-jet edition' },
  1980: { paper: '#f7f3ea', ink: '#141414', muted: 'rgba(20,20,20,0.66)', rule: 'rgba(20,20,20,0.35)', accent: '#b3121b', box: '#efe8d8', head: SERIF, body: SERIF, label: SANS, masthead: 'band', radius: 0, tagline: 'Deregulated and proud of it' },
  1990: { paper: '#faf8f2', ink: '#14181f', muted: 'rgba(20,24,31,0.66)', rule: 'rgba(20,24,31,0.3)', accent: '#1d3a6b', box: '#ebe7dc', head: SERIF, body: SERIF, label: SANS, masthead: 'band', radius: 2, tagline: 'Your window on the world of flight' },
  2000: { paper: '#ffffff', ink: '#1a1a1a', muted: 'rgba(26,26,26,0.62)', rule: 'rgba(26,26,26,0.18)', accent: '#0b5cad', box: '#f1f4f8', head: SANS, body: SERIF, label: SANS, masthead: 'band', radius: 3, tagline: 'aviationtimes.com' },
  2010: { paper: '#f2f3f5', ink: '#16181d', muted: 'rgba(22,24,29,0.6)', rule: 'rgba(22,24,29,0.12)', accent: '#d7322a', box: '#ffffff', head: SANS, body: SANS, label: SANS, masthead: 'app', radius: 10, tagline: 'Breaking news from the skies' },
  2020: { paper: '#edf2f0', ink: '#14201c', muted: 'rgba(20,32,28,0.62)', rule: 'rgba(20,32,28,0.12)', accent: '#0f7a62', box: '#ffffff', head: SANS, body: SANS, label: SANS, masthead: 'app', radius: 12, tagline: 'Flight, climate and the world' },
};

function themeFor(offset: number): Theme {
  const year = CALENDAR_START_YEAR + Math.floor(offset / 12);
  return THEMES[Math.max(1960, Math.min(2020, Math.floor(year / 10) * 10))];
}

export interface NewspaperOverlayProps {
  edition: Edition | null;
  open: boolean;
  onClose: () => void;
}

export function NewspaperOverlay({ edition, open, onClose }: NewspaperOverlayProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const [news, setNews] = useState<MonthNews | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    closeRef.current?.focus({ preventScroll: true });
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  // The real news of the month, from its decade's file. Older saved papers have no `newsOffset`: the month before the date.
  const newsOffset = edition ? edition.newsOffset ?? edition.offset - 1 : null;
  useEffect(() => {
    if (newsOffset === null) return;
    let active = true;
    setNews(null);
    loadMonthNews(newsOffset).then(n => { if (active) setNews(n); }).catch(() => { if (active) setNews(null); });
    return () => { active = false; };
  }, [newsOffset]);

  if (!open || !edition) return null;
  const t = themeFor(edition.offset);
  const worldLeads = news?.importance === 3 && edition.kind !== 'scenario';

  const box = (extra: CSSProperties = {}): CSSProperties => ({
    background: t.box,
    borderRadius: t.radius,
    ...(t.masthead === 'app' ? { boxShadow: '0 1px 3px rgba(0,0,0,0.08)' } : { border: `1px solid ${t.rule}` }),
    ...extra,
  });
  const kicker = (text: string, extra?: ReactNode) => (
    <div className="flex items-center gap-2 text-2xs uppercase tracking-label font-semibold mb-1" style={{ fontFamily: t.label, color: t.accent }}>
      <span>{text}</span>
      {extra}
    </div>
  );
  const fictionTag = news?.fictional
    ? <span className="px-1 rounded-sm" style={{ border: `1px solid ${t.rule}`, color: t.muted }}>Game world</span>
    : null;
  const headline = (text: string) => (t.shout ? text.toUpperCase() : text);

  const gameLead = (size: 'main' | 'second') => (
    <section>
      {kicker(size === 'main' ? 'Front page' : 'Also on the front page')}
      <h3
        id={size === 'main' ? 'newspaper-headline' : undefined}
        className={`font-semibold leading-[1.05] ${size === 'main' ? 'text-3xl sm:text-4xl' : 'text-2xl'}`}
        style={{ fontFamily: t.head }}
      >
        {headline(edition.headline)}
      </h3>
      <p className={`mt-1.5 ${size === 'main' ? 'text-base sm:text-lg' : 'text-sm'}`} style={{ color: t.muted, fontFamily: t.body }}>{edition.subhead}</p>
      <p
        className={`flow-root mt-2 leading-relaxed ${size === 'main' ? 'text-base' : 'text-sm'} ${t.masthead !== 'app' && size === 'main' ? 'first-letter:float-left first-letter:text-4xl first-letter:leading-[0.85] first-letter:font-semibold first-letter:mr-2 first-letter:mt-1' : ''}`}
        style={{ fontFamily: t.body }}
      >
        {edition.lead}
      </p>
    </section>
  );

  const worldStory = (size: 'lead' | 'box' | 'column') => news && (
    <section style={size === 'box' ? box({ padding: 14 }) : undefined}>
      {kicker(size === 'lead' ? 'World · Breaking' : 'World', fictionTag)}
      <h3
        id={size === 'lead' ? 'newspaper-headline' : undefined}
        className={`font-semibold leading-[1.05] ${size === 'lead' ? 'text-3xl sm:text-5xl' : size === 'box' ? 'text-xl sm:text-2xl' : 'text-base'}`}
        style={{ fontFamily: t.head }}
      >
        {headline(news.world.headline)}
      </h3>
      <p className={`mt-1.5 leading-relaxed ${size === 'lead' ? 'text-base sm:text-lg' : 'text-sm'}`} style={{ fontFamily: t.body, color: size === 'lead' ? t.ink : t.muted }}>
        {news.world.text}
      </p>
    </section>
  );

  const aviationStory = news && (
    <section style={box({ padding: 14 })}>
      {kicker('Aviation world', fictionTag)}
      <h4 className="font-semibold text-lg leading-tight" style={{ fontFamily: t.head }}>{headline(news.aviation.headline)}</h4>
      <p className="mt-1 text-sm leading-relaxed" style={{ fontFamily: t.body, color: t.muted }}>{news.aviation.text}</p>
    </section>
  );

  const columns = [...edition.columns];
  const showWorldColumn = news && news.importance === 1;

  return (
    <div
      key="newspaper"
      // Below the app's alerts (z-[5000]), so an alert raised meanwhile stays on top.
      className="absolute inset-0 z-[4900] bg-ground/75 flex items-center justify-center p-2 sm:p-4 overflow-hidden animate-appear"
      onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <article
        role="dialog"
        aria-modal="true"
        aria-labelledby="newspaper-headline"
        className="relative w-full max-w-5xl max-h-[94vh] overflow-y-auto px-4 sm:px-8 py-5 sm:py-6"
        style={{ background: t.paper, color: t.ink, fontFamily: t.body, borderRadius: t.masthead === 'app' ? 14 : 0 }}
      >
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          aria-label="Close the newspaper"
          className="absolute top-2 right-2 p-1.5 rounded-sm hover:opacity-70 focus-visible:outline focus-visible:outline-2 z-10"
          style={{ color: t.masthead === 'band' ? '#fff' : t.ink }}
        >
          <X size={20} />
        </button>

        <Masthead edition={edition} t={t} />

        {/* Front page */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 pt-4 pb-4" style={{ borderBottom: t.masthead === 'app' ? undefined : `1px solid ${t.rule}` }}>
          {worldLeads ? (
            <>
              <div className="lg:col-span-3">{worldStory('lead')}</div>
              <div className="lg:col-span-2">{gameLead('second')}</div>
              <div>{aviationStory}</div>
            </>
          ) : (
            <>
              <div className="lg:col-span-2">{gameLead('main')}</div>
              <div className="flex flex-col gap-4">
                {news?.importance === 2 && worldStory('box')}
                {aviationStory}
              </div>
            </>
          )}
        </div>

        {/* Columns */}
        <div className={`grid grid-cols-1 sm:grid-cols-2 ${columns.length + (showWorldColumn ? 1 : 0) >= 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'} gap-x-5 gap-y-4 pt-4`}>
          {showWorldColumn && (
            <Column title="Around the world" t={t} extra={fictionTag}>
              <strong style={{ fontFamily: t.head }}>{news!.world.headline}.</strong> {news!.world.text}
            </Column>
          )}
          {columns.map(c => (
            <Column key={c.title} title={c.title} t={t}>{c.body}</Column>
          ))}
        </div>

        {/* Letters, numbers, weather, ads */}
        <Extras edition={edition} t={t} box={box} />

        {/* Market ticker */}
        {edition.ticker.length > 0 && (
          <footer
            className="mt-4 pt-2 flex flex-wrap justify-center gap-x-6 gap-y-1 text-2xs uppercase tracking-label"
            style={{ borderTop: t.masthead === 'app' ? `1px solid ${t.rule}` : `3px double ${t.rule}`, fontFamily: t.label }}
          >
            {edition.ticker.map(item => (
              <span key={item.label} className="whitespace-nowrap">
                <span style={{ color: t.muted }}>{item.label}</span> <span className="font-semibold">{item.value}</span>
                {item.trend && item.trend !== '0%' && <span style={{ color: t.muted }}> {item.trend}</span>}
              </span>
            ))}
          </footer>
        )}
      </article>
    </div>
  );
}

function Masthead({ edition, t }: { edition: Edition; t: Theme }) {
  if (t.masthead === 'app') {
    return (
      <header className="flex items-center justify-between gap-3 pb-3 pr-8" style={{ borderBottom: `1px solid ${t.rule}` }}>
        <div className="flex items-center gap-2">
          <span className="inline-block w-2.5 h-2.5 rounded-full" style={{ background: t.accent }} />
          <h2 className="font-semibold text-2xl tracking-tight" style={{ fontFamily: t.head }}>{edition.masthead}</h2>
        </div>
        <div className="text-2xs uppercase tracking-label text-right" style={{ color: t.muted, fontFamily: t.label }}>
          <div className="font-semibold" style={{ color: t.ink }}>{edition.date}</div>
          <div className="hidden sm:block">{t.tagline}</div>
        </div>
      </header>
    );
  }
  if (t.masthead === 'band') {
    return (
      <header className="-mx-4 sm:-mx-8 -mt-5 sm:-mt-6 mb-1">
        <div className="px-4 sm:px-8 py-3 pr-12" style={{ background: t.accent, color: '#fff' }}>
          <h2 className="font-semibold leading-none text-3xl sm:text-4xl" style={{ fontFamily: t.head }}>{edition.masthead}</h2>
          <div className="text-2xs uppercase tracking-label mt-1 opacity-85" style={{ fontFamily: t.label }}>{t.tagline}</div>
        </div>
        <div className="px-4 sm:px-8 py-1 flex justify-between text-2xs uppercase tracking-label" style={{ borderBottom: `1px solid ${t.rule}`, fontFamily: t.label }}>
          <span>{edition.issue}</span>
          <span className="font-semibold">{edition.date}</span>
          <span>{edition.price}</span>
        </div>
      </header>
    );
  }
  return (
    <header className="text-center">
      <div className="flex items-end justify-between gap-2 text-2xs uppercase tracking-label pb-1 pr-8" style={{ borderBottom: `1px solid ${t.rule}`, fontFamily: t.label }}>
        <span>{edition.issue}</span>
        <span className="hidden sm:inline">Est. 1960</span>
        <span>{edition.price}</span>
      </div>
      <h2
        className={`font-semibold leading-none py-2 text-4xl sm:text-5xl ${t.shout ? 'uppercase tracking-tight' : ''}`}
        style={{ fontFamily: t.shout ? t.head : SERIF, color: t.shout ? t.accent : t.ink }}
      >
        {edition.masthead}
      </h2>
      <div className="flex items-center justify-between gap-2 text-2xs uppercase tracking-label py-1" style={{ borderTop: `3px double ${t.rule}`, borderBottom: `1px solid ${t.rule}`, fontFamily: t.label }}>
        <span>Monthly edition</span>
        <span className="font-semibold">{edition.date}</span>
        <span className="hidden sm:inline">{t.tagline}</span>
      </div>
    </header>
  );
}

function Column({ title, t, extra, children }: { title: string; t: Theme; extra?: ReactNode; children: ReactNode }) {
  return (
    <section className="text-xs leading-snug">
      <h4
        className="flex items-center gap-2 font-semibold uppercase tracking-label text-xs pb-1 mb-1.5"
        style={{ borderBottom: `${t.masthead === 'app' ? 2 : 1}px solid ${t.masthead === 'app' ? t.accent : t.rule}`, fontFamily: t.label }}
      >
        <span>{title}</span>
        {extra && <span className="text-2xs font-normal normal-case">{extra}</span>}
      </h4>
      <p className="text-justify hyphens-auto" style={{ fontFamily: t.body }}>{children}</p>
    </section>
  );
}

function Extras({ edition, t, box }: { edition: Edition; t: Theme; box: (extra?: CSSProperties) => CSSProperties }) {
  const n = edition.numbers;
  const hasNumbers = !!n && (n.ranking.length > 0 || !!n.best);
  const parts: ReactNode[] = [];
  const heading = (text: string) => (
    <h4 className="font-semibold uppercase tracking-label text-xs pb-1 mb-2" style={{ borderBottom: `1px solid ${t.rule}`, fontFamily: t.label, color: t.accent }}>{text}</h4>
  );

  if ((edition.letters && edition.letters.length > 0) || edition.quote) {
    parts.push(
      <section key="letters" style={box({ padding: 12 })} className="text-xs leading-snug">
        {heading('Letters & voices')}
        {edition.letters?.map((l, i) => (
          <p key={i} className="mb-2" style={{ fontFamily: t.body }}>
            “{l.text}” <span className="italic" style={{ color: t.muted }}>— {l.from}</span>
          </p>
        ))}
        {edition.quote && (
          <blockquote className="mt-2 pl-2 italic" style={{ borderLeft: `3px solid ${t.accent}`, fontFamily: t.body }}>
            “{edition.quote.text}”
            <div className="not-italic text-2xs mt-0.5" style={{ color: t.muted }}>{edition.quote.who}</div>
          </blockquote>
        )}
      </section>
    );
  }
  if (hasNumbers) {
    parts.push(
      <section key="numbers" style={box({ padding: 12 })} className="text-xs">
        {heading('By the numbers')}
        {n!.ranking.length > 0 && (
          <ol className="mb-2 flex flex-col gap-0.5" style={{ fontFamily: t.label }}>
            {n!.ranking.map((r, i) => (
              <li key={r.name} className="flex items-baseline gap-2 min-w-0" style={r.you ? { color: t.accent, fontWeight: 600 } : undefined}>
                <span className="tabular-nums shrink-0">{i + 1}.</span>
                <span className="truncate min-w-0 flex-1" title={r.name}>{r.name}</span>
                <span className="tabular-nums shrink-0">{r.value}</span>
              </li>
            ))}
          </ol>
        )}
        {n!.best && <div className="flex justify-between gap-2"><span style={{ color: t.muted }}>Best route</span><span className="font-semibold">{n!.best.name} · {n!.best.value}</span></div>}
        {n!.worst && <div className="flex justify-between gap-2"><span style={{ color: t.muted }}>Weakest route</span><span className="font-semibold">{n!.worst.name} · {n!.worst.value}</span></div>}
        {n!.loadFactor && <div className="flex justify-between gap-2"><span style={{ color: t.muted }}>Seats filled</span><span className="font-semibold">{n!.loadFactor}</span></div>}
      </section>
    );
  }
  if (edition.weather && edition.weather.length > 0) {
    parts.push(
      <section key="weather" style={box({ padding: 12 })} className="text-xs leading-snug">
        {heading('Travel weather')}
        {edition.weather.map(w => (
          <p key={w.region} className="mb-1.5" style={{ fontFamily: t.body }}>
            <span className="font-semibold" style={{ fontFamily: t.label }}>{w.region}:</span> {w.text}
          </p>
        ))}
      </section>
    );
  }
  if (edition.ads && edition.ads.length > 0) {
    parts.push(
      <section key="ads" className="text-xs leading-snug flex flex-col gap-2">
        {edition.ads.map(a => (
          <div
            key={a.title}
            className="p-3 text-center"
            style={{ ...box(), border: `${t.masthead === 'app' ? 1 : 2}px ${t.masthead === 'app' ? 'solid' : 'dashed'} ${t.rule}` }}
          >
            <div className="text-2xs uppercase tracking-label mb-1" style={{ color: t.muted, fontFamily: t.label }}>Advertisement</div>
            <div className="font-semibold text-sm" style={{ fontFamily: t.head }}>{a.title}</div>
            <div style={{ fontFamily: t.body }}>{a.text}</div>
          </div>
        ))}
      </section>
    );
  }
  if (parts.length === 0) return null;
  return <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-5">{parts}</div>;
}
