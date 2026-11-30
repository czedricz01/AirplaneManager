# Paket T1: Typ-Wahl der Test-Strategien (30.11.2026)

Auftrag (`STATUS.md`, Paket 1 der möglichen nächsten Pakete): Die Spieltest-Spieler sollen Flugzeuge wählen, die zu
ihren Zielen passen (Fund 76, Fund 79). Geändert wurde nur das Test-Werkzeug (`src/balance/playtest.ts`,
`scripts/playtest-matrix.ts`). **Keine Rechnung des Spiels geändert.**

## 1. Kurz

- Neu: Einstellung `fit` für Test-Strategien. Beim Kauf prüft der Spieler je Größenklasse einen Typ und nimmt den mit
  der besten **Rendite** (Prognose je Woche ÷ Kosten für Flugzeug, Slots und Verwaltung).
- Eingeschaltet für die 9 Strategien, die Geld verdienen wollen. Die „-gross“- und „schlecht“-Strategien und die
  Streckenproben bleiben wie bisher. Kontrolle: Ihre Ergebnisse sind **auf das Byte gleich** wie vorher.
- Gute Strategien verdienen 1995 deutlich mehr (Easy: optimierer 431 → 710, luxus 263 → 460, lcc-best-pack 377 → 556
  Mio. $). 1970 und 2025 ändert sich wenig (optimierer +5 bis +10 %, luxus −2 bis −19 %).
- Hard ÷ Easy guter Strategien 1995 jetzt 27–42 % (vorher 28–40 %), 1970 38 % (wie vorher), 2025 53–62 % (vorher
  50–60 %). Ziel aus E125: etwa 25–50 %. Keine neue Pleite; gute Strategien auf Hard alle im Plus.
- **Fund 79 hat eine andere Ursache als vermutet** (Fund 95): „standard“ 2025 leidet nicht an fernen Zielen, sondern
  an Geldmangel nach dem ersten Kauf. Mit `fit` nur +3,5 → +6,6 Mio. $.
- **Fund 76 ebenfalls** (Fund 96): „vorsichtig“ 1970 hört auch mit `fit` bei etwa 50 Strecken auf zu wachsen; die
  Grenze ist das Fenster der 8 beliebtesten Ziele, nicht der Typ.

## 2. Was geändert wurde

**Vorher:** Die Strategie legt zuerst den Typ fest (z. B. `mid` = größter Typ bis 150 Sitze, `efficient` =
effizientester), dann sucht sie das Ziel für diesen Typ. Passt der Typ schlecht zum Ziel, eröffnet sie die Strecke
trotzdem (oder findet keine).

**Jetzt mit `fit`** (`src/balance/playtest.ts`, `openRoute`):

1. Typen in vier Größenklassen nach Sitzen (`FIT_SEAT_BANDS`): bis 60, 61–130, 131–220, über 220.
2. Je Klasse der erste Typ in der Reihenfolge der Strategie, der bezahlbar ist (`fitTypes`). „Reihenfolge der
   Strategie“ heißt: bei `mid`/`big` der größte, bei `efficient` der effizienteste. Die Grenze „bis 150 Sitze“ von
   `mid` gilt mit `fit` nicht mehr.
3. Für jeden dieser Typen die beste Strecke wie bisher (gleiche Regeln für Ziele, Umläufe, Preis, Prognose).
4. Wahl zwischen den Typen:
   - `pick: 'popular'`: das beliebteste Ziel, das einer der Typen erreicht; bei Gleichstand der Typ mit der besten
     Rendite.
   - `pick: 'forecast'`: der Typ mit der besten Rendite.
5. Freie Flugzeuge und Flugzeuge mit freier Zeit am Tag (`pack`) behalten ihren Typ wie bisher.

Einfach gesagt: Der Spieler schaut im Planer für ein Ziel mehrere Flugzeuggrößen an und nimmt die, die für sein Geld
am meisten bringt.

**Warum Rendite und nicht die höchste Prognose?** Zuerst gemessen mit „höchste Prognose je Woche“ (Variante A). Dann
kaufen die Strategien teure Jets (1970: F28, DC-9 statt HS 748), die je Strecke mehr bringen, aber viel Geld binden;
sie wachsen langsamer. Ergebnis 1970: luxus Easy 59 → 35, optimierer Normal 53 → 31 Mio. $. Mit Rendite (Variante B)
48 und 58. Ein Spieler mit knapper Kasse vergleicht so.

**Werkzeug:** `scripts/playtest-compare.ts <Ordner alt> <Ordner neu>` vergleicht zwei Läufe der Matrix (neu).
Test: `src/balance/playtest.test.ts` (4 Tests für `fitTypes`).

## 3. Wie gemessen

`scripts/playtest-matrix.ts` (177 Spiele, wie 5.4h: 13 Strategien × Easy / Normal / Hard × zwei Startwerte × 1995
FRA und 1970 DUS, dazu 12 Streckenproben und 9 Spiele ab 2025). Spieler und KI auf derselben Stufe, 6 KI.

