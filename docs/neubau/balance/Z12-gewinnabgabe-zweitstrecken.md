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

- **Gewinnabgabe** (`profitLevy`, SPEZIFIKATION 5.16a): Ab freier Marge Easy 15 / Normal 10 / Hard 5 % steigt der
  Grenzsatz gerade bis 40 / 55 / 70 %. Verluste bleiben unberührt; jeder Dollar mehr Ergebnis bringt mindestens
  60 / 45 / 30 Cent. Zeile „Excess profit tax“ im Finanzbericht. Nur der Spieler.
- **Zweitstrecken der KI** (SPEZIFIKATION 7.9): Normal 1, Hard 2 Flugzeuge je Monat mit weniger als 80 % belegter
  Woche planen eine weitere Strecke (beste erwartete Gewinne, wie bei jeder Eröffnung). Easy nie.

## 3. Rechnung am Spielstand (letzter Monat, ohne Zinseszins)

| Monat | Ergebnis vorher | Easy | Normal | Hard |
|---|---|---|---|---|
| 06/1960 | 1,6 | 1,4 | 1,1 | 0,8 |
| 12/1961 | 7,3 | 6,9 | 5,9 | 4,1 |
| 12/1962 | 17,3 | 16,2 | 13,9 | 9,8 |
| 10/1963 | 36,5 | 34,0 | 28,9 | 20,2 |

(Mio. $ je Monat. Im echten Spiel wirkt es stärker, weil weniger Geld für neue Flugzeuge bleibt.)

## 4. Messung mit dem Spieltest (`src/balance/playtest.ts`)

BER, Start 1960, 4 Jahre, Spieler **Hard**, 24 KI, Startkapital 100 Mio. $, Startwert 1. Vorher = Stand vor Z12.

| KI | Strategie | Ergebnis/Monat nach 4 J. vorher → nachher | Firmenwert vorher → nachher | KI: Flugzeuge / Strecken nachher (vorher) | KI belegte Zeit (Median) vorher → nachher | KI-Ergebnis Summe/Monat vorher → nachher | Rechenzeit 48 Monate |
|---|---|---|---|---|---|---|---|
| Normal | lcc-best-pack | 10,0 → 5,2 | 400 → 237 | 282 / 484 (299 / 299) | 82 → 90 % | 128 → 157 | 59 → 66 s |
| Normal | vorsichtig-pack | 2,7 → 1,1 | 189 → 132 | 287 / 498 (301 / 301) | 79 → 90 % | 129 → 155 | 40 → 52 s |
| Hard | lcc-best-pack | 8,8 → 4,3 | 374 → 204 | 484 / 988 (506 / 505) | 72 → 91 % | 134 → 191 | 73 → 86 s |
| Hard | vorsichtig-pack | 2,2 → 1,1 | 171 → 126 | 480 / 932 (514 / 512) | 72 → 91 % | 131 → 196 | 66 → 80 s |

- Keine Pleite, Spieler überall im Plus.
- KI: fast doppelt so viele Strecken mit gleich vielen Flugzeugen; Gewinn der KI +20 bis +50 %.
- Rechenzeit +13 bis +30 %.

## 5. Offen

- O114: Hard-Band E125 (Hard 25–50 % von Easy) mit der Spieltest-Matrix neu messen; die Abgabe trifft Hard stärker.
- O115: Bei der Modernisierung zählt der Gewinn nur der ersten Strecke des Flugzeugs; ein langsamerer neuer Typ
  kann die Woche überfüllen (die Feinabstimmung gleicht später aus). Klein, nur zur Kenntnis.
