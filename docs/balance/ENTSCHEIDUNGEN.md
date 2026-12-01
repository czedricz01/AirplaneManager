# Entscheidungen der Balance-Phase

Claude schlägt vor (mit Messung und Empfehlung), der Mensch entscheidet. Die Nummern setzen den Neubau fort
(`docs/neubau/ENTSCHEIDUNGEN.md`: E1–E144, O1–O116).

## Getroffen

| Nr. | Datum | Entscheidung | Begründung |
|---|---|---|---|
| E144 | 01.12.2026 | Neubau beendet, Balance-Phase beginnt; Steuerung in `docs/balance/`. Volltext in `docs/neubau/ENTSCHEIDUNGEN.md`. | Wunsch des Menschen im Chat. |
| E145 | 01.12.2026 | Slot-Ausbau: Hat ein Flughafen nach einem Monatsabschluss weniger als 1 % freie Slots, wird er ausgebaut: Grenze +25 % der Basis (additiv, `300 × Größe × (1 + 0,25 × Stufe)`), Kauf- und Verkaufspreis der Slots dort +25 % der Basis je Stufe (Miete und schon gekaufte Slots unverändert). Höchstens 4 Stufen, eine Stufe je Monat, alle Flughäfen, Spieler und KI. Stufen stehen im Welt-Zustand (`slotExpansions`). Code: `src/model/airportCosts.ts` (`expandAirports`). | Wunsch des Menschen im Chat; Rückfragen: additiv, nur Kaufpreis, monatlich sofort, alle Flughäfen. Noch nicht gemessen (Balance-Wirkung offen). |

## Offen

| Nr. | Frage | Optionen | Antwort |
|---|---|---|---|
| – | (noch keine) | | |
