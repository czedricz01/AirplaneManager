# Hard-KI stärker (Wunsch im Chat, 30.11.2026; E120–E123)

Gültiger Stand: Abschnitt 6 (E123). Abschnitte 2–5 beschreiben die Zwischenstände.

Wunsch: „Die Hard KI ist zu schlecht.“ Nach der ersten Messung (Frage im Chat) gewählt: **beides** – Hard greift die
Märkte des Spielers an und hat mehr Startmittel. Nachtrag im Chat: Die KI gründet **nicht** am Drehkreuz des Spielers,
greift aber seine Strecken an; dazu bis zu 24 KI.

## 1. Befund vorher

### Langlauf nur mit KI (40 Jahre ab 1960, Läufe 0–2, gleiche Drehkreuze, `src/balance/longRun.ts`)

| Variante | Median Firmenwert der Gründer nach 10 / 20 / 30 / 40 J. (Mio. $ von 1960) | Flugzeuge je Gründer (40 J.) | Summe aller Gründer je Lauf (Mrd. $) |
|---|---|---|---|
| Normal | 1 067 / 956 / 2 641 / 3 179 | 78 | 19,8 · 18,2 · 19,1 |
| Hard | 1 268 / 967 / 2 445 / 2 483 | 85 | 21,2 · 20,4 · 15,1 |
| Hard, Kauf nur mit Gewinn nach Kapitalkosten | 1 327 / 865 / 2 400 / 2 430 | 83 | 20,6 · 20,6 · 13,8 |
| Hard, Kaufneigung 0,45 wie Normal | 1 229 / 551 / 2 379 / 3 079 | 73 | 19,2 · 11,1 · 20,1 |

Hard ist im Median nach 40 Jahren schwächer als Normal (Wert wie in D4, `D4-bericht.md`), in der Summe aber gleich.
Die Streuung zwischen einzelnen Gesellschaften ist sehr groß (in einem Lauf 84 bis 7 549 Mio. $). Beide getesteten
Varianten helfen nicht. In diesen Läufen sind alle KI gleich stark; sie teilen sich denselben Markt.

### Spieler gegen KI (`src/balance/playtest.ts`, FRA, Start 1995, 8 Jahre, Spieler Normal, 6 KI, Startwerte 1–3)

Strategien standard, vorsichtig, optimierer, luxus. Firmenwert des Spielers gegen Hard-KI ÷ gegen Normal-KI:
**Mittel 0,997** (0,957 … 1,017; 7 von 12 Spielen auf den Cent gleich). Die KI-Stärke wirkte also fast nicht auf den
Spieler. Gründe:

1. **Die KI traf den Spieler nicht.** Sie fliegt nur ab ihren Drehkreuzen; der Spieler fliegt ab seinem. Gemeinsame
   Paare nach 8 Jahren: 0–2.
2. **Hard wuchs nicht.** Beispiel Startwert 1: SR, K6, JJ, LH 4 Jahre lang mit 4 Flugzeugen. 168 von 184 Kaufversuchen
   scheiterten an `cashShare` (`rivalBuyBlocker`, `src/model/rivalMonth.ts`): Die KI wählt den Typ mit dem besten Gewinn
   nach Kapitalkosten (oft 75–89 Mio. $), darf ihn mit ihrer Kasse (etwa 120 Mio. $, alles darüber geht als Dividende
   weg) aber nicht kaufen – und kauft dann gar nichts, statt einen günstigeren Typ zu nehmen.
3. Auf vollen Strecken (Auslastung 1) nimmt eine KI auf demselben Paar dem Spieler keine Fluggäste weg; das wirkt erst,
   wenn das Angebot zusammen den Markt erreicht.

## 2. Änderung (nur Hard; Easy und Normal unverändert)

Neue Werte je Stärke in `RIVAL_STRENGTH` (`src/model/constants.ts`):

| Wert | Easy | Normal | Hard alt | **Hard neu** | Wirkt in |
|---|---|---|---|---|---|
| Startkasse `startCash1960` | 50 Mio. $ | 80 Mio. $ | 120 Mio. $ | **160 Mio. $** | 7.7 |
| Startflotte | 2 | 3 | 4 | **5** | 7.7 |
| `buyAffordableType`: Typwahl nur unter bezahlbaren Typen | nein | nein | – | **ja** | 7.11 |
| `playerTargetWeight`: Paare und Drehkreuze des Spielers in der Vorauswahl × | 1 | 1 | – | **3** | 7.9 |
| `attackPlayerRoutes`: Paare des Spielers auch ohne eigenes Drehkreuz prüfen | nein | nein | – | **ja** (höchstens `RIVAL_ATTACK_PAIRS` = 4 je Planung) | 7.9 |

- Angriff: Die KI plant zusätzlich die Paare des Spielers mit den meisten Abflügen (`planOpening`,
  `src/model/rivalMonth.ts`). Eröffnet wird wie sonst nur mit erwartetem Gewinn. Spieler-Stufe 3 an einem Ende sperrt
  (E63, die Abwehr des Spielers). Gegründet wird nie am Drehkreuz des Spielers (7.7 unverändert).
- Bis zu 24 KI wählbar (`MAX_AI_AIRLINES`, Regler in `src/components/app/NewGameScreen.tsx`; beim Laden begrenzt).

## 3. Messung nachher (gleiche Spiele)

