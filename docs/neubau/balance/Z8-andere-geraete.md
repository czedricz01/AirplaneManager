# Z8 – Zwei Geräte speichern gleichzeitig (O110 = A, E133, Fund 102)

## 1. Das Problem

Wer denselben Spielstand auf Laptop und Handy spielt, überschrieb mit dem späteren Speichern ohne Warnung den
Fortschritt des anderen Geräts. Die automatische Sicherung machte das wahrscheinlicher.

## 2. Die Lösung in einfachen Worten

Jedes Gerät merkt sich die **Server-Zeit** des Standes, den es zuletzt geladen oder gespeichert hat (`cloudTime`).
Vor dem Speichern fragt es den Server nach der aktuellen Zeit dieses Slots:

- gleich → normal speichern.
- anders → ein anderes Gerät war dazwischen. Der eigene Stand wird als neuer Slot **„Name (other device)“**
  gespeichert, der Original-Slot behält das Spiel des anderen Geräts. Nichts geht verloren.

Das laufende Spiel macht in der Kopie weiter (sonst würde die nächste Sicherung doch wieder das Original treffen).
Der Spieler bekommt eine Meldung.

Fälle ohne Konflikt: Gerät kennt keine Server-Zeit (nie geladen/gelistet), Slot wurde woanders gelöscht (wird neu
angelegt), Server nicht erreichbar (wie bisher: lokal merken, später hochladen, dort greift der Offline-Abgleich).
Schlägt nur das Hochladen der Kopie fehl, wird **nie** normal überschrieben; der Stand bleibt „pending“.

## 3. Geänderte Stellen

- `src/lib/cloudSaves.ts`: `writeSave` (Prüfung und Kopie, `WriteResult.conflict`), `readSave` (setzt `cloudTime` beim Laden).
- `src/App.tsx` (`handleSaveGame`): macht in der Kopie weiter und zeigt die Meldung.
- `src/lib/cloudSaves.cloud.test.ts`: Test „Fund 102“ umgeschrieben, 4 neue Tests (gleiches Gerät, unbekannte Zeit,
  gelöschter Slot, Kopie scheitert).

## 4. Grenzen

- **Lesen, dann schreiben**, nicht atomar: Zwei Speicherungen im selben Augenblick (wenige ms) könnten beide durchgehen.
  Atomar (`update … where updated_at = …`) ging nicht sauber, weil Postgres Mikrosekunden speichert und JavaScript
  nur Millisekunden. Das würde ein Schema-Eingriff (Z11) lösen.
- Nur mit nachgebautem Supabase geprüft, nicht mit zwei echten Geräten.
- Die Meldung im Browser wurde nicht angesehen (Text nur im Code).

Tests: 1 352 grün (5 neu bzw. umgeschrieben), Lint ohne Fehler.
