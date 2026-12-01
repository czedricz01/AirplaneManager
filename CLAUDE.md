# Hinweise für Claude

## Laufendes Projekt: Balance

Der Neubau des Rechenmodells ist abgeschlossen (E144; Archiv in `docs/neubau/`).
Jetzt wird die Balance eingestellt: Konstanten und KI-Verhalten im fertigen Modell, immer mit Messung.

**Vor jeder Arbeit daran:**

1. `docs/balance/STATUS.md` lesen: Soll-Bild, aktuelle Messwerte, welches Paket ist dran?
2. `docs/balance/LANGLAEUFE.md` lesen, wenn gemessen wird (Werkzeuge, Dauer, Regeln für Vorher/Nachher).
3. `docs/balance/README.md` nur lesen, wenn die Arbeitsweise unklar ist.
4. Nur die Dateien lesen, die das Paket nennt. Nicht das ganze Projekt. `docs/neubau/` nur zum Nachschlagen
   (Spezifikation, frühere Entscheidungen und Funde).

**Am Ende jeder Sitzung:**

1. Ergebnis als Bericht in `docs/balance/berichte/` schreiben (nicht nur in den Chat).
2. Jede Messung in `docs/balance/LANGLAEUFE.md`, Abschnitt 3, eintragen; Messwerte in `STATUS.md`, Abschnitt 2.
3. `docs/balance/STATUS.md` aktualisieren: Paket-Status, Ergebnis in einem Satz, offene Fragen, nächstes Paket.
4. Neue Entscheidungen und Fragen in `docs/balance/ENTSCHEIDUNGEN.md` eintragen (Nummern laufen weiter).
5. Committen, pushen, Pull Request.
6. Die letzte Antwort an den Menschen endet mit einer kurzen Anleitung für den nächsten Schritt:
   - was jetzt zu tun ist (z. B. Pull Request mergen, offene Fragen beantworten),
   - welches Paket als Nächstes kommt und worum es geht (ein Satz),
   - der Prompt für die neue Sitzung in einem eigenen Codeblock, zum Kopieren, z. B.
     ```
     Mach das nächste Paket aus docs/balance/STATUS.md.
     ```
   Wartet das nächste Paket auf eine Entscheidung, stattdessen die Fragen nennen
   und einen Prompt geben, mit dem der Mensch sie beantworten kann.

## Allgemein

- Antworten und Dokumente auf Deutsch, einfach erklärt. Oberflächentexte im Spiel bleiben Englisch.
- Code-Stellen immer als `datei:zeile` angeben.
- Prüfen vor dem Commit: `npm test` und `npm run lint`.
- Lange Läufe (Balance-Langlauf, Spieltest-Matrix) im Hintergrund starten, nicht im Vordergrund warten.
- Ältere Analysen: `ANALYSE.md`, `SAT-ANALYSE.md`, `docs/CODE_REVIEW.md`. Sie beschreiben
  teilweise einen veralteten Stand; im Zweifel gilt der Code.
