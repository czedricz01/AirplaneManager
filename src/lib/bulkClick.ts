/**
 * How many units one click on a +/- button moves: 1 plain, 7 with Shift, 14 with Ctrl (Cmd on a Mac),
 * 70 with both. Used for slots, stands and desks.
 */
export const BULK_CLICK_HINT = 'Shift-click: 7 units, Ctrl-click: 14, Ctrl+Shift-click: 70.';

export function bulkClickFactor(e: { shiftKey: boolean; ctrlKey: boolean; metaKey?: boolean }): number {
  const ctrl = e.ctrlKey || !!e.metaKey;
  if (ctrl && e.shiftKey) return 70;
  if (ctrl) return 14;
  if (e.shiftKey) return 7;
  return 1;
}
