# Zusatzpakete (2) und (6): Spieltest und Rechenzeit im Browser (Z26)

Stand 30.11.2026. Auftrag aus E128: (2) Spieltest im Browser, (6) Rechenzeit mit 24 Hard-KI in einem langen Spiel im
Browser messen, beides so weit es automatisch geht. Funde 105–111. Vergleich mit der Skript-Messung aus
`balance/R1-rechenzeit.md` (Fund 94).

## Kurz

- **Rechenzeit:** Im Browser braucht ein Monatsabschluss mit 24 Hard-KI etwa **so lange wie im Skript**, nicht
  0,6-mal so lange wie in R1 geschätzt. 1972: 1,6 s je Monat (Skript 1,7 s), 1985: 2,0 s (Skript 2,1 s), 1989: 2,5 s im
  Mittel, längster Monat 3,5 s. Dazu kommt der Rückweg vom Bericht zur Karte: 0,6 s (1972) bis 1,1 s (1989). Zusammen
  wartet der Spieler in den späten 1980ern **3–3,6 s je Monat**; das Ziel „etwa 3 s“ hält der Abschluss allein, mit
  Rückweg knapp nicht (Fund 110).
- **Speicher:** Nach der Speicherbereinigung 23 MB (1960) bis 91 MB (1990), wächst mit der KI-Flotte und fällt mit ihr
  (Ölkrise 1974). Kein Leck zu sehen.
- **Größter Fund (105):** Der Spielstand wächst mit 24 Hard-KI auf über 5 Mio. Zeichen. **Ab Mitte/Ende 1988 lässt
  er sich im Browser nicht mehr speichern** (Speicher des Browsers voll); jedes Speichern und Autospeichern scheitert
  von da an. 80 % des Spielstands sind die KI-Gesellschaften. Gepackt (gzip) wäre er etwa 5-mal kleiner.
- **Spieltest:** Kein Absturz, keine Fehlermeldung in der Konsole (außer Fund 105). Zahlen zwischen Bericht, Firmen-
  Ansicht, Strecken-Liste und Rivalen-Liste stimmen überein; einige Stellen zeigen ohne Erklärung verschiedene Zahlen
  (Fund 108). Zwei kleine Fehler behoben (Fund 106, 107), ein Text ergänzt (Fund 108 c).

## 1. Aufbau

- **Build:** Produktions-Build (`vite build --sourcemap`, ausgeliefert mit `vite preview`), Chromium ohne Fenster über
  Playwright, 1 400 × 900 Pixel, `deviceScaleFactor` 1. Spielen ohne Konto („Continue locally“). Kartenkacheln aus dem
  Internet sind abgeschaltet (der Rechner hat keinen Zugang; die Karte bleibt ohne Hintergrundbild, Linien und Punkte
  werden gezeichnet). Die Klick-Skripte liegen nicht im Projekt (nur für diese Messung).
- **Rechner:** 4 Kerne, 15 GB. Andere Sitzungen liefen zeitweise auf demselben Rechner (Last 1,3–3,7).
- **Messspiel (6):** Neues Spiel, Free Mode, Drehkreuz FRA (wie R1), Startkapital $200M, Spieler Hard, **24 KI auf
  Hard**, Start 01/1960. Der Spieler kauft nichts (wie R1 Abschnitt 3). Fragen und Angebote werden mit „Decide later“
  geschlossen, die Zeitung mit „Close“. Autospeichern wie voreingestellt (alle 6 Monate, überschreibt).
