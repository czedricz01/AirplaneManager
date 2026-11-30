# Konzept: Preis-Analyse statt "Best fare"-Punkt

Stand: 30.11.2026 · Status: **Konzept, nichts umgesetzt.** Offene Fragen siehe Abschnitt 6.

## 1. Ausgangslage (Ist-Zustand im Code)

- Der Planer zeigt je Kabinenklasse den **genauen** besten Preis: Marke `best` auf dem Preis-Regler
  (`src/components/RoutePlannerView.tsx:3462`) und den Knopf „Set best fares“ (`:3368`, setzt die Preise über `:3247`).
- Berechnet wird der Preis in `routeBestFares` (`src/lib/modelRoute.ts:250`). Er hängt nicht vom eingestellten Preis ab
  (jede Klasse ist ein eigener Markt) und gilt mit Drehkreuzen fürs ganze Netz (E118).
- Daneben zeigt der Regler weitere Marken: Marktpreis und zwei Break-even-Marken (`RoutePlannerView.tsx:3457-3462`).
- Das Development-System (`RESEARCH_PROJECTS`, `src/model/constants.ts:1395`) kennt Projekte mit Rang, Vorgänger
  (`requires`), Dauer, Preis und einer Wirkung (`ResearchEffect`, `:1368`). Ein Projekt „Market Analysis“ gibt es nicht.

## 2. Idee

Der genaue beste Preis wird durch eine **Preisspanne** ersetzt, in der der beste Preis irgendwo liegt. Mit jeder Stufe
einer neuen Entwicklungs-Kette „Market Analysis“ wird die Spanne enger. Ohne Forschung ist sie weit, auf der letzten
Stufe nur noch wenige Prozent breit. Der beste Preis liegt **nie in der Mitte**.

## 3. Regeln (Vorschlag)

**Spanne.** Für Klasse *c* auf Strecke *r* mit bestem Preis *B* und Stufe *k*:

- Breite `W_k = B × ω_k` (ω fällt mit der Stufe).
- Lage `p` = Anteil der Breite unterhalb von *B*, fest je Strecke und Klasse, nur zwischen 0,2 und 0,8.
- Untergrenze `lo = B − p × W_k`, Obergrenze `hi = lo + W_k`. Beide Grenzen auf ganze $ gerundet.

**Warum `p` fest ist.** Dann liegt die engere Spanne immer **innerhalb** der weiteren (`lo` steigt, `hi` sinkt). Die Anzeige
springt beim Aufstieg nicht, und der Spieler lernt nichts durch Vergleich alter und neuer Spanne.

**Warum `p` nicht frei würfelbar ist.** `p` kommt aus einem Hash von Spielstand-Kennung, Strecke und Klasse. Es wird nicht
gespeichert (kein neues Feld im Spielstand) und ändert sich nicht, wenn man das Fenster neu öffnet. Würfelte man bei jedem
Öffnen neu, könnte man den Mittelwert vieler Öffnungen bilden und *B* erraten.

**Warum nie Mitte.** Mit `p` in 0,2–0,8 ist die Mitte um bis zu 0,3 × W vom Optimum entfernt. Die Mitte bleibt die beste
Schätzung, aber nie die richtige.

**Beispiel** (Economy, *B* = 150 $, `p` = 0,35):

| Stufe | ω | Breite | Spanne |
|---|---|---|---|
| 0 (keine Forschung) | 0,47 | 70 $ | 127 – 197 $ |
| 1 | 0,32 | 48 $ | 133 – 181 $ |
| 2 | 0,21 | 32 $ | 139 – 171 $ |
| 3 | 0,13 | 20 $ | 143 – 163 $ |
| 4 | 0,08 | 12 $ | 146 – 158 $ |
| 5 (Ende) | 0,05 | 8 $ | 147 – 155 $ |

Die Werte sind Startwerte. Endgültig legt sie das Balance-Skript fest (Zielgröße: Gewinnverlust beim Treffen der Mitte je
Stufe).

**Entwicklungs-Kette.** Neue Bonus-Projekte `mkt-1 … mkt-5` (Titel z. B. „Extended market analysis I–V“), jedes verlangt
das vorige (`requires`) und erscheint ab einem höheren Rang (`rank`). Neues Feld `ResearchEffect.priceAnalysis` (Stufe,
Maximum über alle fertigen Projekte). Preis und Dauer wie bei den übrigen Bonus-Projekten
(`RESEARCH_BONUS_PRICE_BASE_1960`, `src/model/constants.ts:1429`).

**Anzeige.** Der Regler zeigt statt der Marke `best` einen farbigen **Bereich** (`lo`–`hi`). Darunter der Text „Best fare is
somewhere in this range. Upgrade Market Analysis to narrow it.“ (Oberflächentext Englisch).

**Nicht betroffen.** KI-Gesellschaften rechnen weiter mit dem genauen besten Preis (`src/model/rivalMonth.ts`); das
Spiel-Modell selbst ändert sich nicht, nur die Anzeige.

## 4. Größte Schwachstelle: der Regler zeigt den Gewinn sofort

Das „Financial Summary“ links im Planer (`RoutePlannerView.tsx:3283`) zeigt für den eingestellten Preis die Prognose. Wer den
Regler durch die Spanne zieht, findet das Maximum selbst – die Spanne wäre dann nur ein Hinweis, kein Rätsel. Dagegen gibt
es drei Wege (siehe Frage 1):

- **A** Prognose bleibt. Die Spanne ist eine Abkürzung; die Stufen sparen Klicks, nicht Wissen.
- **B** Prognose zeigt Gewinn nur grob (Stufe 0: Vorzeichen und Größenordnung, höhere Stufen genauer).
- **C** Prognose bleibt genau, aber ein Preis außerhalb der Spanne zeigt keine Prognose.

## 5. Umsetzung (falls beschlossen, grob)

1. Konstanten und Projekte `mkt-1…5` in `src/model/constants.ts`, Wirkung `priceAnalysis` in der Forschungs-Auswertung
   (`src/lib/research.ts`).
2. Reine Funktion `priceRange(best, stage, seed, routeId, class)` (neu, mit Tests: eingeschlossen, nie Mitte, geschachtelt,
   stabil).
3. Planer: Marke `best` durch Bereich ersetzen; „Set best fares“ je nach Frage 2.
4. Balance-Skript: Verlust bei Mitte-Wahl je Stufe messen; Streuung von *ω* danach einstellen.
5. Tests: `npm test`, `npm run lint`.

## 6. Offene Fragen

1. **Prognose (Abschnitt 4):** A, B oder C?
2. **Knopf „Set best fares“:** ganz entfernen, erst auf Stufe 5 freischalten, oder auf der Mitte der Spanne belassen?
3. **„5 %-Rahmen“:** 5 % **Gesamtbreite** (±2,5 %) oder ±5 % (10 % breit)?
4. **Stufen:** 5 Stufen wie im Beispiel, oder weniger/mehr? Gilt die Stufe für alle Klassen gleich, oder gibt es je Kabinenklasse eine eigene Kette?
5. **Weitere Marken** (Marktpreis, Break-even) behalten? Sie verraten *B* teilweise (Marktpreis × SAT-Faktor).
