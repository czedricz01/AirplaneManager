# Paket Z10: Bedienung

Stand 01.12.2026. Auftrag: O112 = A (E135). Grundlage: Funde 106, 108–111 in `balance/Z26-browser-test.md`.

## Was geändert wurde

| Punkt | Änderung | Stelle |
|---|---|---|
| Hinweis beim Monatsabschluss | „Next month“ zeigt erst „Closing month…“, rechnet dann; Knopf gesperrt, Fehler werden gemeldet | `src/App.tsx` (`handleAdvanceMonth`), `src/components/SimulateControl.tsx` (`ClosingMonthOverlay`) |
| Abflug vorwählen | Gibt es genau ein Drehkreuz, setzt der Planer es einmal als Abflug (Knopf „CHG“ löscht es weiter) | `src/components/RoutePlannerView.tsx` (`onlyHubId`) |
| Hub-Suche | Suchfeld über der Karte, bis 8 Treffer, Klick wählt den Flughafen aus | `src/components/HubPickerModal.tsx` |
| Erklärtexte | Bericht: „Per route (without costs not tied to a route)“; „Set best fares“: Tooltip zum Unterschied zu „Auto adjust fares“; Ruf: „follows satisfaction“ mit Tooltip | `src/lib/modelReport.ts:177`, `RoutePlannerView.tsx`, `src/components/MyCompanyView.tsx` |
| Bildschirmleser | Namen für „+“/„−“ im Kaufdialog und die Slot-Knöpfe im Planer | `ConfigurePurchaseView.tsx`, `RoutePlannerView.tsx` (`InfaRowSmall`) |

## Nicht geändert

Planer „All your routes“ (Fund 108 a) hat schon einen Tooltip. Der Normal Mode schlägt weiter den ersten erlaubten
Flughafen vor. Zeitung nach jedem Monat und die Rechenzeit selbst bleiben (Einstellung bzw. kein Umbau).

## Prüfung

Tests 1 352 grün, Lint ohne Fehler. Nicht im Browser geprüft; neue Tests gibt es nicht (nur Oberfläche).
Ein Mensch sollte den Wortlaut der Texte lesen.
