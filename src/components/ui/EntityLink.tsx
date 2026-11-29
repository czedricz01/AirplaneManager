/**
 * Clickable codes: an airport code opens the airport, a flight number its
 * route, a registration its aircraft, a rival's name, aircraft or hub its page
 * in the rivals view.
 *
 * App provides what each click does (EntityLinkProvider); a screen only wraps
 * the code in the matching link. Without a provider, or for a code nothing
 * can open, the text is shown as plain text, so a link never leads nowhere.
 *
 * The link is a span with the link role, not a button: many codes sit inside
 * rows that are buttons themselves, and a button may not contain another. A
 * click on the code does not reach the row underneath.
 */
import React, { createContext, useContext, type ReactNode } from 'react';

export interface EntityLinkHandlers {
  /** Opens the airport page; false when the code is unknown. */
  openAirport?: (id: string) => void;
  /** Opens the player's route by its id. */
  openRoute?: (routeId: string) => void;
  /** Opens the player's aircraft by its registration. */
  openAircraft?: (registration: string) => void;
  /** Opens a rival airline in the rivals view. */
  openRival?: (airlineId: string) => void;
  /**
   * Opens "Change aircraft" for an aircraft of the player's; `routeIds` are ticked at first (all its routes when
   * left out). Not a code link, but the same kind of jump: one dialog for the whole game.
   */
  openChangeAircraft?: (registration: string, routeIds?: string[]) => void;
  /** Whether the registration belongs to the player's fleet. */
  ownsAircraft?: (registration: string) => boolean;
}

const EntityLinkContext = createContext<EntityLinkHandlers>({});

export const EntityLinkProvider = EntityLinkContext.Provider;

export function useEntityLinks(): EntityLinkHandlers {
  return useContext(EntityLinkContext);
}

const LINK_CLASS =
  'cursor-pointer underline decoration-dotted decoration-1 underline-offset-[3px] hover:text-accent hover:decoration-solid ' +
  'focus-visible:outline focus-visible:outline-1 focus-visible:outline-accent rounded-[1px]';

function Link({ onOpen, title, className = '', children }: { onOpen: () => void; title: string; className?: string; children: ReactNode }) {
  const open = (e: React.SyntheticEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onOpen();
  };
  return (
    <span
      role="link"
      tabIndex={0}
      title={title}
      className={`${LINK_CLASS} ${className}`}
      onClick={open}
      // The row underneath may react to the press itself (drag, select).
      onMouseDown={e => e.stopPropagation()}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') open(e);
      }}
    >
      {children}
    </span>
  );
}

/** An airport code; a click opens the airport. */
export function AirportLink({ id, className, children }: { id: string | null | undefined; className?: string; children?: ReactNode }) {
  const { openAirport } = useEntityLinks();
  if (!id) return <>{children ?? ''}</>;
  if (!openAirport) return <span className={className}>{children ?? id}</span>;
  return <Link onOpen={() => openAirport(id)} title={`Open airport ${id}`} className={className}>{children ?? id}</Link>;
}

/** "FRA–LHR" with both codes clickable. */
export function RoutePair({ origin, destination, separator = '–', className }: { origin: string; destination: string; separator?: ReactNode; className?: string }) {
  return (
    <span className={className}>
      <AirportLink id={origin} />{separator}<AirportLink id={destination} />
    </span>
  );
}

/** A flight number (or any label of one of the player's routes); a click opens the route. */
export function RouteLink({ routeId, className, children }: { routeId: string | null | undefined; className?: string; children: ReactNode }) {
  const { openRoute } = useEntityLinks();
  if (!routeId || !openRoute) return <span className={className}>{children}</span>;
  return <Link onOpen={() => openRoute(routeId)} title="Open route" className={className}>{children}</Link>;
}

/** A registration of the player's aircraft; a click opens the aircraft. Foreign registrations stay plain. */
export function AircraftLink({ registration, className, children }: { registration: string | null | undefined; className?: string; children?: ReactNode }) {
  const { openAircraft, ownsAircraft } = useEntityLinks();
  if (!registration) return <>{children ?? ''}</>;
  if (!openAircraft || (ownsAircraft && !ownsAircraft(registration))) return <span className={className}>{children ?? registration}</span>;
  return <Link onOpen={() => openAircraft(registration)} title={`Open aircraft ${registration}`} className={className}>{children ?? registration}</Link>;
}

/** A rival's name, registration or flight; a click opens the airline in the rivals view. */
export function RivalLink({ airlineId, className, children }: { airlineId: string | null | undefined; className?: string; children: ReactNode }) {
  const { openRival } = useEntityLinks();
  if (!airlineId || !openRival) return <span className={className}>{children}</span>;
  return <Link onOpen={() => openRival(airlineId)} title="Open this airline in Rivals" className={className}>{children}</Link>;
}
