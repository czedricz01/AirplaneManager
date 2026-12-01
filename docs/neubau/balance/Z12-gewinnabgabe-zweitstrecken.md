# Z12: Gewinnabgabe je Schwierigkeit (E137) und Zweitstrecken der KI (E138)

Wunsch im Chat (30.11.2026) mit dem Spielstand „HARTT“ (Spieler Hard, 24 KI, Stand 10/1963).

## 1. Befund aus dem Spielstand

| Größe | Spieler | KI (24) |
|---|---|---|
| Ergebnis 10/1963 | 36,5 Mio. $ je Monat (Erlös 126 Mio. $, Marge 29–31 %) | beste 13,2 Mio. $, Summe aller 85,7 Mio. $ |
| Flotte | 23 (12 × 707-420, 9 × 707-320C, 2 × F-27) | 5–19 je KI, meist Caravelle / F-27 / 720B |
| Strecken je Flugzeug | 1–5 (51 Strecken) | immer genau 1 |
| Belegte Zeit je Flugzeug (Woche) | Median 98 % | Median 72 %, ein Viertel unter 49 % |
| Sitz-Auslastung | 85 % | Median 99 % |
| Kasse | 61 Mio. $ | bis 128 Mio. $ ungenutzt |

**Wichtig:** Im Spielstand steht `aiDifficulty: "Normal"`; alle 24 KI haben `strength: "normal"`. Gespielt wurde also
gegen **Normal-KI**, nicht gegen Hard-KI. „Hard“ war nur die Schwierigkeit des Spielers. Die Hard-KI (E120–E123) hat
doppelte Planungen je Monat, Kaufneigung 0,85 statt 0,45 und doppelte Startkasse.

Die KI-Flugzeuge sind nicht leer, sondern **zu wenig im Einsatz**: Eine Strecke allein füllt die Woche oft nicht.

## 2. Änderungen

- **Gewinnabgabe** (`profitLevy`, SPEZIFIKATION 5.16a): Ab freier Marge Easy 15 / Normal 10 / Hard 8 % steigt der
  Grenzsatz gerade bis 40 / 55 / 60 %. Verluste bleiben unberührt; jeder Dollar mehr Ergebnis bringt mindestens
  60 / 45 / 40 Cent. (Erst Hard 5 % / 70 %; nach O114 milder, Abschnitt 6.) Zeile „Excess profit tax“ im Finanzbericht. Nur der Spieler.
- **Zweitstrecken der KI** (SPEZIFIKATION 7.9): Normal 1, Hard 2 Flugzeuge je Monat mit weniger als 80 % belegter
  Woche planen eine weitere Strecke (beste erwartete Gewinne, wie bei jeder Eröffnung). Easy nie.

## 3. Rechnung am Spielstand (letzter Monat, ohne Zinseszins)

| Monat | Ergebnis vorher | Easy | Normal | Hard |
|---|---|---|---|---|
| 06/1960 | 1,6 | 1,4 | 1,1 | 1,0 |
| 12/1961 | 7,3 | 6,9 | 5,9 | 5,1 |
| 12/1962 | 17,3 | 16,2 | 13,9 | 12,0 |
| 10/1963 | 36,5 | 34,0 | 28,9 | 24,8 |

(Mio. $ je Monat. Im echten Spiel wirkt es stärker, weil weniger Geld für neue Flugzeuge bleibt.)

## 4. Messung mit dem Spieltest (`src/balance/playtest.ts`)

Mit den ersten Hard-Werten (5 % / 0,70). BER, Start 1960, 4 Jahre, Spieler **Hard**, 24 KI, Startkapital 100 Mio. $, Startwert 1. Vorher = Stand vor Z12.