- **Je Monat gemessen** (im Browser mit `performance.now()`):
  - *Monat:* Klick auf „Next month“ bis der Bericht gezeichnet ist (Knopf „Continue“ da, danach ein Bild).
  - *Rückweg:* Klick auf „Continue“ bis die Karte mit „Next month“ wieder gezeichnet ist.
  - *Speicher:* `performance.memory.usedJSHeapSize` jeden Monat, dazu jeden Dezember nach erzwungener
    Speicherbereinigung (CDP `HeapProfiler.collectGarbage`).
  - *Spielstand:* Länge des gespeicherten Spielstands im Browser-Speicher (`localStorage`), Anzahl KI-Flugzeuge daraus.
  - *CPU-Profil* (CDP) für drei Monate: 12/1972, 06/1985, 09/1990, je Abschluss und Rückweg; mit Sourcemap auf die
    Code-Stellen zurückgeführt.
- **Zwei Läufe**, je 01/1960–12/1990 (372 Monate). Lauf 1 lief neben dem Spieltest (zweiter Browser, gleichzeitig) und
  ist dadurch in mehreren Jahren langsamer; **Lauf 2 lief allein** und ist der Messwert. Der Startwert des Zufalls wird
  im Spiel bei jedem neuen Spiel gewürfelt; die beiden Läufe und R1 sind darum verschiedene Spiele mit verschieden
  großen KI-Flotten. Vergleichbar ist die Zeit **je KI-Flugzeug**.

## 2. Rechenzeit je Jahr

Mittel der 12 Monate in Sekunden. KI-Flugzeuge am Jahresende aus dem gespeicherten Spielstand (ab 07/1988 wurde nicht
mehr gespeichert, Fund 105; spätere Flotten unbekannt). Spielstand in Mio. Zeichen zum letzten Autospeichern.

| Jahr | KI-Flugzeuge | Monat Lauf 1 | **Monat Lauf 2** | längster Monat | Rückweg zur Karte | ms je KI-Flugzeug | Speicher nach Bereinigung (MB) | Spielstand (Mio. Zeichen) |
|---|---|---|---|---|---|---|---|---|
| 1960 | 201 | 0,62 | **0,33** | 0,48 | 0,10 | 2,3 | 23 | 1,00 |
| 1961 | 282 | 0,54 | **0,36** | 0,53 | 0,12 | 1,6 | 26 | 1,27 |
| 1962 | 369 | 0,62 | **0,41** | 0,61 | 0,14 | 1,3 | 28 | 1,54 |
| 1963 | 439 | 0,53 | **0,49** | 0,63 | 0,16 | 1,2 | 30 | 1,75 |
| 1964 | 499 | 0,66 | **0,53** | 0,73 | 0,18 | 1,2 | 32 | 1,98 |
| 1965 | 585 | 0,83 | **0,67** | 1,00 | 0,22 | 1,3 | 36 | 2,28 |
| 1966 | 674 | 0,86 | **0,83** | 1,06 | 0,27 | 1,4 | 40 | 2,60 |
| 1967 | 776 | 0,87 | **0,82** | 1,12 | 0,32 | 1,2 | 45 | 2,96 |
| 1968 | 871 | 1,00 | **1,06** | 1,25 | 0,39 | 1,3 | 48 | 3,29 |
| 1969 | 964 | 1,15 | **1,08** | 1,45 | 0,40 | 1,2 | 52 | 3,61 |
| 1970 | 1 037 | 1,30 | **1,46** | 1,93 | 0,44 | 1,5 | 54 | 3,85 |
| 1971 | 1 119 | 1,32 | **1,37** | 1,76 | 0,57 | 1,3 | 58 | 4,14 |
| 1972 | 1 154 | 1,51 | **1,57** | 2,41 | 0,62 | 1,4 | 59 | 4,25 |
| 1973 | 1 137 | 1,49 | **2,00** | 2,32 | 0,57 | 1,7 | 54 | 3,98 |
| 1974 | 732 | 1,59 | **1,62** | 2,08 | 0,30 | 1,5 | 39 | 2,50 |
| 1975 | 494 | 1,20 | **1,05** | 1,38 | 0,17 | 1,7 | 37 | 2,07 |
| 1976 | 548 | 1,08 | **1,21** | 1,46 | 0,20 | 2,4 | 39 | 2,31 |
| 1977 | 647 | 1,22 | **1,39** | 1,70 | 0,26 | 2,4 | 43 | 2,62 |
| 1978 | 751 | 1,32 | **1,41** | 1,92 | 0,33 | 2,1 | 47 | 2,96 |
| 1979 | 609 | 1,25 | **1,29** | 1,62 | 0,27 | 1,7 | 39 | 2,30 |
| 1980 | 542 | 1,19 | **1,14** | 1,71 | 0,23 | 2,1 | 41 | 2,33 |
| 1981 | 653 | 1,30 | **1,32** | 1,81 | 0,28 | 2,3 | 46 | 2,70 |
| 1982 | 759 | 1,68 | **1,62** | 1,99 | 0,37 | 2,4 | 51 | 3,07 |
| 1983 | 880 | 2,16 | **1,89** | 2,59 | 0,50 | 2,4 | 57 | 3,49 |
| 1984 | 983 | 2,82 | **1,83** | 2,68 | 0,55 | 2,0 | 62 | 3,84 |
| 1985 | 1 101 | 2,71 | **1,96** | 2,52 | 0,60 | 1,9 | 67 | 4,25 |
| 1986 | 1 218 | 2,50 | **1,98** | 2,69 | 0,65 | 1,7 | 73 | 4,65 |
| 1987 | 1 323 | 2,25 | **2,14** | 2,88 | 0,78 | 1,7 | 78 | 5,03 |
| 1988 | (1 373 im Juli) | 2,97 | **2,26** | 2,76 | 0,93 | – | 82 | 5,20 (07/1988, danach nicht mehr) |
| 1989 | ? | 3,13 | **2,47** | 3,50 | 1,07 | – | 87 | – |
| 1990 | ? | 2,84 | **2,61** | 3,74 | 0,97 | – | 91 | – |

