# Zusatzpaket Z7: Spielstand packen (O109 = A, E132)

Stand: 30.11.2026. Auftrag: Fund 100 und 105 (`Z4`, `Z26`): Mit vielen KI wird ein Spielstand so groß (24 Hard-KI: 5,2 Mio.
Zeichen im Juli 1988, 8,8 MB nach 30 Jahren), dass die Kopie im Browser (`localStorage`, etwa 5 MB) nicht mehr passt.
Ab Mitte/Ende 1988 scheiterte jedes Speichern im Browser.

## Kurz

- Die Kopie im Browser wird mit **gzip gepackt** (etwa 5-mal kleiner) und in **IndexedDB** abgelegt, das viel mehr fasst.
- **Alte Spielstände** in `localStorage` werden weiter gelesen. Beim nächsten Speichern wandern sie nach IndexedDB, die
  alte Kopie wird entfernt (nie zwei Kopien, nie eine veraltete).
- **Rückfall:** Gibt es kein IndexedDB oder lehnt es ab, geht die Kopie wie bisher als JSON in `localStorage`. Eine ältere
  IndexedDB-Kopie wird dann entfernt, damit sie die neuere nicht überdeckt.
- Die **Cloud-Kopie** (Supabase) bleibt unverändert; sie war nicht das Problem. Spielstand-Version bleibt 9.
- Der Spielstand selbst ist nicht verändert (O109 Weg B, „KI-Teil schlanker“, wurde nicht gewählt).

## Wo im Code

- Neu: `src/lib/localPayloads.ts` (`storePayload`, `fetchPayload`, `dropPayload`; Speicherort austauschbar für Tests).
- Geändert: `src/lib/cloudSaves.ts` (Lesen, Schreiben, Löschen und Nachsenden der Kopie gehen über die neuen Funktionen;
  `readJson`/`writeJson` bleiben nur für die Liste der Spielstände und alte Spielstände ohne Konto).
- Tests: `src/lib/localPayloads.test.ts` (6 neu): zu großer Spielstand für `localStorage` wird gepackt gespeichert und
  unverändert gelesen; alter Spielstand in `localStorage` wird gelesen und beim Speichern ersetzt; Rückfall; keine
  veraltete Kopie; Löschen; ganzer Weg über `writeSave`/`readSave`.

## Messung

- Test: Ein Spielstand von mehr als 5 Mio. Zeichen passt nicht in die `localStorage`-Attrappe, wird über IndexedDB-Attrappe
  gespeichert und gleich gelesen.
- **Echter Browser** (Chromium, Playwright, Entwicklungs-Server): 13 Mio. Zeichen passen nicht in `localStorage`, werden in
  IndexedDB gespeichert, gleich gelesen und gelöscht (`storePayload` → `fetchPayload` → `dropPayload`).
- Nicht geprüft: ein ganzes Spiel mit 24 Hard-KI über 1988 hinaus im Browser; Verhalten bei vollem Speicher des Geräts.

Tests: 1 339 grün (6 neu), Lint ohne Fehler.
