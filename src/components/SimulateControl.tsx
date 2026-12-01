import { useState } from 'react';
import { FastForward } from 'lucide-react';
import { Button } from './ui/Button';
import { MAX_SIMULATE_MONTHS } from '../lib/simulateMonths';

interface SimulateControlProps {
  /** Runs the given number of month closes; resolves when they are done. */
  onSimulate: (months: number) => Promise<void>;
  /** Months closed so far while a simulation runs, else null. */
  progress: { done: number; total: number } | null;
}

const PRESETS = [3, 6, 12, 24];

/**
 * Covers the whole screen while months are simulated, so nothing the player
 * changes in between is overwritten when the result is applied.
 */
export function SimulateOverlay({ progress }: { progress: { done: number; total: number } }) {
  const share = progress.total > 0 ? progress.done / progress.total : 0;
  return (
    <div className="fixed inset-0 z-[1002] bg-ground/70 flex items-center justify-center p-4">
      <div role="status" aria-live="polite" className="bg-raised border border-line p-4 w-72 max-w-full">
        <p className="text-sm text-ink font-label font-semibold mb-2">
          Simulating month {Math.min(progress.done + 1, progress.total)} of {progress.total}…
        </p>
        <div className="h-2 bg-ground border border-line">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${Math.round(share * 100)}%` }} />
        </div>
      </div>
    </div>
  );
}

/** Notice while a single "Next month" is computed. */
export function ClosingMonthOverlay() {
  return (
    <div className="fixed inset-0 z-[1002] bg-ground/70 flex items-center justify-center p-4">
      <div role="status" aria-live="polite" className="bg-raised border border-line p-4 w-72 max-w-full">
        <p className="text-sm text-ink font-label font-semibold">Closing month…</p>
      </div>
    </div>
  );
}

/**
 * "Simulate" above Next month: closes several months in a row without stopping
 * for the monthly report. Questions that come up in between are left
 * unanswered (the default applies); it stops early on bankruptcy, a strike or
 * the end of a scenario.
 */
export function SimulateControl({ onSimulate, progress }: SimulateControlProps) {
  const [open, setOpen] = useState(false);
  const [months, setMonths] = useState(12);
  const running = progress !== null;

  const run = async (n: number) => {
    setOpen(false);
    await onSimulate(n);
  };

  // While it runs, SimulateOverlay covers the screen.
  if (running) return null;

  return (
    <div className="flex flex-col items-end gap-2">
      {open && (
        <div role="dialog" aria-label="Simulate months" className="bg-raised border border-line p-3 w-64 max-w-[calc(100vw-2rem)] shadow-lg">
          <p className="text-xs text-muted mb-2">
            Close several months in a row. Questions in between keep their default answer. Stops early on bankruptcy, a
            strike or the end of a scenario.
          </p>
          <div className="flex gap-1 mb-2">
            {PRESETS.map(p => (
              <Button key={p} size="sm" active={months === p} onClick={() => setMonths(p)}>
                {p}
              </Button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-ink mb-3">
            <span>Months</span>
            <input
              type="number"
              min={1}
              max={MAX_SIMULATE_MONTHS}
              value={months}
              onChange={e => {
                const v = Math.round(Number(e.target.value));
                if (Number.isFinite(v)) setMonths(Math.max(1, Math.min(MAX_SIMULATE_MONTHS, v)));
              }}
              className="w-16 bg-ground border border-line px-2 py-1 text-ink"
            />
          </label>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button size="sm" variant="primary" onClick={() => run(months)}>
              Run {months} {months === 1 ? 'month' : 'months'}
            </Button>
          </div>
        </div>
      )}
      <Button
        variant="secondary"
        size="md"
        className="bg-raised"
        onClick={() => setOpen(o => !o)}
        aria-expanded={open}
        title={`Close up to ${MAX_SIMULATE_MONTHS} months in a row`}
        icon={<FastForward size={14} aria-hidden="true" />}
      >
        Simulate
      </Button>
    </div>
  );
}