- **Ganzes Spiel 1960–1989 (Lauf 2):** 7,9 min für die Abschlüsse, 2,4 min für die Rückwege; zusammen 10,3 min Warten
  für 30 Jahre. Bis 1980: 4,4 min für die Abschlüsse.
- **Über 3 s** dauerte der Abschluss allein in 4 von 372 Monaten (04/1989 3,2 s; 12/1989 3,5 s; 09/1990 3,3 s;
  12/1990 3,7 s). Abschluss und Rückweg zusammen über 3 s: 44 Monate, ab 12/1972.
- **„Simulate“** (mehrere Monate ohne Bericht) mit 24 Hard-KI: 24 Monate 1960–1966 in 9,6–10,3 s.
- **Speicher vor der Bereinigung** schwankt stark (bis 440–470 MB im Lauf); nach der Bereinigung folgt er der Flotte
  (Ölkrise 1974: 59 → 37 MB). Kein stetiges Wachsen, also kein Leck.

## 3. Vergleich mit R1 (Skript)

R1 hat dasselbe mit `scripts/bench-rivals.ts` gemessen (gebündelt, `node`, Spieler kauft nichts, FRA, Startwert 1).

| Jahr | R1 Skript: s je Monat (KI-Flugzeuge) | Browser Lauf 2: s je Monat (KI-Flugzeuge) | ms je KI-Flugzeug R1 | ms je KI-Flugzeug Browser |
|---|---|---|---|---|
| 1960 | 0,37 (207) | 0,33 (201) | 1,8 | 1,6 |
| 1963 | 0,54 (498) | 0,49 (439) | 1,1 | 1,1 |
| 1966 | 0,84 (734) | 0,83 (674) | 1,1 | 1,2 |
| 1969 | 1,16 (1 024) | 1,08 (964) | 1,1 | 1,1 |
| 1970 | 1,59 (1 142) | 1,46 (1 037) | 1,4 | 1,4 |
| 1972 | 1,73 (1 227) | 1,57 (1 154) | 1,4 | 1,4 |
| 1974 | 1,71 (761) | 1,62 (732) | 2,2 | 2,2 |
| 1976 | 1,29 (590) | 1,21 (548) | 2,2 | 2,2 |
| 1980 | 1,27 (582) | 1,14 (542) | 2,2 | 2,1 |
| 1983 | 1,74 (957) | 1,89 (880) | 1,8 | 2,1 |
| 1985 | 2,11 (1 211) | 1,96 (1 101) | 1,7 | 1,8 |
| 1987 | 2,13 (1 472) | 2,14 (1 323) | 1,4 | 1,6 |
| 1989 | 2,29 (1 741) | 2,47 (?) | 1,3 | – |

