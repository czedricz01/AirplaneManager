# Paket R1: Rechenzeit der KI-Planung (O108 = A, E126)

Stand: 30.11.2026. Auftrag aus O108 = A: gleiche Ergebnisse schneller, Ziel etwa 3 s je Monat mit 24 Hard-KI bis 1990
im Skript; Balance byte-gleich.

## Kurz

- **Gleiche Ergebnisse:** Jeder Spielstand ist auf das Byte gleich wie vorher (Fingerabdruck des ganzen Spielstands
  je Spieljahr, siehe Abschnitt 2). Kein Wert, keine Regel und keine Konstante geändert.
- **Schneller:** 24 Hard-KI ab 1960 im Skript 1972 **1,7–1,9 s** je Monat statt 10,9–12,0 s (6-mal). **Ziel
  erreicht:** bis 1989 höchstens **2,3 s** je Monat (1 741 KI-Flugzeuge); ganzes Spiel 1960–1989 in 8,4 min.
- **Wie:** Zwischenspeicher für Werte, die sich innerhalb eines Monats nicht ändern, und weniger doppelte Arbeit in der
  Suche nach dem besten Preis (Abschnitt 4).

## 1. Messung

Skript `scripts/bench-rivals.ts` (neu): ein Spiel mit dem Spieltest-Spieler „standard“ (`src/balance/playtest.ts`),
FRA, Free Mode, 24 Hard-KI, Startwert 1. Je Spieljahr: Sekunden je Monat, KI-Flugzeuge am Jahresende und ein
SHA-256-Fingerabdruck von `JSON.stringify` des ganzen Spielstands. Gebündelt mit esbuild und mit `node` gestartet (ohne
die Getter, die `tsx` für importierte Konstanten erzeugt; näher am Browser). Der alte Stand lief aus einem eigenen
Arbeitsverzeichnis mit Commit `0eda70d` (vor dem Paket).

```
tsx scripts/bench-rivals.ts --years 13 --out ergebnis.json
tsx scripts/bench-rivals.ts --years 30 --buys 0 --budget 200000000 --out ergebnis.json   # bis 1990, Spieler kauft nichts
tsx scripts/bench-rivals.ts --years 13 --prof-from 1970 --prof-out spaet.cpuprofile      # CPU-Profil der späten Jahre
```

Der Spieler „standard“ ist mit diesem Startwert 1974 pleite; für den Lauf bis 1990 kauft er nichts (`--buys 0`,
Startkapital 200 Mio. $ von 1960). Die KI rechnet in beiden Fällen dasselbe.

## 2. Vorher und nachher, 1960–1972 (Spieler „standard“)

Sekunden je Monat im jeweiligen Jahr. Alle Fingerabdrücke und das Protokoll des Spiels gleich. „Vorher“ hier mit `tsx`
gemessen (etwa 15–20 % langsamer als gebündelt); den fairen Vergleich (beide gebündelt) zeigt Abschnitt 3.

| Jahr | KI-Flugzeuge | vorher | nachher | Faktor | Spielstand |
|---|---|---|---|---|---|
| 1960 | 208 | 0,96 | 0,47 | 2,0 | gleich |
| 1963 | 497 | 2,11 | 0,46 | 4,5 | gleich |
| 1966 | 742 | 3,83 | 0,84 | 4,6 | gleich |
| 1969 | 1 050 | 7,23 | 1,20 | 6,0 | gleich |
| 1970 | 1 159 | 10,56 | 1,69 | 6,2 | gleich |
| 1971 | 1 233 | 10,92 | 1,76 | 6,2 | gleich |
| 1972 | 1 245 | 11,97 | 1,86 | 6,4 | gleich |
| ganzes Spiel | | 13,3 min | 2,5 min | 5,3 | Protokoll gleich |

Beide Läufe neben anderen Rechnungen auf 4 Kernen; Schwankung etwa ± 10 %. Die Messung zu O106 (16,8 s für 1972) lief
mit `tsx` unter voller Last.

## 3. Bis 1990 (Spieler kauft nichts)

Beide Stände gebündelt, gleichzeitig auf demselben Rechner. Der alte Stand braucht für 30 Jahre mehrere Stunden; er
lief bis 1973 (darüber hinaus nur der neue Stand). Bis dahin alle Fingerabdrücke gleich.

| Jahr | KI-Flugzeuge | vorher | nachher | Faktor | Spielstand |
|---|---|---|---|---|---|
| 1960 | 207 | 0,78 | 0,37 | 2,1 | gleich |
| 1963 | 498 | 2,17 | 0,54 | 4,0 | gleich |
| 1966 | 734 | 3,53 | 0,84 | 4,2 | gleich |
| 1969 | 1 024 | 6,57 | 1,16 | 5,6 | gleich |
| 1970 | 1 142 | 9,47 | 1,59 | 6,0 | gleich |
| 1972 | 1 227 | 10,85 | 1,73 | 6,3 | gleich |
| 1973 | 1 184 | 10,75 | 1,78 | 6,0 | gleich |
| 1974 | 761 | – | 1,71 | | |
| 1976 | 590 | – | 1,29 | | |
| 1980 | 582 | – | 1,27 | | |
| 1983 | 957 | – | 1,74 | | |
| 1985 | 1 211 | – | 2,11 | | |
| 1987 | 1 472 | – | 2,13 | | |
| 1988 | 1 613 | – | 2,31 | | |
| 1989 | 1 741 | – | 2,29 | | |

