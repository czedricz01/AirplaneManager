# Status der Balance

Stand: 01.12.2026 · **Balance-Phase begonnen** (E144). Neubau abgeschlossen, Archiv in `docs/neubau/`. Noch kein
Balance-Paket bearbeitet. Nächstes Paket: **B1** (Referenzmessung).
02.12.2026: Flugzeugklassen neu geschnitten (E146, `berichte/2026-12-02-flugzeugklassen.md`); B1 muss das mitmessen.

## 1. Soll-Bild

Aus den Entscheidungen des Neubaus (Nummern in `docs/neubau/ENTSCHEIDUNGEN.md`):

| Bereich | Ziel | Quelle |
|---|---|---|
| Easy | Fast jede Strecke zu einem beliebten Ziel verdient Geld. | Spieltest-Auftrag 27.11., E94 |
| Normal | Mit schlechten Entscheidungen kann man pleitegehen. | Spieltest-Auftrag 27.11. |
| Hard | Ergebnis guter Strategien etwa **25–50 %** von Easy; mit jeder guten Strategie klar gewinnbar (keine Pleite, im Plus). | E125 (vorher E94, E106) |
| Strategien | Mehrere Wege tragen (Luxus, LCC, Optimierer, vorsichtig). | Spieltest-Auftrag 27.11. |
| Hohe Gewinne | Ab einer freien Marge wächst der Gewinn langsamer (Gewinnabgabe); Verluste nicht stärker. | E137, E139 |
| KI | Jede Persönlichkeit ähnlich erfolgreich (B7.1, Faktor 2); Stärke Easy < Normal < Hard (B7.8); Marge 10–30 % (B7.10). | E45, E111 |
| Rechenzeit | Monatsabschluss mit 24 Hard-KI höchstens etwa 3 s. | E126 |

## 2. Aktuelle Messwerte (Referenz)

| Größe | Wert | Gemessen | Gilt noch? |
|---|---|---|---|
| Prüfregeln Balance-Bericht | 21 ok · 0 Abweichung · 33 Info | O106, 30.11. | **unsicher:** vor Z12 (Gewinnabgabe, KI-Zweitstrecken) |
| B7.1 ähnlicher Erfolg | Faktor 1,45 nach 20, **1,96** nach 40 Jahren (Grenze 2) | O106 | unsicher (Z12) |
| B7.8 KI-Stärke | Easy 1 626 < Normal 2 992 < Hard 4 483 Mio. $ | O106 | unsicher (Z12) |
| B7.10 KI-Marge | 26 % | O106 | unsicher (Z12) |
| Hard ÷ Easy, Ergebnis | Mittel **29 %**: 1995 optimierer 19, vorsichtig-pack 35, luxus 22, lcc-best-pack 31; 1970 optimierer **11**, luxus 53 % | Z12/O114, 30.11. | ja |
| Hard ÷ Easy, Firmenwert | Mittel 32 % (24–42 %) | Z12/O114 | ja |
| Hard, Pleiten | keine in 36 Spielen; alle guten Strategien im Plus | Z12/O114 | ja |
| 2025 Hard ÷ Easy | 50–60 % (über dem Band) | O106 | vor Z12 |
| Rechenzeit 24 Hard-KI | Skript bis 1989 ≤ 2,3 s, Browser 1990 2,6 s je Monat; seit Z12 +13–30 % | R1, Z26, Z12 | Browser nach Z12 nicht gemessen |

Einzelheiten und alle früheren Messungen: `LANGLAEUFE.md`, Abschnitt 3.

## 3. Pakete

| Nr. | Paket | Dateien | Status |
|---|---|---|---|
| B1 | **Referenzmessung nach Z12:** Balance-Langlauf (W2) und volle Spieltest-Matrix (W3) auf dem heutigen Stand; Abschnitt 2 erneuern; Abweichungen als Fragen | `LANGLAEUFE.md`, `src/balance/`, `scripts/` | offen |
| B2 | Auswertung B1: Stellschrauben vorschlagen (z. B. 1970 optimierer Hard 11 %, 2025 über dem Band, B7.1 nahe 2) | Bericht B1 | wartet auf B1 |

Weitere Pakete legt der Mensch nach B1/B2 fest.

## 4. Übernommen aus dem Neubau (offen, nicht Balance)

| Punkt | Inhalt | Quelle |
|---|---|---|
| Z11 | Supabase-SQL: Claude liefert `supabase/schema.sql` (Trigger `before insert or update`, `(select auth.uid())`), ein Mensch führt es aus und schaltet den Passwort-Schutz ein. | O113 = A, E136 |
| Preis-Analyse | Konzept entschieden, nicht umgesetzt: Preisspanne statt genauem besten Preis, Forschungs-Kette „Market Analysis“. **Ändert die Balance** (Spieler kennt den besten Preis nicht mehr genau) → mit Messung umsetzen. | `docs/konzepte/preis-analyse.md`, E137 (zweiter Eintrag) |
| Planer-Hauptzahl | `SPEZIFIKATION.md` 4.12 nennt sie „mit Umsteigern“, `plannerState` rechnet ohne. Text oder Code angleichen. | `docs/neubau/STATUS.md`, 29.11. (a) |
| KI mit Netz-Preis | Soll die KI (7.6) oder eine Test-Strategie den Netz-Preis (`networkPricer`) nutzen? Ändert die Balance. | `docs/neubau/STATUS.md`, 29.11. (b) |
| Große Netze im Browser | Rechenzeit „Auto adjust fares“ mit über 100 Strecken im Browser messen. | `docs/neubau/STATUS.md`, 29.11. (c) |
| Mensch | Spielgefühl im Browser; Cloud mit echten Konten und zwei Geräten; Wortlaut der Z10-Texte. | Z4, Z8, Z10, Z26 |
| Nummern | `E137` ist in `docs/neubau/ENTSCHEIDUNGEN.md` zweimal vergeben (Gewinnabgabe und Preis-Analyse). Nicht umnummeriert, weil viele Stellen darauf zeigen; Preis-Analyse heißt hier „E137 (zweiter Eintrag)“. | Fund beim Abschluss |

## 5. Nächster Schritt

Paket B1: Referenzmessung. Dauer etwa 1–2 Stunden Rechenzeit (W2 30–90 min, W3 25–35 min; beide im Hintergrund).