(„ms je KI-Flugzeug“ hier mit der Flotte am Jahresende; die Spalte in Abschnitt 2 rechnet mit dem Mittel des Jahres.)

- **Browser ≈ Skript.** Je KI-Flugzeug liegen beide bis 1980 innerhalb von ± 10 %, danach ist der Browser 2–18 %
  langsamer. Die Schätzung in R1 („etwa 0,6-mal die Skript-Zeit mit `tsx`, also 1–1,5 s je Monat bis 1990“) war zu
  günstig: Sie verglich mit `tsx`; R1 selbst hat aber schon gebündelt gemessen, und gebündelt ist das Skript so schnell
  wie der Browser.
- **Wo die Zeit liegt** (CPU-Profil 09/1990, 3,6 s mit Profiler): 84 % im Abschluss des Modells (`closeMonth`,
  `src/model/monthClose.ts:2693`); zwei Drittel der ganzen Zeit rechnet die KI (`rivalMonth`,
  `src/model/rivalMonth.ts:1340`). Anteile an der ganzen Zeit (überlappend): bester Preis (`bestFareRatio`, `src/model/fare.ts:282`) 28 %, Strecken-Rechnung des Planers (`plannerRouteFigures`,
  `src/model/monthClose.ts:2224`) 15 %, Betrieb aller Gesellschaften (`operationsCore`, `src/model/monthClose.ts:1542`)
  30 %, Speicherbereinigung 5 %. Das Zeichnen des Berichts ist klein (unter 0,1 s). Das deckt sich mit R1 Abschnitt 3.
- **Rückweg zur Karte** (Profil 09/1990, 1,6 s mit Profiler): 35 % rechnet die Oberfläche den neuen Monat einmal für
  die Prognose der eigenen Strecken (`playerMonth` → `monthOperations` über alle 25 Gesellschaften, `src/App.tsx:1818`,
  `src/lib/modelNetwork.ts:88`, `src/model/monthClose.ts:895`), 36 % Browser-Arbeit ohne JavaScript (Aufbau und
  Zeichnen der Seite, „(program)“), etwa 15 % Leaflet (Linien und Punkte der Karte neu anlegen), 12 %
  Speicherbereinigung. Diese Zeit gab es in R1 nicht (nur Modell).

## 4. Spieltest

**Ablauf** (Normal Mode, Drehkreuz Hamburg, $50M, Spieler und 6 KI auf Normal, ab 01/1960):

1. Neues Spiel: Name und Kürzel leer gelassen (Fund 107), Hamburg auf der Karte gewählt (Fund 109), Tutorial
   übersprungen.
2. **Kauf:** „Buy aircraft“ → „Only purchasable“ (5 Typen, nur Regional, wie der Rang es will) → Fokker F27-200 → 3
   Stück → „Confirm purchase“. Kasse 50 → 31,4 Mio. $ (3 × 6,2 Mio. $) ✓.
3. **Planer**, drei Strecken in 01/1960: HAM–CPH, HAM–DUS, HAM–ARN; je „Unlock T1“ (120 k$) und 14 Regional-Slots an
   beiden Enden (Hamburg hat zu Beginn keine Slots, `START_HUB_SETUP`), Fahrplan täglich, Kabine wie geliefert,
   „Set best fares“, „Finalize Route“. Im Juli 1960 zwei weitere F27 und HAM–OSL, HAM–BER.
