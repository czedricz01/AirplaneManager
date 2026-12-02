# Echte Spielstände für die Balance

Hier liegen Zahlen aus **echten Spielen** des Menschen. Sie ergänzen die Skript-Läufe (`LANGLAEUFE.md`): Das Skript
spielt feste Strategien, hier steht, was ein Mensch wirklich gebaut und verdient hat – und wie die KI daneben abgeschnitten hat.

## Neuen Spielstand ablegen

Spielstand im Spiel exportieren (JSON), dann:

```bash
npx tsx scripts/spielstand-extrakt.ts <spielstand.json>
```

Das Skript legt `docs/balance/spielstaende/<name>-<jjjj-mm>/` an. Es ändert nichts am Spiel und rechnet nichts neu;
es liest nur, was im Spielstand steht. Der Spielstand selbst wird gepackt mitgelegt (`spielstand.json.gz`, rund 2 MB),
damit man später andere Zahlen herausziehen kann, ohne neu zu spielen.

## Dateien je Spielstand

| Datei | Inhalt |
|---|---|
| `meta.json` | Einstellungen (Schwierigkeit, KI-Anzahl, Start), Stand des Spielers (Kasse, Flotte, Rang, Forschung), Gewinn und Marge der letzten 12 Monate, Spieler gegen KI (Min/Median/Max, je Persönlichkeit), Forschung, Zufallsereignisse |
| `spieler-monate.csv` | Je Monat seit Start: Kasse, Gewinn, Erlös, Kosten, Fluggäste, Umsteiger, Flotte, Strecken, Marktanteil, Ruf, Moral, Flottenwert, alle Kostenposten |
| `spieler-strecken-monate.csv` | Je Monat und Strecke: Erlös, Kosten, Gewinn, Sitze, Fluggäste pro Woche, Umsteiger |
| `spieler-strecken.csv` | Strecken heute: Ziel, km, Flugzeug, Flüge je Woche, Preise, Eröffnung, Zahlen des letzten Monats |
| `spieler-flotte.csv` | Flugzeuge: Typ, Klasse, Sitze je Kabine, Alter, Zustand, Umbauten |
| `spieler-flughaefen.csv` | Verwaltete Flughäfen: Stufe, Slots, Stände, Schalter |
| `ki-gesellschaften.csv` | Je KI: Persönlichkeit, Stärke, Kasse, Flotte, Strecken, Gewinn und Marge der letzten 12 Monate |
| `ki-monate.csv` | Je KI und Monat (die letzten 12): Kasse, Gewinn, Erlös, Kosten, Fluggäste |
| `ki-strecken.csv` | Je KI-Strecke im letzten Monat: Erlös, Kosten, Gewinn, Auslastung, Preise |
| `spielstand.json.gz` | Der ganze Spielstand |

Geld in Dollar des jeweiligen Monats (nicht inflationsbereinigt). Monat `jjjj-mm`, Offset 0 = 1960-01.
Leere Zellen: Wert im Spielstand nicht vorhanden (z. B. Streckenzahl in alten KI-Berichten).

## Spielstände

| Ordner | Einstellung | Spielzeit | Anmerkung |
|---|---|---|---|
| `hart-neu-1989-05/` | Hard, 24 KI Hard, Start $100M, Start 1980-01, Hub BER | 112 Monate bis 1989-05 | 145 Strecken, 50 Flugzeuge; Spieler gewinnt 110 Monate in Folge |

### Erste Beobachtungen (nur Hinweise, keine Messung im Sinne von `LANGLAEUFE.md`)

`hart-neu-1989-05`, letzte 12 Monate:

- Spieler-Gewinn 823 Mio. $ bei 20 % Marge. KI-Gewinn: Median 765 Mio. $, Spanne 26 Mio.–1 261 Mio. $.
  Der Spieler liegt also etwa beim KI-Median (Faktor 1,08), nicht bei 25–50 % von Easy wie das Soll-Bild für Hard sagt –
  aber das Soll-Bild vergleicht mit Easy, hier gibt es keinen Easy-Lauf desselben Spielers.
- KI-Marge: Median 31 %, Maximum 37 %, Minimum 13 %. Das Soll-Bild (B7.10) nennt 10–30 %; der Median liegt knapp darüber.
- KI nach Persönlichkeit (Mittel Gewinn 12 Monate): `flag` 895 Mio., `boutique` 851 Mio., `optimizer` 680 Mio., `expansionist` 571 Mio.,
  `lcc` 410 Mio. (Faktor ~2,2 zwischen bester und schwächster Gruppe; Grenze B7.1 ist 2). Je Gruppe nur 2–10 KI, also unsicher.
