# Paket Z9: Kuwait-Koordinaten (O111 = A, E134, Fund 99)

## Was war falsch?

Kuwait (KWI) lag bei 25,2399 / 55,4, also 3,75 km neben Dubai (DXB). Die Entfernungen von und nach Kuwait waren
dadurch falsch (Frankfurt–Kuwait etwa 4 850 statt 4 020 km).

## Was wurde geändert?

- `src/data/airportsRows.ts:125`: KWI jetzt **29,2266 / 47,9689** (Kuwait International Airport).
- `scripts/airport-traffic/build.ts:55`: Die Prüfung „zwei Flughäfen an derselben Stelle“ greift jetzt bei unter
  **5 km** (vorher 1 km). Sonst wäre der Fehler nicht aufgefallen. Der Lauf von `build.ts` meldet mit der neuen Grenze
  keinen weiteren Fall; die Datei bleibt gleich (nur die KWI-Zeile hat sich geändert).

## Wirkung (Großkreis, Kugel)

| Strecke | vorher | nachher |
|---|---|---|
| Frankfurt–Kuwait | 4 847 km | 4 021 km |
| Kuwait–Dubai | 4 km | 854 km |

Nur Entfernungen nach und von KWI ändern sich. Verkehrswerte von KWI unverändert. Rechnung des Spiels nicht angefasst.
Alte Spielstände mit Strecken nach KWI rechnen ab dem nächsten Monat mit der neuen Entfernung.

## Prüfung

Tests: 1 352 grün, Lint ohne Fehler. Im Browser nicht geprüft. Balance-Langlauf nicht neu gemessen (ein Flughafen,
Auswirkung klein).