- Die Ölkrise 1974 halbiert die KI-Flotten (Notverkäufe, Krisen-Fahrplan); erst 1985 sind sie wieder so groß wie 1972.
- Die Zeit wächst jetzt etwa linear mit der Flotte (1,4 ms je KI-Flugzeug und Monat 1972, 1,3 ms 1989), vorher
  stärker als linear (3,8 ms je KI-Flugzeug 1960, 8,8 ms 1972).
- Wo die Zeit jetzt liegt (CPU-Profil 1970–1972): bester Preis der KI 24 %, Zielsuche 34 %, eigentlicher Abschluss
  (`monthOperations`) 15 %, Speicherbereinigung 12 %. Weitere große Sprünge gingen nur mit weniger Bewertungen
  (z. B. grobere Preissuche) und änderten damit die Balance.
- **Browser:** nicht gemessen. Nach der Messung zu E120 braucht der Browser etwa 0,6-mal die Skript-Zeit mit `tsx`;
  geschätzt also etwa 1–1,5 s je Monat bis 1990, „Simulate“ über 24 Monate etwa eine halbe Minute.

## 4. Was geändert wurde

Alle Änderungen rechnen dieselben Zahlen in derselben Reihenfolge (Gleitkomma-Summen und -Produkte unverändert); nur
doppelte Arbeit fällt weg. Zwischenspeicher hängen an Objekten des Spielstands (`WeakMap`); der Spielstand wird nie
verändert, nur ersetzt.

**Zielsuche der KI** (`planOpening`, `src/model/rivalMonth.ts`):

- Freie Slots am Monatsanfang und Verwaltungsstufe 3 je Flughafen: einmal je Monat für alle KI (vorher je KI und
  Kandidat über alle Gesellschaften).
- Abflüge anderer Gesellschaften je Paar: eine Tabelle je Monat statt `departuresOnPair` über alle Strecken je
  Kandidat.
- Belegte Slots, `room` und bediente Paare: während einer Planung einmal je Flughafen.
- Ziele je Drehkreuz (alle Flughäfen sortiert, Entfernung, Paar-Schlüssel): einmal je Monat.
- Konkurrenz-Paare (E123): Prüfung endet nach `RIVAL_CONTEST_PAIRS` Treffern.
- Preis-Stufe: Konkurrenten je Paar aus einer Tabelle statt Suche über alle Strecken je eigener Strecke.
- `withRoute`: Flugzeuge nach Id statt `find` je Strecke.

**Planer-Rechnung** (`plannerState`, `marketContext`, `checkState`, `src/model/monthClose.ts`):

- Fremde Gesellschaften im Planer-Spielstand sind je Paar dasselbe Objekt (`plannerOther`); ihre vorbereiteten Strecken
  (Satisfaction, Sitze, Preise) werden einmal je Monat gerechnet (`preparedCache`, nur ohne Störungen).
- Gesellschaften ohne gebrauchte Strecke werden nicht vorbereitet; Boden-Teil (`groundSides`) nur für gefragte
  Flughäfen.
- `checkState`: Ist die Flotten-Liste dieselbe wie beim letzten Prüfen (oder weicht nur eine ab), werden nur die
  Flugzeuge dieser einen geprüft. Gleiche Fehler in gleicher Reihenfolge.
- Faktoren einer Gesellschaft für die Anziehung (Forschung, Werbung, Krisen-Antwort) einmal je Eingaben und Monat;
  Gleichheit der Flotte einmal je Flotte.

**Bester Preis** (`routeClassPassengersCurve`, `bestFareRatio`, etwa 400 Punkte je Strecke und Klasse):

- Angebote der anderen Gesellschaften und der Umsteige-Verbindungen einmal je Kurve.
- Eigenes Angebot: Satisfaction, Werbung, Alter, Abflüge und Flugzeit einmal; je Punkt nur Preis, Preis-Faktor und
  Produkt der Faktoren (`directOfferFare`, `offerAppealFactors`, `offerPriceFactor`, `appealProductOf` in
  `src/model/marketSplit.ts`).
- Aufteilung mit Listen statt Tabellen (`splitPassengers`, Kern von `marketSplit`).
- Dasselbe für „Auto adjust fares“ des Spielers (`networkPricer`).

**Monatsabschluss:**

- `transferConnections`: Teilstrecken, Anschlusszeiten, Sitze und Satisfaction je Ende einmal statt je Paar
  (vorher kubisch in der Zahl der Ziele eines Drehkreuzes).
- `monthOperations` je Spielstand einmal: Abschluss und Oberfläche (`playerTransferHubs`) rechneten denselben Stand
  zweimal.

## 5. Prüfung

- Fingerabdrücke je Spieljahr 1960–1972 gleich (Abschnitt 2), dazu bis 1990 (Abschnitt 3).
- Balance-Bericht ohne Langlauf (`npm run balance`, Abschnitte 1–6 und 8): Datei alt und neu gleich.
- Spieltest `lcc-best-pack`, Hard, FRA 1995, 3 Jahre, 6 KI (bester Preis des Spielers jeden Monat): Ergebnis-JSON
  alt und neu gleich (ohne Rechenzeit).
- Neue Tests (`src/model/plannerScope.test.ts`): Ergebnisse mit warmen Zwischenspeichern = Ergebnisse auf einer
  Kopie ohne gemeinsame Objekte (`monthOperations`, Planer, Preis-Kurven, ganzer Abschluss mit KI); ein doppeltes
  Flugzeug fällt auch auf, wenn nur eine Flotte neu ist.
- `npm test`, `npm run lint`, `npm run build:pages` ohne Fehler.
- Im Browser nicht gemessen.
