# Zusatzpaket Z5: Doppelte Flughäfen streichen

Stand: 30.11.2026. Auftrag: Fund 80 aus `D1-stadtwerte.md`. Basel-Mulhouse stand dreimal im Spiel (EAP, BSL, MLH),
Verona zweimal (VRN, VVR). Je Anlage soll ein Eintrag bleiben, mit dem ganzen Verkehr der Stadt; alte Spielstände
sollen weiter laden.

## Kurz

- **Basel:** bleibt als **BSL**, EAP und MLH sind gestrichen. **Verona:** bleibt als **VRN**, VVR ist gestrichen.
- **Gleich viel Verkehr:** Der verbleibende Eintrag hat die Summe der früheren Einträge (Basel 9,1 / 8,9 Mio.
  Fluggäste 2019 / 2024, Verona 4,0 / 4,0). Tourismus und Geschäft je Jahr sind bis auf Rundung gleich wie vorher.
- **Alte Spielstände:** Beim Laden werden EAP und MLH zu BSL, VVR zu VRN (Strecken, Drehkreuze, Start-Flughafen,
  Flughafen-Bestände, KI). Die Spielstand-Version bleibt 9, kein Spielstand wird gelöscht.
- **Kommt nicht zurück:** Das Erzeuger-Skript bricht ab, wenn ein gestrichener Code oder zwei Einträge an derselben
  Stelle in den Daten stehen; ein Test prüft dasselbe.
- **Tests:** `npm test` 1 317 von 1 317 grün (davon 8 neu), `npm run lint` grün.

## 1. Warum BSL für Basel

Der EuroAirport hat drei IATA-Codes: **BSL** (Schweizer Seite), **MLH** (französische Seite) und **EAP** (Sammelcode
für die ganze Anlage). Gewählt ist **BSL**:

- BSL ist der Code, unter dem Fluggesellschaften und Buchungsseiten den Flughafen fast immer führen („Basel BSL“).
  EAP kennt kaum ein Spieler.
- Das Spiel nennt die Stadt „Basel“; BSL passt dazu. MLH hieß im Spiel „Mulhouse“ und war die kleinste der drei.
- Die Kennzeichen-Tabelle kennt BSL schon (`src/utils/registration.ts:28`, Schweiz „HB“).

Damit Basel wie vorher in der Hauptliste steht (nur sie zählt zur Weltsumme `worldScale`, `src/model/demand.ts:155`),
steht BSL jetzt an der früheren Stelle von EAP in `src/data/airportsRows.ts:363` (Stufe 3, ICAO-Klasse E wie vorher
EAP und BSL). Die Lage ist die frühere BSL-Lage (47,59 / 7,5299).

Verona: **VRN** ist der echte Code (Verona Villafranca); VVR gibt es nicht.

## 2. Was geändert wurde

**Quelldaten** – `scripts/airport-traffic/data-europe.ts`:

- `:57` BSL = ganze Anlage: 9,1 Mio. (2019) und 8,9 Mio. (2024), Profil WE, Umsteiger 1 % wie vorher. Geschäftsanteil
  **0,267** = gewichtetes Mittel der früheren Einträge (EAP 50 % × 0,24, BSL 30 % × 0,33, MLH 20 % × 0,24). So bleibt
  auch die Aufteilung Tourismus/Geschäft der Stadt gleich. EAP und MLH sind gelöscht.
- `:159` VRN = 4,0 / 4,0 Mio. (früher 3,6 + VVR 0,4). VVR ist gelöscht.

Weil alle Teil-Einträge dasselbe Profil und dasselbe Verhältnis 2024/2019 hatten, ist die Summe der Jahreswerte genau
die Jahreswerte der Summe. Nachgerechnet (tausend Fluggäste, Tourismus / Geschäft):

