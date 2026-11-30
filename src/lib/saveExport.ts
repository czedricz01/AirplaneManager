/**
 * Export of a savegame as a plain JSON file, e.g. to hand it over for analysis.
 *
 * The file holds the savegame exactly as the game stores it, plus a small header
 * (`_export`) that says where it came from. The header is ignored by the game.
 */

export interface SaveExportFile {
  /** File name, e.g. `airplanemanager-my-game-2026-11-30.json`. */
  filename: string;
  /** File content (JSON text). */
  text: string;
}

/** A file-name-safe version of the save's name: lower case, letters and digits, dashes. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return cleaned.slice(0, 40) || 'savegame';
}

/** Builds the file for one savegame. `now` is only a parameter so tests can fix the date. */
export function buildSaveExport(name: string, payload: unknown, now: Date = new Date()): SaveExportFile {
  const day = now.toISOString().slice(0, 10);
  const text = JSON.stringify({ _export: { name, exportedAt: now.toISOString() }, ...(payload as object) });
  return { filename: `airplanemanager-${safeFileName(name)}-${day}.json`, text };
}

/** Hands the file to the browser as a download. */
export function downloadTextFile(file: SaveExportFile): void {
  const url = URL.createObjectURL(new Blob([file.text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file.filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoking at once can cancel the download in some browsers.
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
