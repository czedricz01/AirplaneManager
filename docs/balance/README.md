# Balance-Phase

Stand: 01.12.2026. Der Neubau des Rechenmodells ist abgeschlossen (E144, Archiv in `docs/neubau/`).
Jetzt wird die **Balance** eingestellt: Zahlen und Stellschrauben im fertigen Modell, nicht mehr seine Form.

## Ziel

Das Spiel soll sich auf jeder Schwierigkeit so anfühlen, wie es gemeint ist (Soll-Bild in `STATUS.md`, Abschnitt 1).
Geändert werden vor allem Konstanten in `src/model/constants.ts` und das Verhalten der KI. Jede Änderung wird
**gemessen**, bevor und nachdem sie gemacht wird.

## Arbeitsweise

Wie im Neubau (`docs/neubau/README.md`):

- **Eine Sitzung = ein Paket.** Das Gedächtnis liegt im Repository (`STATUS.md`), nicht im Chat.
- **Nur lesen, was das Paket braucht.** Das Paket nennt seine Dateien.
- **Entscheidungen trifft der Mensch.** Claude schlägt vor (mit Empfehlung und Messung), der Mensch entscheidet.
- **Pro Paket ein Pull Request.**

Neu für die Balance:

- **Erst messen, dann ändern.** Jede Änderung an der Balance braucht eine Messung vorher und nachher mit demselben
  Werkzeug und denselben Einstellungen (`LANGLAEUFE.md`, Abschnitt 4).
- **Eine Stellschraube je Paket**, wenn möglich. Sonst ist nicht klar, was gewirkt hat.
- **Ergebnisse als Bericht** in `docs/balance/berichte/` (Namensregel in `LANGLAEUFE.md`, Abschnitt 4).

## Eine Sitzung starten

```
Mach das nächste Paket aus docs/balance/STATUS.md.
```

## Dateien

| Datei | Inhalt |
|---|---|
| `STATUS.md` | Soll-Bild, aktueller Stand der Messwerte, Pakete, offene Punkte, nächster Schritt |
| `LANGLAEUFE.md` | Alle Mess-Werkzeuge (Befehl, Dauer, Ausgabe), Verlauf aller bisherigen Messungen, Regeln für neue Läufe |
| `ENTSCHEIDUNGEN.md` | Entscheidungen und offene Fragen der Balance-Phase (Nummern laufen weiter: E145 ff., O117 ff.) |
| `berichte/` | Berichte der Balance-Pakete |
| `spielstaende/` | Zahlen aus echten Spielen des Menschen (CSV, mit Skript `scripts/spielstand-extrakt.ts`); Beschreibung in `spielstaende/README.md` |

Weiter gültig aus dem Neubau (nur lesen, wenn ein Paket sie nennt):

| Datei | Inhalt |
|---|---|
| `docs/neubau/SPEZIFIKATION.md` | Bedeutung und Formel jeder Größe; Prüfregeln B1–B8 des Balance-Skripts |
| `docs/neubau/ENTSCHEIDUNGEN.md` | Entscheidungen E1–E144, Fragen O1–O116 |
| `docs/neubau/BALANCE.md` | Funde 1–111 mit Bewertung, Aufbau des Balance-Skripts |
| `docs/neubau/balance/` | Alle Berichte und Spieltests bis 01.12.2026 (Verzeichnis in `LANGLAEUFE.md`, Abschnitt 3) |

Fund-Nummern laufen ebenfalls weiter (ab **Fund 112**); neue Funde stehen im Bericht des Pakets und kurz in `STATUS.md`.