4. **Preise:** „Auto adjust fares“ in der Strecken-Liste, einmal „+10 %“ auf HAM–CPH ($91 → $100) ✓.
5. **Spielen:** 01/1960–12/1961 Monat für Monat (je Bericht ausgeklappt und gelesen), dann 1962 mit „Simulate 12“;
   Jahresziel 1962 gewählt („Steady“, verfehlt: Strafe 128 k$ im Dezember-Bericht ✓).
6. **Speichern und Laden:** Autospeichern 12/1962, Seite neu geladen, „Load game“ → Kasse, Flotte, Strecken, Preise,
   Prognosen gleich ✓.
7. **Weitere Ansichten:** My company, Career, Rivals (Pan Am im Detail), My fleet, Airports, Board goals.
8. **Nachprüfung der Änderungen** im neuen Build: neues Spiel mit leerem Namen, Planer-Hinweis, Flugnummer.

**Geprüfte Zahlen (alle gleich):**

| Prüfung | Ergebnis |
|---|---|
| Bericht 01/1960: Erlös 544 466 = Summe der drei Strecken (167 221 + 160 183 + 217 062) | ✓ |
| Flugkosten 310 342 = Treibstoff + Crew + Landung + Abfertigung | ✓ |
| Ergebnis 63 254 = Erlös − Flugkosten − Flughafen − Flugzeuge | ✓ |
| Kassenänderung −20 079 393 = Ergebnis + Abschreibung − Käufe 18,6 Mio. − T1 360 k − Slots 1,75 Mio. (70 × 25 k) + Prämie 500 k | ✓ |
| Kasse oben = My company „Cash“ = Rivals „Neo Airlines“ (29 920 607 bzw. 30 089 804 später) | ✓ |
| Strecken-Liste „Last month“ = Bericht „Per route“ je Strecke (+39 k, +26 k, +43 k) | ✓ |
| Bericht in My company = Monatsbericht; Verlauf 24 Monate | ✓ |
| Rivalen-Liste: Gewinn des Vormonats = letzter Wert im Verlauf der Gesellschaft (Pan Am +5 879 806) | ✓ |
| Spielstand nach Neuladen gleich | ✓ |

**Konsole:** Im ganzen Spieltest und in beiden Messläufen keine Fehlermeldung und keine Warnung, außer den
Speicherfehlern aus Fund 105 (und den abgeschalteten Kartenkacheln). Kein Absturz, kein `ErrorBoundary`.
Mehrfaches Klicken auf „Next month“ während des Abschlusses schließt nur einen Monat ab ✓.

## 5. Funde

### Fund 105: Spielstand mit 24 Hard-KI passt ab 1988 nicht mehr in den Browser → Frage

Der Spielstand wächst mit der KI-Flotte und den Jahren: 1,0 Mio. Zeichen Ende 1960, 4,3 Mio. 1972, 5,2 Mio. im Juli
1988. Der Browser-Speicher (`localStorage`) fasst in Chromium etwa 5,24 Mio. Zeichen **für alle Spielstände
zusammen**. Ab dem nächsten Autospeichern (Lauf 1: 06/1988, Lauf 2: 12/1988) scheitert jedes Speichern:

> Saving failed: the browser storage is full or blocked, and the game could not be stored. Your game is still running;
> try again or free some browser storage.

Der Hinweis erscheint (gut, nicht still), aber der Spieler kann nichts tun: Alte Spielstände löschen hilft nicht, weil
schon der eine zu groß ist. Wer das Fenster schließt, verliert alles seit dem letzten gelungenen Speichern. Mit mehreren
Spielständen (oder Autospeichern ohne Überschreiben, drei Plätze) kommt die Grenze viel früher, z. B. zwei Spielstände
von 1966 (je 2,6 Mio.). Firefox und Safari haben ähnliche Grenzen (etwa 5 MB).

