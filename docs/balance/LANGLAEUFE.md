# Langläufe und Messungen

Stand: 01.12.2026. Diese Datei sagt, **welches Werkzeug was misst, wie lange es läuft und wo das Ergebnis steht**,
und listet alle bisherigen Messungen. Alle Werkzeuge rechnen mit dem echten Modell (`src/model/`); keines ändert eine
Konstante.

## 1. Übersicht der Werkzeuge

| Nr. | Werkzeug | Misst | Dauer (4 Prozesse) | Ausgabe |
|---|---|---|---|---|
| W1 | Balance-Bericht kurz (`npm run balance`) | Prüfregeln B1–B6, B8: Preise, Kosten, Nachfrage, Ruf, Ereignisse an Beispiel-Strecken | wenige Sekunden | Markdown auf Konsole oder `--out` |
| W2 | Balance-Langlauf (`npm run balance -- --long`) | dazu B7 und B3.13: nur KI, 60 Jahre ab 1960, Erfolg je Persönlichkeit, KI-Stärke, KI-Marge, Rechenzeit | 30–90 min | Markdown; Läufe als JSON in `.balance-runs/` |
| W3 | Spieltest-Matrix (`scripts/playtest-matrix.ts`) | Spieler mit Test-Strategien gegen KI: Ergebnis, Firmenwert, Kasse, Pleite je Schwierigkeit und Zeitalter | alle 177 Spiele 25–35 min (je Spiel 30–45 s); Teilmenge mit `--only` | JSON je Spiel in `.playtest-runs/` |
| W4 | Auswertung und Vergleich (`scripts/playtest-report.ts`, `scripts/playtest-compare.ts`) | Tabellen aus W3; Vergleich zweier W3-Ordner (vorher/nachher) | Sekunden | Markdown auf Konsole |
| W5 | Ein Spieltest (`scripts/playtest.ts`) | ein Spiel mit frei gewählten Einstellungen (z. B. 24 KI, anderes Drehkreuz) | 30 s bis wenige min | JSON |
| W6 | Strecken-Probe (`scripts/playtest-probe.ts`) | Planer-Prognose der 20 beliebtesten Ziele je Typ im Startmonat, ohne zu spielen | Sekunden | Konsole |
| W7 | Rechenzeit der KI (`scripts/bench-rivals.ts`) | Sekunden je Monatsabschluss, KI-Flotte, Fingerabdruck des Spielstands (byte-gleich vorher/nachher) | 24 Hard-KI 1960–1989 etwa 8,5 min | Konsole, `--out` JSON |
| W8 | Spieltest im Browser | Bedienung und Rechenzeit im echten Spiel (Playwright oder Mensch) | 1960–1989 mit 24 Hard-KI etwa 10 min Warten | Bericht von Hand (Vorbild `Z26-browser-test.md`) |

Dauern: gemessen in den Cloud-Sitzungen (siehe Abschnitt 3); auf anderen Rechnern anders. Seit Z12 (KI-Zweitstrecken)
rechnet die KI 13–30 % länger; W2 ist seitdem nicht neu gemessen.

## 2. Werkzeuge im Einzelnen

### W1 und W2: Balance-Bericht

```bash
npm run balance -- --out docs/balance/berichte/B1-bericht.md
```

```bash
npm run balance -- --long --jobs 4 --out docs/balance/berichte/B1-bericht.md
```

- **Was:** W1 rechnet Beispiel-Strecken (Mai, neue Flugzeuge, Ruf 50, gewinnbester Preis; „heute“ = 2019). W2 lässt
  zusätzlich nur KI-Gesellschaften 60 Jahre ab 1960 spielen (Standard 10 Läufe je Art, dazu 3 Läufe je Stärke Easy/Hard
  über 40 Jahre).
- **Optionen W2:** `--runs <n>`, `--years <n>`, `--strength-runs <n>`, `--jobs <n>`, `--cache <ordner>`, `--reuse`
  (Beschreibung: `scripts/balance.ts:1`).
- **Urteile:** ok = Regel gilt · Abweichung = Regel gilt nicht, Entscheidung nötig · Info = keine feste Grenze.
- **Wichtigste Regeln für die Balance:** B7.1 (ähnlicher Erfolg: jede Persönlichkeit innerhalb Faktor 2 des Medians),
  B7.8 (KI-Stärke Easy < Normal < Hard), B7.10 (KI-Marge 10–30 %), B7.9 (Rechenzeit), B4.2 (Preis-Duell), B6.7
  (Forschung bezahlbar), B3.13 (Umsteiger).
- **Code:** `src/balance/` (Aufbau: `docs/neubau/BALANCE.md`, Abschnitt „Aufruf und Aufbau“).
- **Vorsicht:** `--reuse` nimmt alte JSON-Läufe aus `.balance-runs/`. Nach jeder Code-Änderung den Ordner löschen,
  sonst mischt der Bericht alte und neue Läufe.