| KI | Strategie | Ergebnis/Monat nach 4 J. vorher → nachher | Firmenwert vorher → nachher | KI: Flugzeuge / Strecken nachher (vorher) | KI belegte Zeit (Median) vorher → nachher | KI-Ergebnis Summe/Monat vorher → nachher | Rechenzeit 48 Monate |
|---|---|---|---|---|---|---|---|
| Normal | lcc-best-pack | 10,0 → 5,2 | 400 → 237 | 282 / 484 (299 / 299) | 82 → 90 % | 128 → 157 | 59 → 66 s |
| Normal | vorsichtig-pack | 2,7 → 1,1 | 189 → 132 | 287 / 498 (301 / 301) | 79 → 90 % | 129 → 155 | 40 → 52 s |
| Hard | lcc-best-pack | 8,8 → 4,3 | 374 → 204 | 484 / 988 (506 / 505) | 72 → 91 % | 134 → 191 | 73 → 86 s |
| Hard | vorsichtig-pack | 2,2 → 1,1 | 171 → 126 | 480 / 932 (514 / 512) | 72 → 91 % | 131 → 196 | 66 → 80 s |

- Keine Pleite, Spieler überall im Plus.
- KI: fast doppelt so viele Strecken mit gleich vielen Flugzeugen; Gewinn der KI +20 bis +50 %.
- Rechenzeit +13 bis +30 %.

## 6. O114: Hard-Band (E125) neu gemessen

`scripts/playtest-matrix.ts` wie O106 (Spieler und KI auf derselben Stufe, 6 KI, 10 Jahre, Startwerte 1 und 2):
1995 FRA Free Mode und 1970 DUS Normal Mode. Ergebnis der letzten 12 Monate in Mio. $ (Mittel beider Startwerte).
36 Spiele, kein Fehler, keine Pleite.

| Spiel | Easy | Hard 5 % / 0,70 | Hard ÷ Easy | **Hard 8 % / 0,60** | **Hard ÷ Easy** | Firmenwert Hard ÷ Easy | Marge Hard | tiefste Kasse Hard |
|---|---|---|---|---|---|---|---|---|
| 1995 optimierer | 562 | 72 | 13 % | **109** | **19 %** | 26 % | 14 % | 4,4 |
| 1995 vorsichtig-pack | 250 | 64 | 26 % | **88** | **35 %** | 42 % | 17 % | 4,6 |
| 1995 luxus | 237 | 36 | 15 % | **53** | **22 %** | 34 % | 15 % | 3,4 |
| 1995 lcc-best-pack | 384 | 96 | 25 % | **117** | **31 %** | 33 % | 15 % | 2,7 |
| 1970 optimierer | 93 | 13 | 14 % | **10** | **11 %** | 24 % | 4 % | 0,0 |
| 1970 luxus | 28 | 11 | 39 % | **15** | **53 %** | 34 % | 12 % | 1,5 |
| **Mittel** | | | **22 %** | | **29 %** | **32 %** | | |

O106 (vor Z12): 1995 28–40 %, 1970 38 %.

**Deutung**

- Mit den ersten Werten lag Hard klar unter dem Band (Mittel 22 %). Darum Hard milder: 8 % / 0,60 (E139). Damit liegt
  das Mittel im Band (29 % im Ergebnis, 32 % im Firmenwert); Hard bleibt schwerer als vor Z12.
- Die Marge auf Hard liegt jetzt bei 12–17 % (Easy 26–33 %). Das ist das gewünschte Bild: viel Gewinn ist auf Hard
  schwer, Verlust aber nicht wahrscheinlicher (keine Pleite, alle im Plus).
- **Ausreißer 1970 optimierer (11 %):** Marge nur 4 %, also fast ohne Abgabe. Ursache ist die stärkere Hard-KI mit
  Zweitstrecken (E138), nicht die Abgabe; die Kasse fiel einmal auf 0.
- **Easy ist stärker als in O106** (1995 optimierer 562 statt 431). Das liegt nicht an Z12 allein (Easy-KI fliegt keine
  Zweitstrecken); auch die Pakete nach O106 wirken mit. Nicht weiter getrennt.

## 5. Offen

- O114: erledigt (Abschnitt 6, E139).
- O115: erledigt (E139): Modernisierung zählt alle Strecken, `fitTripsToWeek` passt die Umläufe ein; 2 Tests.
- O116: **erledigt: A (E140).** Hard 1970 mit optimierer nur 11 % von Easy (Hard-KI mit Zweitstrecken). Hinnehmen (A) oder Zweitstrecken
  der Hard-KI auf 1 je Monat (B)? Empfehlung A: Firmenwert 24 %, im Plus, und Hard soll ein echter Gegner sein.