| Strategie | Start | Spieler gegen Normal-KI (Mio. $) | gegen Hard-KI neu | Verhältnis | KI-Flugzeuge Normal / Hard | gemeinsame Paare Normal / Hard |
|---|---|---|---|---|---|---|
| luxus | 1 | 747 | 433 | 0,58 | 52 / 148 | 0 / 17 |
| luxus | 2 | 744 | 416 | 0,56 | 21 / 114 | 0 / 15 |
| luxus | 3 | 718 | 379 | 0,53 | 58 / 207 | 2 / 25 |
| optimierer | 1 | 1 710 | 941 | 0,55 | 50 / 135 | 0 / 15 |
| optimierer | 2 | 1 723 | 914 | 0,53 | 21 / 111 | 0 / 10 |
| optimierer | 3 | 1 646 | 880 | 0,53 | 53 / 206 | 2 / 14 |
| standard | 1 | 72 | 68 | 0,94 | 52 / 137 | 0 / 8 |
| standard | 2 | 71 | 69 | 0,96 | 21 / 107 | 0 / 7 |
| standard | 3 | 73 | 68 | 0,93 | 58 / 186 | 0 / 7 |
| vorsichtig | 1 | 491 | 153 | 0,31 | 52 / 160 | 0 / 18 |
| vorsichtig | 2 | 523 | 187 | 0,36 | 21 / 112 | 0 / 14 |
| vorsichtig | 3 | 466 | 114 | 0,24 | 53 / 182 | 2 / 16 |

Mittel 0,585 (vorher 0,997), Median 0,54. Keine Pleite. Mit 24 KI (optimierer, 4 Jahre): gegen Normal-KI 696, gegen
Hard-KI 157 Mio. $.

Rechenzeit im Skript (3 Prozesse gleichzeitig, Monat nach 4 Jahren): 6 Hard-KI 0,7 s, 24 Normal-KI 1,1 s,
24 Hard-KI 2,1 s je Monat. Im Browser: 24 Hard-KI ab 1960, 3 Monate „Simulate“ in 2,2 s.

## 4. Nicht gemessen (offen, O106)

Nachgeholt am 30.11.2026 (O106 = A, E124): `O106-bericht.md`, Auswertung oben.

- Spieltest-Matrix (Spieler Hard **und** KI Hard gekoppelt, `scripts/playtest-matrix.ts`) gegen das Band aus E106
  („Hard etwa 30–50 % von Easy“). Gegen die neue KI liegt Hard vermutlich darunter.
- Langlauf B7.8 (Hard nur gegen Hard) mit den neuen Werten.
- Rechenzeit mit 24 Hard-KI nach 20 und mehr Jahren im Browser.

## 5. Nachtrag E122: Angriff nur aus der Nähe (30.11.2026)

Im Spiel griff Aeromexico im zweiten Monat Berlin–Düsseldorf an. Neu: Ein Paar des Spielers prüft Hard nur, wenn ein
eigenes Drehkreuz höchstens `RIVAL_ATTACK_MAX_HUB_KM` = 600 km von einem Ende liegt, und nur Strecken des Spielers ab
`RIVAL_ATTACK_MIN_ROUTE_MONTHS` = 6 Monaten. Der Vorzug × 3 gilt nur noch für diese Paare (nicht mehr für jedes Ziel am
Spieler-Drehkreuz).

Gleiche 12 Spiele gegen Hard-KI (gegen Normal-KI unverändert):

| Strategie | Start 1 | Start 2 | Start 3 |
|---|---|---|---|
| luxus | 0,84 | 1,00 | 0,88 |
| optimierer | 0,84 | 1,00 | 0,86 |
| standard | 1,00 | 1,00 | 0,99 |
| vorsichtig | 0,68 | 1,00 | 0,80 |

Mittel 0,908, Median 0,937. Mit Startwert 2 liegt kein KI-Drehkreuz nahe FRA: kein Angriff. Gemeinsame Paare 0–16.
Keine Pleite. Mit mehr KI (bis 24) steigt die Zahl der Nachbarn.

## 6. Nachtrag E123: Gewinn statt Angriff (30.11.2026)

Wunsch: Die KI soll auf Einkommen je Monat zielen, nicht auf den Spieler und nicht auf viel Geld in der Kasse;
Konkurrenz nur, wo sie sich rechnet, gegen den Spieler und andere KI gleich. Neu:

- `playerTargetWeight` entfällt (kein Vorzug für Paare des Spielers).
- `attackPlayerRoutes` wird `contestBusyPairs`: Hard prüft eingeführte Paare **aller** anderen Gesellschaften
  (ab 6 Monaten, eigenes Drehkreuz ≤ 600 km von einem Ende, die 4 mit den meisten Abflügen) und eröffnet sie wie jede
  Strecke nur nach erwartetem Gewinn (7.9).
- Bleibt aus E120: Startkasse 160 Mio. $, Startflotte 5, Typwahl unter bezahlbaren Typen (investiert die Kasse,
  statt sie über der Dividenden-Grenze auszuschütten).

Gleiche 12 Spiele gegen Hard-KI:

| Strategie | Start 1 | Start 2 | Start 3 |
|---|---|---|---|
| luxus | 0,90 | 1,00 | 0,90 |
| optimierer | 0,87 | 1,00 | 0,92 |
| standard | 0,99 | 1,00 | 0,97 |
| vorsichtig | 0,75 | 1,00 | 0,87 |

Mittel 0,931, Median 0,948. Gemeinsame Paare mit dem Spieler 0–16. KI-Flugzeuge 93–215 (Normal-KI: 21–58).
Keine Pleite.