### W3 und W4: Spieltest-Matrix

```bash
npx tsx scripts/playtest-matrix.ts --jobs 4 --cache .playtest-runs
```

```bash
npx tsx scripts/playtest-report.ts --cache .playtest-runs
```

```bash
npx tsx scripts/playtest-compare.ts .playtest-alt .playtest-neu
```

- **Was:** Ein Test-Spieler spielt nach einer festen Strategie (`STRATEGIES` in `scripts/playtest-matrix.ts:27`, Regeln
  in `src/balance/playtest.ts`). Volle Matrix = 177 Spiele:
  - 13 Strategien × Easy/Normal/Hard × 2 Startwerte × 2 Zeitalter (1995 FRA Free Mode, 1970 DUS Normal Mode; je 10
    Jahre, 6 KI auf derselben Stufe wie der Spieler) = 156 Spiele,
  - 12 Strecken-Proben (10 beliebteste Ziele mit festem Typ, 3 Jahre),
  - 9 Spiele ab 2025 (standard, optimierer, luxus; 5 Jahre).
- **Teilmenge:** `--only` nimmt einen regulären Ausdruck auf den Namen, z. B. `--only 'Easy|Hard'` oder
  `--only 'optimierer|luxus|vorsichtig-pack|lcc-best-pack'`. Die Messungen O106 und O114 nutzten 36–40 Spiele.
- **Gute Strategien** (für das Hard-Band): optimierer, vorsichtig-pack, lcc-best-pack, luxus. „schlecht-*“ sollen
  verlieren, „standard“ ist der Spieler, der nur Vorschläge übernimmt.
- **Vergleich vorher/nachher:** zwei Cache-Ordner (`--cache .playtest-alt`, `--cache .playtest-neu`), dann W4.

### W5 und W6: einzelnes Spiel, Strecken-Probe

```bash
npx tsx scripts/playtest.ts '<PlaySettings als JSON>' ergebnis.json
```

```bash
npx tsx scripts/playtest-probe.ts FRA 1995 free Normal 737-300,a320ceo default 1 7
```

- `PlaySettings` (`src/balance/playtest.ts:90`): `label`, `hub`, `startYear`, `years`, `difficulty`, `aiDifficulty`,
  `aiCount`, `budget1960`, `mode`, `seed`, `strategy`. So lassen sich Fälle aus echten Spielständen nachstellen
  (Beispiel Z12: BER 1960, 24 KI, 4 Jahre).
- Wichtig (Fund aus Z12): `difficulty` (Spieler) und `aiDifficulty` (KI) sind getrennt. Immer beide angeben.

### W7: Rechenzeit der KI

```bash
npx tsx scripts/bench-rivals.ts --years 30 --ai 24 --diff Hard --start 1960 --buys 0 --out bench.json
```

- `--buys 0`: Spieler kauft nichts und geht nicht pleite (sonst ist „standard“ ab 1960 etwa 1974 pleite).
- Fingerabdruck je Jahr: Zwei Läufe vor und nach einer reinen Tempo-Änderung müssen gleich sein.
- Ziel aus R1/E126: höchstens etwa 3 s je Monat mit 24 Hard-KI.

### W8: Browser

- Vorgehen und Messpunkte: `docs/neubau/balance/Z26-browser-test.md`. Chromium und Playwright sind in Cloud-Sitzungen
  vorinstalliert. Spielgefühl kann nur ein Mensch beurteilen.

## 3. Verlauf aller Messungen (bis 01.12.2026)

Berichte in `docs/neubau/balance/`. „Regeln“ = Prüfregeln des Balance-Berichts (ok · Abweichung · Info).

### 3.1 Balance-Berichte (W1/W2)

| Datum | Paket | Langlauf | Regeln | Anlass |
|---|---|---|---|---|
| 23.11. | 3.9a | nein | 5 · 2 · 12 | erstes Gerüst |
| 23.11. | O61/O62 | nein | 6 · 0 · 13 | nach E64, E65 |
| 23.11. | 3.9b | ja | 10 · 0 · 20 | erste Langläufe |
| 23.11. | 3.9c | nein | 15 · 0 · 21 | Ruf, Ereignisse |
| 23.11. | 3.9d | ja | 16 · 4 · 28 | E66 (KI-Konkurrenz) |
| 23.11. | 3.9e | ja | 20 · 0 · 28 | E71 (Persönlichkeiten) |
| 24.11. | 5.3a | ja | 18 · 0 · 32 | nach Phase 5, ohne Zuschuss |
| 24.11. | 5.3c | ja | 19 · 1 · 31 | O71–O73, KI-Umläufe |
| 25.11. | 5.3d | ja | 21 · 0 · 31 | KI-Langstrecke, Optimizer |
| 27.11. | 5.3e | nein | 16 · 0 · 25 | Jahresziel, Widebody |
| 27.11. | 5.4e | ja | 18 · 3 · 33 | nach der Schwierigkeit (E87–E97) |
| 27.11. | 5.4g | ja | 21 · 0 · 33 | E101–E104 |
| 27.11. | D1 | nein | 16 · 0 · 25 | reale Stadtwerte |
| 27.11. | D3-f89, D3-d1, D3 | ja | 21 · 0 · 33 / 20 · 1 · 33 / 19 · 2 · 33 | F89, D1, D2 einzeln und zusammen |
| 28.11. | D4 | ja | 21 · 0 · 33 | O102–O104 |
| 30.11. | **O106** | ja | **21 · 0 · 33** | Hard-KI (E120–E123); **letzter Langlauf** |