| Jahr | Basel vorher (EAP+BSL+MLH) | Basel jetzt (BSL) | Verona vorher (VRN+VVR) | Verona jetzt (VRN) |
|---|---|---|---|---|
| 1960 | 198,4 / 72,2 | 198 / 72,2 | 51,7 / 7,7 | 51,7 / 7,7 |
| 1990 | 2 444 / 890 | 2 443 / 890 | 896 / 133 | 896 / 134 |
| 2019 | 6 603 / 2 405 | 6 604 / 2 405 | 3 446 / 515 | 3 445 / 515 |
| 2025 | 6 652 / 2 423 | 6 652 / 2 423 | 3 583 / 536 | 3 583 / 535 |

**Erzeugte Daten** (neu erzeugt mit `npx tsx scripts/airport-traffic/build.ts`):

- `src/data/airportsRows.ts:363` EAP-Zeile wird BSL-Zeile (481 Hauptflughäfen wie vorher).
- `src/data/airportsRows.ts:368` VRN mit neuen Jahreswerten.
- `src/data/moreAirportsRows.ts` Zeilen BSL, MLH, VVR gelöscht (147 → 144 weitere Flughäfen).

**Erzeuger-Skript** – `scripts/airport-traffic/build.ts:39-59` (`checkNoDoubles`): bricht ab, wenn

- ein gestrichener Code (aus `RETIRED_AIRPORTS`) wieder in den Zeilen steht,
- Quelldaten für einen Code da sind, der kein Flughafen im Spiel ist (alte EAP-Zeile in den Quelldaten),
- zwei Flughäfen weniger als 1 km auseinander liegen (dieselbe Anlage zweimal).

Das Skript liest die Flughafen-Liste aus den erzeugten Dateien selbst; ein gelöschter Eintrag kommt beim nächsten Lauf
also nicht zurück.

**Alte Spielstände** – neu `src/lib/retiredAirports.ts`:

- `:22` `RETIRED_AIRPORTS` = { EAP → BSL, MLH → BSL, VVR → VRN }, `:29` `currentAirportId`.
- `:125` `remapRetiredAirports` geht einmal durch den ganzen Spielstand. So sind alle Stellen erfasst, auch solche,
  die ein späteres Paket neu einführt:
  - Ein Text, der genau ein gestrichener Code ist, wird der neue Code (`origin`, `destination`, `from`, `to`,
    `selectedHub`, Drehkreuz-Listen …).
  - Schlüssel mit Flughafen-Code (`airportManagement`, `company.airports`, `hubNoProfit`) und zusammengesetzte
    Schlüssel `Flughafen|Slot-Art` (`agent.slotFree`), `A|B` und `A>B` (Städtepaare) werden umgeschrieben; ein
    sortiertes Städtepaar bleibt sortiert (`CDG|MLH` → `BSL|CDG`, `:38`).
  - Gab es Bestände an zwei alten Codes (z. B. EAP und BSL), werden sie zusammengelegt (`:56`): Slots, Standplätze
    und Schalter addiert, Stufe und andere Zahlen der größere Wert, Einrichtungen (Lounges) vereinigt.
  - Eine Strecke, die erst durch das Umschreiben zwei gleiche Enden hätte (EAP–MLH, 0 km), fällt weg (`:73`).
  - Eine Drehkreuz-Liste, in der so ein Doppel entsteht (EAP, BSL), behält jeden Code einmal.
  - Fließtext (Nachrichten, Chronik) bleibt unverändert.
- `src/lib/saveLoad.ts:321-325` ruft das beim Laden auf, nach der Versionsprüfung und vor allen anderen Prüfungen;
  eine Warnung im Debug-Protokoll sagt, dass umgeschrieben wurde. Ein Spielstand ohne gestrichene Codes bleibt
  dasselbe Objekt (keine Kosten).

Sonst nennt kein Teil des Spiels (Szenarien, KI-Drehkreuze, echte Gesellschaften, Nachrichten) EAP, MLH oder VVR.

**Tests:**

- `src/lib/retiredAirports.test.ts` (neu, 5 Tests): Ziel-Codes gibt es, gestrichene nicht; Spielstand ohne alte
  Codes unverändert; Codes, Schlüssel, Slot-Schlüssel und Städtepaare; Zusammenlegen der Bestände; Wegfall der
  0-km-Strecke und Doppel in Drehkreuz-Listen.
