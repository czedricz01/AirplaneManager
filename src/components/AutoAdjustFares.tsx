import { useEffect, useRef, useState } from 'react';
import { formatMoneyCompact, formatSignedCurrency } from '../lib/format';
import { logWarn } from '../lib/debugLog';
import { networkFareAdjuster, type PlannerModel } from '../lib/modelRoute';
import { Button } from './ui/Button';

/** A route as the button needs it: its id, its two ends and the fares that apply from next month. */
interface FareRoute {
  id: string;
  origin: string;
  destination: string;
  ticketPrices?: Record<string, number>;
}

/** Fares per route id, in $ of the month, that apply from next month. */
export type FaresByRoute = Record<string, Record<string, number>>;

interface Props {
  routes: readonly FareRoute[];
  /** The game as the model sees it; the button is off without one. */
  model: PlannerModel | null;
  /** Stores the new fares of many routes at once (they apply from next month). */
  onApply: (fares: FaresByRoute) => void;
}

type Status =
  | { readonly kind: 'idle' }
  | { readonly kind: 'running'; readonly done: number; readonly total: number }
  | { readonly kind: 'done'; readonly total: number; readonly before: number; readonly after: number; readonly undo: FaresByRoute }
  | { readonly kind: 'failed' };

/** Time slice per frame: the work runs in pieces so the screen keeps drawing and shows the progress. */
const SLICE_MS = 40;
const nextFrame = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

/**
 * "Auto adjust fares" (E118): works out the best fare of every route and cabin for next month, when new fares apply,
 * with the whole network in view (connecting passengers fill the seats a higher fare leaves free, the ramp-up of young
 * routes counts) and stores them. One route after the other, each with the fares already set before it.
 */
export function AutoAdjustFares({ routes, model, onApply }: Props) {
  const [status, setStatus] = useState<Status>({ kind: 'idle' });
  const alive = useRef(true);
  // Set on every mount: StrictMode mounts, unmounts and mounts again.
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; };
  }, []);

  const run = async () => {
    if (!model || status.kind === 'running') return;
    const undo: FaresByRoute = {};
    for (const r of routes) if (r.ticketPrices) undo[r.id] = { ...r.ticketPrices };
    try {
      const adjuster = networkFareAdjuster(model.state, routes);
      const total = adjuster.routeIds.length;
      const fares: FaresByRoute = {};
      let done = 0;
      setStatus({ kind: 'running', done, total });
      await nextFrame();
      for (;;) {
        if (!alive.current) return;
        const start = performance.now();
        let step = adjuster.next();
        while (step) {
          fares[step.routeId] = step.prices;
          done++;
          if (performance.now() - start > SLICE_MS) break;
          step = adjuster.next();
        }
        if (!step) break;
        setStatus({ kind: 'running', done, total });
        await nextFrame();
      }
      onApply(fares);
      setStatus({ kind: 'done', total, before: adjuster.before, after: adjuster.result(), undo });
    } catch (error) {
      logWarn('routes', 'The model could not adjust the fares', error);
      setStatus({ kind: 'failed' });
    }
  };

  const running = status.kind === 'running';
  return (
    <div className="flex items-center gap-2 flex-wrap min-w-0">
      <Button
        size="md"
        disabled={!model || routes.length === 0 || running}
        onClick={run}
        title="Set the best fare on every route and cabin for next month, when new fares apply: the fare that earns your whole network the most, with connecting passengers and the ramp-up of young routes, rivals as they are now."
      >
        {running ? `Adjusting ${status.done}/${status.total}…` : 'Auto adjust fares'}
      </Button>
      {status.kind === 'done' && (
        <span className="text-2xs text-muted normal-case tracking-normal font-sans flex items-center gap-2 flex-wrap">
          <span title="Expected result of all your routes per week next month, without cancellations, rivals as they are now">
            Fares set on {status.total} {status.total === 1 ? 'route' : 'routes'} from next month: {formatSignedCurrency(status.after - status.before)} per week (all routes {formatMoneyCompact(status.after)} per week)
          </span>
          <button
            type="button"
            className="underline underline-offset-2 hover:text-ink"
            onClick={() => {
              onApply(status.undo);
              setStatus({ kind: 'idle' });
            }}
          >
            Undo
          </button>
        </span>
      )}
      {status.kind === 'failed' && <span className="text-2xs text-bad normal-case tracking-normal font-sans">The fares could not be worked out.</span>}
    </div>
  );
}