### 3.2 Spieltests (W3–W5)

| Datum | Paket | Bericht | Umfang | Kernergebnis |
|---|---|---|---|---|
| 27.11. | Spieltest 1–6 | `spieltest-strategien.md` | Strategien × Stufen, erste Matrix | Ziele je Stufe festgelegt (E87–E97) |
| 27.11. | 5.4a–d | `5.4-spieltest.md` | Matrix | Stufen rechnen verschieden, Easy-Ziel erreicht |
| 27.11. | 5.4f | `5.4f-spieltest.md` | LCC-Wende | Engpass ist ein Flugzeug für mehrere Strecken |
| 27.11. | 5.4h | `5.4h-spieltest.md` | Matrix nach E101–E105 | pack-Strategien Hard 31–32 % von Easy |
| 27.11. | D1, D2 | `D1-stadtwerte.md`, `D2-spieltest.md` | Matrix | 1970 schwerer, dann wieder gewinnbar |
| 28.11. | D5 | `D5-spieltest.md` | 1970 Hard | Kosten-Faktor 1,05 vor 1980 |
| 30.11. | E120–E123 | `E120-hard-ki.md` | Einzelspiele | Hard-KI stärker, Angriff realistischer |
| 30.11. | O106 | `O106-bericht.md` (Auswertung oben) | 40 Spiele | Hard ÷ Easy 1995 28–40 %, 1970 38 %, 2025 50–60 % |
| 30.11. | T1 | `T1-typwahl.md` | volle Matrix vorher/nachher | Typwahl `fit`: gute Strategien 1995 +18 bis +110 % |
| 30.11. | Z12, O114 | `Z12-gewinnabgabe-zweitstrecken.md` | 4 Einzelspiele 24 KI + 36 Spiele | Gewinnabgabe; **Hard ÷ Easy im Mittel 29 %**; **letzte Matrix** |

### 3.3 Rechenzeit (W7, W8)

| Datum | Paket | Bericht | Ergebnis |
|---|---|---|---|
| 30.11. | O106 | `O106-bericht.md` | 24 Hard-KI: 1972 16,8 s je Monat (zu langsam) |
| 30.11. | R1 | `R1-rechenzeit.md` | etwa 6-mal schneller, bis 1989 höchstens 2,3 s; Ergebnis byte-gleich |
| 30.11. | Z26 | `Z26-browser-test.md` | Browser 1972 1,6 s, 1990 2,6 s je Monat; 1960–1989 10,3 min Warten |
| 30.11. | Z12 | `Z12-gewinnabgabe-zweitstrecken.md` | KI-Zweitstrecken: +13–30 % Rechenzeit |

## 4. Regeln für neue Messungen

1. **Vorher und nachher mit demselben Werkzeug und denselben Einstellungen.** Sonst ist der Vergleich wertlos.
   Startwerte (`seed`) mindestens 1 und 2.
2. **Cache-Ordner nach Code-Änderung leeren** oder je Stand einen eigenen Ordner nehmen (`.playtest-alt`,
   `.playtest-neu`). `.balance-runs/` und `.playtest-runs/` stehen in `.gitignore`.
3. **Lange Läufe im Hintergrund** starten (Bash mit `run_in_background`) und den Fortschritt auf stderr verfolgen;
   nicht im Vordergrund warten (Zeitlimit 10 min).
4. **Bericht:** `docs/balance/berichte/<Paket>-bericht.md` (W1/W2: Skript-Ausgabe mit `--out`, Auswertung von Hand
   oben ergänzt, wie `O106-bericht.md`) oder `<Paket>-spieltest.md` (W3–W8). Im Kopf: Datum, Commit, Befehl mit
   allen Optionen, Dauer.
5. **Eintragen:** Zeile in Abschnitt 3 dieser Datei; Kennzahlen in `STATUS.md`, Abschnitt 2, nachziehen.
6. **Dollar-Beträge** sind Beträge des jeweiligen Spielmonats (nicht inflationsbereinigt); Vergleiche nur innerhalb
   eines Zeitalters.