- **alt:** Stand vor T1 (eigene Kopie des Codes, gleiche Matrix).
- **neu (B):** mit `fit` und Rendite. Die 60 Spiele ohne `fit` wurden aus „alt“ übernommen, nachdem die 12
  Streckenproben und 10 Spiele ohne `fit` mit dem neuen Code auf das Byte gleich waren.
- **Variante A** (`fit` mit höchster Prognose): ebenfalls gemessen, nur zum Vergleich; 1995 Hard fehlen 3 Spiele.

Kein Fehler, alle Spiele bis zum Ende. Rechenzeit guter Strategien je Spiel im Mittel 34 s → 43 s.

## 4. Ergebnisse

Ergebnis der letzten 12 Monate in Mio. $ (Mittel zweier Startwerte; 2025 ein Startwert), **alt → neu**.

**Free Mode, FRA, 1995–2004**

| Strategie | Easy | Normal | Hard | Strecken Easy | tiefste Kasse Hard | Hard ÷ Easy | Firmenwert Hard ÷ Easy | Easy Variante A |
|---|---|---|---|---|---|---|---|---|
| optimierer | 431 → **710** | 281 → 486 | 136 → 239 | 111 → 147 | 4,5 → 5,2 | 32 → **34 %** | 40 → 38 % | 625 |
| luxus | 263 → **460** | 168 → 222 | 105 → 124 | 99 → 111 | 3,9 → 4,0 | 40 → **27 %** | 52 → 44 % | 382 |
| lcc-best-pack | 377 → **556** | 165 → 346 | 115 → 194 | 87 → 135 | 4,7 → 3,6 | 31 → **35 %** | 41 → 44 % | 474 |
| vorsichtig | 175 → 186 | 114 → 122 | 64 → 61 | 81 → 81 | 2,8 → 2,8 | 36 → **33 %** | 43 → 43 % | 186 |
| vorsichtig-pack | 354 → 281 | 169 → 188 | 99 → 117 | 77 → 49 | 4,1 → 6,8 | 28 → **42 %** | 42 → 56 % | 305 |
| ryanair | 63 → 89 | 21 → 26 | −0,1 → −0,5 | 89 → 98 | −0,9 → −0,4 | – | 33 → 18 % | 18 |
| ryanair-pack | 201 → 220 | 59 → 19 | 12 → 4,2 | 96 → 119 | 3,4 → 1,0 | 6 → 2 % | 16 → 10 % | 256 |
| standard | −0,3 → 6,0 | −3,8 → −1,6 | −4,9 → −6,3 | 18 → 36 | −1,7 → −13 | – | 51 → 39 % | 6,0 |
| luxus-fix | 3,6 → 13 | 1,1 → −0,3 | −3,8 → −5,8 | 22 → 40 | 1,0 → −0,8 | – | 46 → 40 % | 13 |

- Die drei starken Strategien verdienen 1995 auf allen Stufen 18–110 % mehr. Sie kaufen jetzt auch Schmalrümpfe
  (737, A321, Tu-154M, Yak-42D) für große Ziele statt nur Turboprops.
- **vorsichtig-pack Easy 354 → 281:** Mit Rendite kauft die Strategie auch Großraum (Il-86, Il-96, A330) für einzelne
  große Ziele; diese lassen sich nicht mit weiteren Strecken am Tag füllen (`pack`). 49 statt 77 Strecken, aber Kasse
  am Ende 2 325 statt 1 754 Mio. $.
- **ryanair-pack Normal/Hard** 59 → 19 und 12 → 4,2: Die LCC-Strategien mit festem Preis 0,85 bleiben auf Hard
  schwach (wie vorher, Fund 77); mit `fit` wachsen sie schneller in Strecken mit kleiner Marge.
- **standard Hard:** tiefste Kasse −13 Mio. $ (Dispo, keine Pleite): kauft mehr und größer, ohne auf die Prognose zu
  achten.

**Normal Mode, DUS, 1970–1979**