- **Woraus der Spielstand besteht** (12/1987): `rivals` (Modell-Zustand der KI) 4,1 Mio. Zeichen = 80 %,
  `aiAirlines` 0,9 Mio., Rest 0,2 Mio. In einem Spielstand von 1966 ist der größte Einzelteil der letzte Monatsbericht
  jeder KI mit allen Strecken (`reports[].routes`, 0,7 von 2,3 Mio. Zeichen; ältere Berichte ohne Strecken,
  `keptReports`, `src/model/monthClose.ts:2678`).
- **Packen hilft stark:** Derselbe Spielstand (2,34 Mio. Zeichen) mit gzip (`CompressionStream`, im Browser) 0,48 MB in
  78 ms, also etwa 5-mal kleiner.
- Code: `writeJson` (`src/lib/cloudSaves.ts:55`), `writeSave` (`src/lib/cloudSaves.ts:202`), Inhalt `saveObj`
  (`src/App.tsx:1198`, `rivals` in `:1211`).
- Mit Cloud-Speichern (Paket 4) bleibt der Spielstand in der Cloud erhalten, nur die Kopie im Browser fehlt
  (Warnung „local mirror could not be written“). Ohne Konto gibt es keinen Ausweg.
- **Nicht behoben** (größerer Umbau). Siehe Entscheidungs-Vorschlag.

### Fund 106: Planer – „Next Step: Timetable“ grau ohne Grund → behoben

Der Planer zeigt das Flugzeug und das Ziel schon, bevor der Abflug gewählt ist; man kann sogar „Unlock T1“ und Slots
kaufen. Mit nur einem Drehkreuz ist der Abflug aber **nicht vorgewählt**; der Knopf „Next Step: Timetable“ bleibt grau,
und nichts sagt, warum. Im Test blieb das Skript genau hier hängen.

![Planer ohne Grund](Z26-bilder/planer-ohne-grund.png)

Behoben: Unter dem Knopf steht jetzt, was fehlt („Choose an origin hub on the left.“, „Choose an aircraft.“,
„Choose a destination.“, „Unlock T1 management at CPH to fly there.“). Eine Funktion entscheidet Knopf, Text und den
Reiter „2. Schedule“: `setupBlocker` (`src/components/routePlanner/plannerState.ts:68`), benutzt in
`src/components/RoutePlannerView.tsx:800`, `:1707`, `:2270`. Test in `src/components/routePlanner/plannerState.test.ts`.
Im Browser geprüft:

![Planer mit Grund](Z26-bilder/planer-mit-grund.png)

Offen für einen Menschen: Ob der Abflug bei nur einem Drehkreuz einfach vorgewählt sein sollte.

### Fund 107: Leerer Name und leeres Kürzel – jede Ansicht anders → behoben

Ohne Eingabe hieß die Gesellschaft im Bericht „Neo Airlines (NX)“, in der Seitenleiste „Neo Airlines“ ohne Kürzel, in
der Zeitung „Your airline“, die Flugnummern hatten kein Kürzel („5723“ statt „NX5723“). Jetzt startet ein Spiel mit
leeren Feldern mit den Platzhaltern des Formulars, „Neo Airlines“ und „NX“ (`airlineIdentity`,
`src/lib/gameState.ts:42`; `startNewGame`, `src/App.tsx:1530`, auch für die Gründung der KI `:1596`). Test in
`src/lib/gameState.test.ts`. Im Browser geprüft: Seitenleiste „NX · HAM“, Flugnummer „NX7803“. Alte Spielstände
bleiben, wie sie sind.

### Fund 108: Zahlen, die verschieden sind, ohne dass die Ansicht es sagt → teils behoben, Rest Frage

Alle Zahlen stimmen nachgerechnet; aber an vier Stellen sieht der Spieler zwei verschiedene Werte für scheinbar
dasselbe:

- **(a) Planer „All your routes“** ist nicht die Summe der gezeigten Prognosen. Nach drei Strecken (+32 018, +27 146,
  +39 783 $ je Woche) zeigt er +54 745 $: Die geplante Strecke zählt nach dem Anlauf, die schon geplanten aber im
  Anlauf-Monat (`plannedNetwork`, `src/lib/modelRoute.ts:291`; Anzeige `src/components/RoutePlannerView.tsx:3328`).
  Steht nur im Tooltip.
- **(b) Bericht „Per route“ +108 327 $** steht in der Liste wie ein fünfter Posten unter Erlös und Kosten; das
  Ergebnis ist aber +63 254 $. Die 45 073 $ Unterschied sind Kosten, die keiner Strecke zugeordnet sind; das steht
  nirgends.

  ![Bericht mit Per route](Z26-bilder/bericht-per-route.png)
- **(c) Strecken-Liste „Pax / wk“ und „Load %“** sind die Erwartung für den laufenden Monat, der Bericht zeigt den
  Vormonat (HAM–CPH 64 % gegen 59 % im Bericht). **Behoben** (nur Text): Beide Spaltenköpfe sagen es jetzt im Tooltip
  (`src/components/RoutesView.tsx:375`, `:376`). Kein Test (nur Text).
- **(d) Bester Preis:** „Set best fares“ im Planer setzt HAM–BER auf $90, „Auto adjust fares“ gleich danach auf $78
  (der Planer rechnet nach dem Anlauf, „Auto adjust“ für den nächsten Monat, E118). Für den Spieler sieht das wie zwei
  verschiedene „beste“ Preise aus.

### Fund 109: Neues Spiel – Drehkreuz Aalborg voreingestellt, Wahl nur über die Karte → Frage

- Im Normal Mode ist FRA (Stufe 7) nicht erlaubt; das Spiel nimmt dann den alphabetisch ersten erlaubten Flughafen:
  **Aalborg** (`src/App.tsx:376`). Wer danach auf Free Mode wechselt, behält Aalborg (FRA kommt nicht zurück).
- Die Wahl des Drehkreuzes geht nur über Punkte auf einer Weltkarte, ohne Suche und ohne Liste
  (`HubPickerModal`, `src/components/HubPickerModal.tsx:43`). Bei Zoom 2 liegen in Europa viele Punkte übereinander;
  Frankfurt oder Hamburg zu treffen braucht Zoomen und Zielen (das Test-Skript musste die Punkte abtasten). Im Planer
  gibt es dagegen eine Suche.

### Fund 110: Rechenzeit im Browser wie im Skript, plus Rückweg zur Karte → Info

Siehe Abschnitte 2 und 3. Abschluss 1972 1,6 s, 1985 2,0 s, 1989 2,5 s im Mittel (längster 3,5 s); Rückweg zur Karte
0,6–1,1 s. Weitere Beobachtungen:

- Der Abschluss läuft im Klick (`handleAdvanceMonth`, `src/App.tsx:1028`): Die Seite steht 2–3,5 s still, ohne
  Hinweis wie „Closing month…“. Mehrfaches Klicken schadet nicht (geprüft). „Simulate“ zeigt dagegen einen Fortschritt.
- Ein Drittel des Rückwegs ist die Prognose des neuen Monats für die eigenen Strecken; sie rechnet den Betrieb aller
  25 Gesellschaften (`src/App.tsx:1818`). Der Rest ist Zeichnen der Karte.
- Kleine mögliche Schritte (nicht gemacht, nichts Großes umbauen): Hinweis während des Abschlusses (Rechnung nach dem
  nächsten Bild starten, wie „Simulate“); Prognose erst rechnen, wenn eine Ansicht sie braucht; Linien der KI auf der
  Karte nur bei eingeschalteter Anzeige anlegen.

### Fund 111: Kleinere Punkte der Bedienung → Info