- `src/lib/saveLoad.test.ts:136` ganzer Ladeweg: Start-Flughafen, Strecken, Bestände (Stufe 3, Slots addiert), KI.
- `src/data/airportRegistry.test.ts:91` keine zwei Flughäfen an derselben Stelle; `:103` Basel und Verona haben den
  ganzen Verkehr, EAP/MLH/VVR gibt es nicht mehr.

## 3. Wirkung auf die Balance

Die Weltsumme ändert sich kaum: Basel steht jetzt mit 9,1 statt 4,55 Mio. in der Hauptliste, der Faktor
`worldScale` 2025 ändert sich dadurch um 0,016 %. Spürbar ist die Änderung nur für Strecken nach Basel und Verona:
Wer früher EAP anflog, hatte die Hälfte des Basler Markts, jetzt den ganzen. Es gibt nicht mehr drei getrennte
Märkte, auf die sich Spieler und KI verteilen.

Stichprobe (Spieltest `scripts/playtest.ts`, Free Mode, Normal, 6 KI, Startwert 1, 1995–1999, alter Stand aus einer
Kopie von HEAD):

| Spiel | vorher: Gewinn 12 Mon. / Strecken / Wert (Mio. $) | jetzt | Strecken nach Basel/Verona |
|---|---|---|---|
| FRA, optimierer | +451 / 79 / 1 242 | +466 / 83 / 1 285 | vorher keine, jetzt FRA–BSL |
| ZRH, standard | +9,6 / 16 / 132 | +9,6 / 16 / 132 (gleich) | keine |
| Drehkreuz Basel, optimierer | +25 / 36 / 141 (BSL = 30 % der Anlage) | **+88 / 47 / 375** | alle ab BSL |

Ab FRA und ZRH ändert sich fast nichts (FRA +3 %: eine Strecke nach Basel lohnt sich jetzt, dazu der übliche
Schmetterlings-Effekt). Wer in Basel startet, hat jetzt den Markt der ganzen Anlage statt eines Drittels und verdient
deutlich mehr (Fund 98). Keine Matrix nötig: Die Änderung wirkt nur auf zwei Städte.

## 4. Funde

- **Fund 98 – Basel als Start-Drehkreuz jetzt deutlich stärker → Info.** Früher war Basel auf drei Einträge
  verteilt; wer in BSL (30 %) oder EAP (50 %) startete, hatte nur einen Teil der Stadt. Jetzt hat BSL den ganzen
  Verkehr (wie z. B. Lyon oder Bologna gleicher Größe): Gewinn im 5. Jahr +88 statt +25 Mio. $ (Stichprobe oben).
  Das ist die gewollte Wirkung, keine neue Schieflage. Ein alter Spielstand mit Drehkreuz EAP, BSL oder MLH bekommt
  beim Laden den ganzen Basler Markt; seine Strecken verdienen ab dem nächsten Abschluss mehr.
- **Fund 99 – Kuwait (KWI) liegt in den Daten bei Dubai → eigene kleine Aufgabe.** Die Prüfung „zwei Flughäfen an
  derselben Stelle“ zeigt KWI 3,75 km neben DXB (`src/data/airportsRows.ts:125`: 25,24 / 55,40; richtig wäre etwa
  29,23 / 47,97, Kuwait International). Kein Doppel, sondern falsche Koordinaten: Strecken nach Kuwait sind im Spiel
  so lang wie nach Dubai (z. B. ab FRA etwa 4 850 statt 4 020 km), Dubai–Kuwait ist eine 4-km-Strecke. In diesem Paket
  nicht geändert (eigene Aufgabe; die Korrektur ändert Entfernungen und damit die Balance von Kuwait-Strecken). Die Grenze im Skript und im Test liegt bei
  1 km, damit DXB/KWI sie nicht auslöst; nach der Korrektur könnte man sie auf etwa 5 km erhöhen.

## 5. Prüfung

- `npm test`: 1 317 Tests, alle grün (8 neu).
- `npm run lint` (`tsc --noEmit`): grün.
- `npx tsx scripts/airport-traffic/build.ts`: „geschrieben: 481 + 144 Flughäfen“; der Test „generated demand tables
  match the source data“ ist grün.
