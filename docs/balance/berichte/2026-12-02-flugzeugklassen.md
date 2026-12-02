# Flugzeugklassen: Regional von Anfang an, Narrowbody geteilt (E146)

Datum: 02.12.2026 · Art: Regeländerung, **keine Messung**.

## Was geändert wurde

| Klasse | Vorher | Jetzt |
|---|---|---|
| Commuter (Regional bis 60 Sitze) | offen | offen |
| Regional (Regional über 60 Sitze) | Projekt ab Rang 1 | **offen von Anfang an** |
| Small narrowbody (Narrowbody bis 180 Sitze) | zählte zu „Regional“ | **eigene Klasse, Projekt ab Rang 1 (Local Airline)** |
| Narrowbody (über 180 Sitze) | Projekt ab Rang 2, brauchte Regional | Projekt ab Rang 2, braucht Small narrowbody |

Kette: Small narrowbody → Narrowbody → Widebody → Jumbo / Supersonic. Preis und Dauer von Small narrowbody
sind die alten von `class-regional` (6 Monate, 2,1 Mio. $ von 1960).

## Dateien

- `src/model/constants.ts`: `SizeClass`, `SIZE_CLASSES`, `FREE_SIZE_CLASSES`, `CLASS_RESEARCH`
- `src/model/progress.ts`: `sizeClassOf`, `classResearchOf`, `CLASS_TEXT`
- `src/lib/research.ts` (`projectsForClasses`), `src/lib/aircraftClasses.ts` (Titel, Texte)
- `src/model/rivals.ts`: Small narrowbody bleibt „nur Economy“ wie bisher (`rivalCabin`)
- `src/balance/playtest.ts`: Forschungsliste der Test-Spieler
- Tests angepasst: `progress`, `progressB`, `research`, `researchTree`, `aircraftClasses`, `balance`

## Folgen

- Alte Spielstände: `class-regional` in `research.done` wird beim Laden verworfen; Flugzeuge in der Flotte halten
  ihre Klasse offen. Eine laufende Entwicklung `class-regional` geht verloren.
- Spieler und KI können Regional-Flugzeuge (z. B. ATR, Dash 8, CRJ-Turboprops über 60 Sitze) ohne Forschung kaufen.
  Wirkung auf Anfangs-Balance (Easy/Hard-Verhältnis, KI-Stärke) **nicht gemessen**.

## Prüfung

`npm test`: 1359 ok, 0 Fehler. `npm run lint`: ohne Fehler.

## Nachtrag E147
Grenze Small narrowbody / Narrowbody auf 180 Sitze angehoben (Konstante `SMALL_NARROWBODY_MAX_SEATS`). Ungemessen.