- **Ruf sinkt ohne Erklärung:** 50 → 42 in zwei Jahren bei stetigem Gewinn. Grund ist die Satisfaction unter 100
  (Ruf-Ziel = halbe Satisfaction, `satisfactionReputation`, `src/model/progress.ts:91`); das Modell liefert Ziel und
  Ursachen (`reputationChange`, `src/model/progress.ts:198`), keine Ansicht zeigt sie (My company zeigt nur „appeal
  −1,5 %“). Das Jahresziel „Reputation of 49“ wirkt so rätselhaft.
- Die Knöpfe „+“ und „−“ für die Stückzahl im Kaufdialog haben nur ein Bild, keinen Namen für Bildschirmleser
  (`src/components/ConfigurePurchaseView.tsx:1375`, `:1383`); die Slot-Knöpfe im Planer sind 20 × 20 Pixel
  (`InfaRowSmall`, `src/components/RoutePlannerView.tsx:224`).
- Die Zeitung öffnet sich nach jedem Monat (abschaltbar in Settings); die Nachrichten sammeln sich (18 ungelesen nach
  drei Jahren).
- Die Seitenleiste blendet „Next month“ aus, solange eine Ansicht offen ist; erst „Map“ bringt den Knopf zurück.

## 6. Was ein Mensch beurteilen muss

- **Wartezeit:** Sind 3–3,6 s je Monat (Abschluss und Rückweg) in den späten 1980ern mit 24 Hard-KI angenehm? Mit
  6–8 KI liegt der Abschluss unter 0,3 s (5.3g, dieser Test: 0,1–0,4 s).
- **Spielgefühl Normal Mode früh:** Die KI fliegt 1961 schon DC-8 und Caravelle und verdient je Flugzeug ein Vielfaches
  (Pan Am: DC-8 auf JFK–ORD 1,7 Mio. $ im Monat; eine F27 des Spielers 0,1 Mio. $). Der Spieler darf bis zur Entwicklung
  nur Regional-Flugzeuge kaufen. Fühlt sich das fair und spannend an?
- **Stillstand ohne Ausbau:** Fünf F27 laufen nach dem Anlauf mit 100 % Auslastung und jeden Monat fast genau
  demselben Ergebnis (+576 978 $). Ist das gewollt, oder sollte der Spieler mehr Anstöße bekommen (z. B. Preise
  nachziehen)?
- **Verständlichkeit:** Ob die Hinweise aus Fund 106 und 108 (c) reichen, und ob Fund 108 (a, b, d) und der Ruf
  (Fund 111) eine Erklärung im Spiel brauchen.
- **Karte und Hub-Wahl** (Fund 109): Bedienung mit Maus und Finger; nicht automatisch prüfbar.
- Kartenkacheln, Bilder aus dem Internet, Cloud-Spielstände: hier nicht geprüft (kein Netz, kein Konto).

## 7. Entscheidungs-Vorschläge

1. **Fund 105:** Spielstände gepackt speichern (gzip mit `CompressionStream`, etwa 5-mal kleiner) und in IndexedDB statt
   `localStorage` (viel größere Grenze); als eigenes kleines Paket mit Test für alte Spielstände.
2. **Fund 105 (zusätzlich, optional):** Im Spielstand der KI nur den Teil des Monatsberichts behalten, den die KI im
   nächsten Monat liest; vorher prüfen, dass der Spielstand danach gleich weiterläuft.
3. **Fund 110:** Während des Monatsabschlusses einen Hinweis zeigen (Rechnung nach dem nächsten Bild starten); die
   Rechnung selbst bleibt.
4. **Fund 108 (a, b, d) und Ruf (Fund 111):** kurze Erklärtexte in Planer, Bericht und My company; Inhalt entscheidet
   ein Mensch.

## 8. Offene Fragen

- Soll der Abflug im Planer bei nur einem Drehkreuz vorgewählt sein (Fund 106)?
- Welches Drehkreuz soll der Normal Mode vorschlagen, und braucht die Hub-Wahl eine Suche (Fund 109)?
- Reicht für Fund 105 Packen, oder soll der Spielstand auch schlanker werden?
