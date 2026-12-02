# Entscheidungen der Balance-Phase

Claude schlägt vor (mit Messung und Empfehlung), der Mensch entscheidet. Die Nummern setzen den Neubau fort
(`docs/neubau/ENTSCHEIDUNGEN.md`: E1–E144, O1–O116).

## Getroffen

| Nr. | Datum | Entscheidung | Begründung |
|---|---|---|---|
| E144 | 01.12.2026 | Neubau beendet, Balance-Phase beginnt; Steuerung in `docs/balance/`. Volltext in `docs/neubau/ENTSCHEIDUNGEN.md`. | Wunsch des Menschen im Chat. |
| E145 | 01.12.2026 | Slot-Ausbau: Hat ein Flughafen nach einem Monatsabschluss weniger als 1 % freie Slots, wird er ausgebaut: Grenze +25 % der Basis (additiv, `300 × Größe × (1 + 0,25 × Stufe)`), Kauf- und Verkaufspreis der Slots dort +25 % der Basis je Stufe (Miete und schon gekaufte Slots unverändert). Höchstens 4 Stufen, eine Stufe je Monat, alle Flughäfen, Spieler und KI. Stufen stehen im Welt-Zustand (`slotExpansions`). Code: `src/model/airportCosts.ts` (`expandAirports`). | Wunsch des Menschen im Chat; Rückfragen: additiv, nur Kaufpreis, monatlich sofort, alle Flughäfen. Noch nicht gemessen (Balance-Wirkung offen). |
| E146 | 02.12.2026 | Flugzeugklassen neu geschnitten: **Regional** (Bauart Regional, über 60 Sitze) ist wie Commuter von Anfang an offen, ohne Projekt. Die Narrowbodies sind nach Sitzen geteilt: **Small narrowbody** (bis 130 Sitze) hat ein eigenes Projekt `class-small-narrowbody` ab Rang 1 (Local Airline, 6 Monate, 2,1 Mio. $ von 1960, vorher Preis/Dauer von `class-regional`); **Narrowbody** (über 130 Sitze) braucht danach Small narrowbody (Rang 2, unverändert). Widebody braucht weiter Narrowbody. Das Projekt `class-regional` entfällt; alte Spielstände verlieren es still (`KNOWN`-Filter), ihre Flotte hält die Klassen offen. Code: `src/model/constants.ts` (`SizeClass`, `FREE_SIZE_CLASSES`, `CLASS_RESEARCH`), `src/model/progress.ts` (`sizeClassOf`, `classResearchOf`). | Wunsch des Menschen im Chat. Noch nicht gemessen (Balance-Wirkung offen: Spieler und KI fliegen früher größere Regional-Flugzeuge). |
| E147 | 02.12.2026 | Grenze Small narrowbody / Narrowbody von 130 auf **180 Sitze** (`SMALL_NARROWBODY_MAX_SEATS`, vorher `REGIONAL_JET_MAX_SEATS`). Damit gehören z. B. A320-Familie-Kleinmodelle bis 180 Sitze schon zur Klasse ab Local Airline. Ändert E146 (dort 130). | Wunsch des Menschen im Chat. Noch nicht gemessen. |

## Offen

| Nr. | Frage | Optionen | Antwort |
|---|---|---|---|
| – | (noch keine) | | |