| Strategie | Easy | Normal | Hard | Strecken Easy | Hard ÷ Easy | Firmenwert Hard ÷ Easy | Easy Variante A |
|---|---|---|---|---|---|---|---|
| optimierer | 92 → **101** | 53 → 58 | 35 → 39 | 85 → 83 | 38 → **38 %** | 45 → 46 % | 83 |
| luxus | 59 → **48** | 28 → 14 | 22 → 18 | 88 → 96 | 37 → **38 %** | 42 → 43 % | 35 |
| lcc-best-pack | 67 → 77 | 0,5 → 18 | −10 → 2,5 | 37 → 63 | −16 → 3 % | 23 → 28 % | 77 |
| vorsichtig-pack | 42 → 60 | −2,7 → 16 | −18 → 10 | 40 → 35 | −43 → 16 % | 38 → 39 % | 63 |
| vorsichtig | 22 → 30 | 9,8 → 13 | 2,6 → −4,3 | 49 → 48 | 12 → −14 % | 48 → 44 % | 28 |
| ryanair | −5,0 → −2,4 | −13 → −12 | −8,7 → −8,5 | 9 → 14 | – | 25 → 25 % | – |
| ryanair-pack | −2,1 → −3,6 | −17 → −11 | −9,4 → −9,8 | 19 → 18 | – | 22 → 28 % | – |
| standard | 0,4 → 0,4 | −3,1 → −3,1 | −4,1 → −4,1 | 29 → 29 | – | 42 → 42 % | – |
| luxus-fix | 17 → 17 | 1,0 → 1,0 | −1,5 → −1,5 | 51 → 52 | – | 36 → 36 % | – |

- 1970 gibt es nur Commuter-Typen am Anfang; `fit` ändert hier weniger. standard und luxus-fix sind gleich, weil
  ihr bisheriger Typ in jeder Klasse auch die beste Wahl war.
- **luxus 59 → 48:** kauft öfter Jets (F28, DC-9), die mit Boutique-Kabine nur wenige Sitze haben. Hard ÷ Easy
  bleibt 38 %.
- **vorsichtig Hard 2,6 → −4,3:** Startwert 2 kauft eine Il-18D (Verlust 0,56 Mio. $ je Monat bis zur Schließung).
  Diese Strategie war 1970 auf Hard schon vorher nur knapp im Plus.
- Die pack-Strategien und lcc-best-pack sind 1970 auf Normal und Hard jetzt im Plus (vorher im Verlust).

**Free Mode, FRA, 2025–2029** (ein Startwert)

| Strategie | Easy | Normal | Hard | Strecken Easy | Hard ÷ Easy | Easy Variante A |
|---|---|---|---|---|---|---|
| optimierer | 312 → 328 | 213 → 233 | 156 → 175 | 82 → 95 | 50 → 53 % | 312 |
| luxus | 145 → 142 | 111 → 110 | 87 → 89 | 55 → 57 | 60 → 62 % | 145 |
| standard | 3,5 → 6,6 | 0,2 → 2,3 | −1,3 → 0,0 | 9 → 12 | – | 6,6 |

2025 kaufen optimierer und luxus fast nur 208 Grand Caravan und ATR 42/72 (effizienteste Typen der kleinen
Klassen); daran ändert `fit` wenig.

## 5. Funde

- **Fund 95 – „standard“ 2025: Geldmangel, nicht der Typ → Info.** Die Strategie kauft zuerst ein Flugzeug für
  32–33 Mio. $ von 38 Mio. $ Kasse (FRA–LHR) und danach nur noch L-410 (19 Sitze), weil die Reserve klein ist und
  der Marktpreis wenig Marge lässt. Die Ziele sind europäische Großstädte (LHR, CDG, FCO, AMS, PMI), keine fernen
  Metropolen wie in Fund 79 vermutet. Mit `fit` bringt LHR mit Tu-204 438 statt 195 Tsd. $ je Monat; das Ergebnis
  steigt nur auf +6,6 Mio. $ (Easy). Grenze der Test-Strategie.
- **Fund 96 – „vorsichtig“ 1970 wächst auch mit `fit` nicht über etwa 50 Strecken → Info.** Kasse am Ende
  240–254 Mio. $ ungenutzt (wie vorher). Ursache: Die Strategie prüft nur die 8 beliebtesten noch nicht bedienten
  Ziele; haben die keine positive Prognose, kauft sie nichts. Grenze der Test-Strategie (wie Fund 76), kein
  Modellfehler.
- **Fund 97 – Bessere Typ-Wahl hebt gute Strategien 1995 stark, Hard-Band 1995 und 1970 hält → Info.** optimierer, luxus,
  lcc-best-pack 1995 +18 bis +110 %, Hard ÷ Easy 27–42 %; 1970 38 %; 2025 53–62 % (vorher 50–60 %, schon über dem
  Band). Keine Pleite guter Strategien, tiefste Kasse auf Hard ≥ 1,6 Mio. $. Ab jetzt sind die Werte mit `fit` die
  Vergleichsbasis für Spieltests (E127).

## 6. Grenzen

- Nicht nachgebaut: Ein Mensch würde je Ziel auch die Kabine und die Zahl der Umläufe mit dem Typ abstimmen; `fit`
  ändert nur den Typ.
- Rendite sieht nur die erste Strecke eines Flugzeugs; bei `pack` zählt später auch, ob das Flugzeug weitere Strecken
  am Tag tragen kann (vorsichtig-pack 1995).
- Zwei Startwerte je Spiel; schwache Strategien (Ergebnis unter etwa 20 Mio. $) schwanken stark zwischen den
  Startwerten.
