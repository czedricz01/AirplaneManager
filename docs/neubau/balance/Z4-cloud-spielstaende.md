# Spielstände in der Cloud (Zusatzpaket 4, E128; Fund 100–104)

Frage: Kommt ein Spielstand, der über Supabase gespeichert wird, unverändert zurück? Was passiert bei großen
Spielständen, ohne Netz, ohne gültige Anmeldung, mit zwei Geräten und mit alten Spielstand-Versionen? Kann ein
Spieler fremde Spielstände lesen oder schreiben?

## 1. Kurz

- **Rundweg stimmt.** Ein echter Spielstand (1 Jahr, 24 KI) kommt aus der nachgebauten Cloud genau so zurück, wie er
  gespeichert wurde, auch nach `loadSave`. Er enthält nur reines JSON (keine `NaN`, keine Lücken in Listen).
- **Zeilen-Rechte (RLS) stimmen.** Im echten Projekt geprüft (nur lesend): Ein fremder Nutzer und ein nicht
  angemeldeter Aufruf sehen **0** Zeilen, der Besitzer seine eigenen. Die Regeln in der Datenbank sind genau die aus
  `supabase/schema.sql`.
- **Ein echter Fehler behoben (Fund 101):** Beim Laden gewann die Kopie im Browser, wenn die **Uhr des Geräts** vorging,
  auch wenn die Cloud-Kopie neuer war. Zusammen mit vollem Browser-Speicher lud das Spiel dann einen alten Stand.
- **Hängende Anfragen behoben (Fund 103):** supabase-js wartete ohne Netz-Antwort unbegrenzt; jetzt bricht eine Anfrage
  nach 60 s ab und gilt als „offline“.
- **Groß (Fund 100):** Ein Spiel mit 24 KI ist nach 10 Jahren **5,7 MB**, nach 30 Jahren **8,8 MB** groß und wächst
  weiter. Für Supabase kein Problem, aber die lokale Kopie im Browser (Grenze etwa 5 MB je Seite) passt dann nicht
  mehr. Offline speichern geht dann gar nicht.
- **Offen zur Entscheidung:** zwei Geräte gleichzeitig online (Fund 102), Kleinigkeiten am Schema (Fund 104).

## 2. Wie geprüft

| Was | Wie |
|---|---|
| Code gelesen | `src/lib/cloudSaves.ts` (Speichern, Laden, Liste, Abgleich), `src/lib/saveLoad.ts` (Version, Prüfung), `src/lib/supabase.ts`, `src/App.tsx:1197` (Inhalt des Spielstands), `src/App.tsx:1426` (Laden), `supabase/schema.sql` |
| Automatische Tests | neu: `src/lib/cloudSaves.cloud.test.ts`, 14 Tests mit einem **nachgebauten Supabase** (siehe unten) |
| Größe | Spieltest ohne Browser (`src/balance/playtest.ts`): freies Spiel ab 1960, FRA, **24 KI auf Hard**, Strategie wie „ryanair-pack“ mit bis zu 4 Käufen je Monat, 30 Jahre. Jedes Jahresende den Spielstand wie in `src/App.tsx:1197` gebaut und gemessen |
| Echte Datenbank | Supabase-Werkzeuge, **nur lesend**: Projekt „AMN1“ (eu-west-1, Postgres 17) – Tabellen, Spalten, Regeln, Trigger, Rechte, Zeitlimits, Größe der vorhandenen 3 Spielstände, Prüf-Hinweise (Advisors). RLS-Probe als fremder Nutzer, als `anon` und als Besitzer, je in einer `begin read only`-Transaktion nur mit `select` |

**Der Nachbau** (`src/lib/cloudSaves.cloud.test.ts:30` bis `:232`) verhält sich wie die echte Tabelle, soweit der Code
es merken kann: eine Zeile je (Nutzer, Slot); `updated_at` beim Überschreiben = Server-Uhr (Trigger), beim ersten
Einfügen = gesendeter Wert; die Nutzdaten werden als JSON-Text mit **sortierten Schlüsseln** gespeichert (jsonb merkt
sich keine Reihenfolge); RLS lässt nur die eigenen Zeilen sehen und schreiben; ohne Netz und mit abgelaufener Sitzung
kommt `{ error }` zurück, ohne Ausnahme – wie bei supabase-js. Der Browser-Speicher hat eine Grenze in Zeichen wie
ein echter. Jedes Gerät hat eine eigene Uhr, die vor der Server-Uhr gehen kann. Damit der Nachbau eingesetzt werden
kann, gibt es `setSaveClientForTests` (`src/lib/cloudSaves.ts:112`); das Spiel selbst nutzt immer den echten Client.

## 3. Ergebnis je Punkt

### 3.1 Rundweg (speichern → laden → gleicher Stand) – in Ordnung

- Test „round trip“: echter Stand nach 1 Jahr mit 24 KI (gut 1 MB), auf Gerät A gespeichert, auf Gerät B mit leerem
  Browser geladen, `loadSave` angewandt: gleich dem Original nach `loadSave`. Schlüssel-Reihenfolge spielt keine Rolle.
- Der Stand enthält keine Werte, die JSON verliert: keine `NaN`/`Infinity` (`findNonFinite`), kein `undefined` in
  Listen, keine `Map`/`Set`/`Date`. Fehlende Eigenschaften (`undefined`) fallen weg und lesen sich wieder als
  `undefined` – gleichbedeutend.
- Im Langlauf (30 Jahre) war `loadSave` zweimal hintereinander jedes Jahr **stabil** (gleiches Ergebnis).
- Zahlen: jsonb speichert Zahlen als `numeric` mit allen Ziffern; JavaScript liest daraus dieselbe Zahl zurück.

### 3.2 Große Spielstände – siehe Fund 100

Gemessen (Bytes JSON, wie es hochgeladen wird):

| Spieljahr | Größe | Flugzeuge / Strecken Spieler | größte Teile |
|---|---|---|---|
| 1961 (1 J.) | 1,26 MB | 27 / 48 | KI (`rivals`) 0,8 MB |
| 1963 (3 J.) | 2,31 MB | 48 / 94 | KI 1,25 MB, Berichte Spieler 0,43 MB |
| 1970 (10 J.) | 5,67 MB | 47 / 97 | KI 2,65 MB, Berichte Spieler 1,95 MB |
| 1973 (13 J.) | 6,39 MB | 47 / 97 | KI 3,04 MB, Berichte 2,18 MB |
| 1975 (15 J.) | 4,36 MB | 2 / 2 (Strategie hatte fast alles verkauft) | Berichte 2,05 MB, KI 1,70 MB |
| 1980 (20 J.) | 4,09 MB | 38 / 76 | Berichte 1,74 MB, KI 1,60 MB |
| 1985 (25 J.) | 6,01 MB | 54 / 111 | KI 2,89 MB, Berichte 1,97 MB |
| 1990 (30 J.) | **8,77 MB** | 58 / 122 | KI 4,61 MB, Berichte 2,51 MB, alte KI-Ansicht (`aiAirlines`) 1,06 MB |

Gepackt (gzip) wird der Stand von 1990 1,73 MB groß (ein Fünftel).

Warum so groß: Jeder Monatsbericht des Spielers enthält die Zahlen **jeder Strecke** (bei ~100 Strecken etwa 17 KB),
und es werden 120 Monate aufgehoben (`REPORT_HISTORY_MONTHS`, `src/model/constants.ts:2808`). Bei der KI sind es
ihre Monatsberichte (`rivals[].company.reports`, je KI 12 Monate) und ihre Flotten: 1990 haben die 24 KI zusammen
1 698 Flugzeuge, ihre Berichte allein sind 2,4 MB. Die Berichte des Spielers sind nach 10 Jahren voll; danach wächst
der Stand mit den Netzen von Spieler und KI weiter – nach 30 Jahren noch etwa 0,5 MB je Jahr. Nach 40 Jahren oder
mit einem Spieler-Netz von 300 Strecken sind **10–15 MB** zu erwarten (nicht gemessen).

Vergleich mit den Grenzen:

| Grenze | Wert | Reicht? |
|---|---|---|
| Postgres jsonb, ein Wert | etwa 255 MB | ja, weit |
| Speicherplatz in der Datenbank | Postgres packt große Werte (TOAST): echte Spielstände 2,86 MB → 0,99 MB, 1,05 MB → 0,34 MB, also etwa **ein Drittel** | ja; ein Stand von 8,8 MB belegt etwa 3 MB, ein Spiel mit 4 Slots (1 manuell, 3 automatisch) etwa 12 MB – im Free-Tarif (500 MB) Platz für etwa 40 lange Spiele |
| Zeitlimit je Anfrage | `authenticated`: **8 s** (`statement_timeout`, gemessen) – zählt nur die Arbeit in der Datenbank, nicht das Hochladen | ja, ein 9-MB-Einfügen braucht im Server weit unter 1 s (nicht echt gemessen) |
| Größe einer Anfrage an die REST-Schnittstelle | in der Supabase-Doku **keine** Grenze gefunden | nur mit echten Zugangsdaten prüfbar (Abschnitt 5) |
| Browser-Speicher (`localStorage`) | etwa **5 MB je Seite** in Chrome, Firefox, Safari – für alles zusammen | **nein**, siehe Fund 100 |

Die vorhandenen 3 Spielstände im echten Projekt sind zusammen schon 4,36 MB JSON (einer 2,86 MB nach 134 Monaten mit
6 KI).

### 3.3 Fehlerfälle

| Fall | Verhalten | Test |
|---|---|---|
| **Offline** | Speichern landet im Browser, als „Upload ausstehend“ markiert; Liste und Laden nehmen die lokale Kopie; sobald der Server antwortet, lädt `syncPending` hoch (`src/App.tsx:879`) | „offline: …“ |
| Offline **und** Browser voll | Speichern schlägt mit Meldung fehl (`src/lib/cloudSaves.ts:237`), statt Erfolg vorzutäuschen | „offline with a full browser storage …“ |
| **Abgelaufene Sitzung** (401 „JWT expired“) | wie offline: lokal behalten, nach neuer Anmeldung hochgeladen | „an expired session …“ |
| **Ohne gültige Sitzung** (nur anon-Schlüssel) | die Datenbank lehnt das Schreiben ab (RLS, 42501) → lokal behalten; eine leere Cloud-Liste löscht die lokalen Einträge **nicht** | „without a valid session …“ |
| **Nicht angemeldet / ohne Supabase** | nur der Browser wird benutzt | „not signed in at all …“ |
| **Hängende Verbindung** | vorher: Speichern, Laden und Liste warteten unbegrenzt – jetzt Abbruch nach 60 s, dann wie offline (Fund 103) | – (echter Client nötig) |
| Löschen ohne Netz | wird gemeldet (`src/App.tsx:1637`), der Slot kommt mit der nächsten Liste zurück | „a failed cloud delete …“ |

### 3.4 Zwei Geräte

- **Ein Gerät offline, das andere online** (Laptop spielt offline weiter, Handy speichert denselben Slot online): Beim
  Abgleich erkennt `syncPending` den Konflikt über die **Server-Zeit** (`src/lib/cloudSaves.ts:337`) und legt den
  Offline-Stand als eigenen Slot „… (offline copy)“ ab. **Nichts geht verloren.** Test „two devices: …“.
- **Beide online gleichzeitig:** Der spätere Speichervorgang überschreibt den früheren ohne Warnung (Fund 102).
- **Uhr eines Geräts geht vor:** vorher Fehler, jetzt behoben (Fund 101).

### 3.5 Alte Spielstand-Versionen – in Ordnung (nach E75)

`loadSave` lehnt ältere Versionen mit `OutdatedSaveError` ab (`src/lib/saveLoad.ts:315`); `App.tsx` löscht den Slot
dann hier **und in der Cloud** (`src/App.tsx:1444`). Neuere Versionen (z. B. ein Gerät mit noch altem Spiel im Cache
lädt einen neuen Stand) werden abgelehnt, aber **nicht** gelöscht (`src/lib/saveLoad.ts:316`). Test „a save of an
older version comes back from the cloud …“. Alle 3 Stände im echten Projekt haben die aktuelle Version 9.

Hinweis: Ein Gerät mit dem neuen Spiel löscht beim Laden einen Stand, den ein Gerät mit altem Spiel (aus dem Cache)
gerade geschrieben hat. Das ist so gewollt (E75), sollte aber bekannt sein.

### 3.6 Zeilen-Rechte (RLS) – in Ordnung

Im echten Projekt (nur lesend):

- RLS ist auf `profiles`, `saves`, `configs` eingeschaltet; die 11 Regeln sind genau die aus `supabase/schema.sql:99`
  bis `:162`, alle mit `auth.uid() = user_id` (bzw. `= id`).
- Probe mit `select`: fremder Nutzer **0** Spielstände, 0 Konfigurationen, 0 Profile; `anon` ebenso **0**; der
  Besitzer sieht seine 3 Spielstände und 41 Konfigurationen.
- Schreiben wurde nicht echt probiert (keine Daten schreiben). Die Regeln für `insert` und `update` prüfen aber den
  **neuen** Wert (`with check (auth.uid() = user_id)`): Einen Spielstand unter fremder Nutzer-ID anzulegen oder einen
  eigenen auf einen anderen Nutzer umzuhängen, lehnt die Datenbank ab. `delete` und `update` sehen nur eigene Zeilen.
- Im Code: Jede Anfrage filtert nach der eigenen Nutzer-ID bzw. schreibt sie mit (Test „every request names the
  signed-in player …“). Das ist zusätzlich; geschützt wird durch RLS.
- `anon` und `authenticated` haben die üblichen Supabase-Tabellenrechte (auch `TRUNCATE`); über die REST-Schnittstelle
  ist `TRUNCATE` nicht erreichbar. Kein Handlungsbedarf.

## 4. Funde

- **Fund 100 – Lange Spiele passen nicht in den Browser-Speicher → Entscheidung nötig.** Jeder Spielstand wird
  zusätzlich ganz im `localStorage` gespiegelt (`src/lib/cloudSaves.ts:233`), auch jede der 3 automatischen
  Sicherungen. Der Browser erlaubt etwa 5 MB für die ganze Seite. Schon zwei Stände von 2,3 MB (3 Spieljahre mit 24
  KI) füllen ihn; ab etwa 9 Spieljahren passt nicht einmal einer. Folgen:
  1. **Offline speichern geht dann nicht mehr** – das Spiel meldet „storage is full“ (richtig, aber der Rückfall ist weg).
  2. Online geht nichts verloren: die Cloud nimmt den Stand, der Spiegel fehlt nur (Test „a save larger than the browser
     storage …“). Seit Fund 101 bleibt auch kein veralteter Spiegel zurück.
  3. Der volle Speicher trifft auch andere Schlüssel der Seite (Einstellungen, Szenario-Sterne, die Anmelde-Sitzung von
     supabase-js unter `neo-airlines-auth`). Ob supabase-js eine nicht speicherbare Sitzung verkraftet, ist nicht geprüft
     (Abschnitt 5).
  4. Jede automatische Sicherung lädt den ganzen Stand hoch (bei monatlicher Sicherung 4–9 MB je Spielmonat).
  Vorschläge (Entscheidung): (a) im Browser nur Stände spiegeln, die noch nicht hochgeladen sind; (b) Spiegel gepackt
  speichern (gzip mit `CompressionStream`: 2,31 MB → 0,46 MB, 8,77 MB → 1,73 MB, also ein Fünftel) oder in IndexedDB (viel mehr Platz);
  (c) den Spielstand verkleinern: alte Monatsberichte ohne Zahlen je Strecke aufheben, KI-Berichte kürzer, die alte
  KI-Ansicht `aiAirlines` (1 MB, wird aus `rivals` gebaut) nicht mitspeichern – falls sie beim Laden neu gebaut werden kann (nicht geprüft).
  (c) ändert, was der Spieler in den Berichten sieht.

- **Fund 101 – Gerät mit vorgehender Uhr lud alte Kopie → behoben.** `readSave` gab die lokale Kopie zurück, wenn ihre
  Zeit (Uhr des **Geräts**) später war als `updated_at` (Uhr des **Servers**). Geht die Geräte-Uhr vor, gewann so eine
  veraltete Kopie: (1) Ein Stand vom anderen Gerät wurde nicht geladen. (2) Schlimmer: Passte ein neuer Stand nicht mehr
  in den Browser, blieb der Spiegel des **vorigen** Stands liegen, der Eintrag bekam aber die neue Zeit – beim nächsten
  Laden kam der alte Stand zurück, und die nächste Sicherung hätte den neuen in der Cloud überschrieben. Behoben:
  - `src/lib/cloudSaves.ts:203`: Die Cloud-Kopie gewinnt immer, außer über einen lokalen Stand, der noch nicht
    hochgeladen ist.
  - `src/lib/cloudSaves.ts:161`: In der Liste gewinnt ein lokaler Eintrag nur, wenn er noch nicht hochgeladen ist;
    sonst gilt der Cloud-Eintrag mit seiner Server-Zeit (wichtig für die Konflikt-Erkennung). Ein Eintrag, der in der
    Cloud-Liste fehlt, bleibt wie bisher (eine leere Antwort ist kein Beweis für Löschen, z. B. ohne gültige Sitzung).
  - `src/lib/cloudSaves.ts:266` und `:209`: Passt der Spiegel nicht mehr, wird der alte Spiegel entfernt statt
    liegen gelassen.
  Beide Tests „Fund 101: …“ schlagen mit dem alten Code fehl und laufen mit dem neuen.

- **Fund 102 – Zwei Geräte gleichzeitig online: der Spätere gewinnt ohne Warnung → Entscheidung nötig.** `writeSave`
  schreibt ohne Prüfung, ob die Cloud-Kopie sich seit dem Laden geändert hat (`src/lib/cloudSaves.ts:245`). Spielt
  jemand denselben Slot auf Laptop und Handy, überschreibt das zuletzt speichernde Gerät den Fortschritt des anderen
  (Test „Fund 102: …“ zeigt das heutige Verhalten). Die automatische Sicherung macht das wahrscheinlicher, weil sie
  ohne Zutun speichert. Vorschlag: beim Überschreiben mitschicken, welche Server-Zeit das Gerät kennt
  (`cloudTime`), und nur schreiben, wenn sie noch stimmt (`update … where updated_at = …`); sonst wie beim
  Offline-Konflikt eine Kopie „… (other device)“ anlegen. Mittelgroß, braucht eine eigene Sitzung.

- **Fund 103 – Anfragen ohne Zeitgrenze → behoben.** supabase-js wartet ohne eigene Einstellung unbegrenzt
  (Option `db.timeout` ist standardmäßig aus). Bei stehender Verbindung (WLAN-Anmeldeseite, Funkloch) hingen
  Speichern, Laden und die Spielstand-Liste ohne Meldung; „Save and exit“ blieb auf „Saving…“. Jetzt
  `db: { timeout: 60_000 }` (`src/lib/supabase.ts:72`): Nach 60 s kommt ein Fehler zurück, den der Code wie „offline“
  behandelt (lokal behalten, später hochladen). 60 s, weil ein großer Stand auf langsamer Leitung lange braucht. Rest:
  Wird eine Anfrage abgebrochen, nachdem der Server schon geschrieben hat, legt der spätere Abgleich eine überflüssige
  „offline copy“ an – nichts geht verloren. Nicht abgedeckt: ein hängendes Erneuern der Anmeldung (auth), das vor jeder
  Anfrage läuft.

- **Fund 104 – Kleinigkeiten am Schema → Info / Entscheidung.**
  1. `updated_at` kommt beim **ersten** Speichern eines Slots von der Uhr des Geräts (der Trigger läuft nur bei
     `update`, `supabase/schema.sql:79`; der Code schickt die Zeit mit, `src/lib/cloudSaves.ts:246`). Die Liste zeigt
     dann bis zum nächsten Überschreiben die Geräte-Zeit. Vorschlag: Trigger auf `before insert or update`; muss jemand
     im Supabase-SQL-Editor ausführen.
  2. Prüf-Hinweise im echten Projekt: alle 11 Regeln rufen `auth.uid()` je Zeile auf statt einmal
     (`(select auth.uid())` wäre schneller, erst bei vielen Zeilen spürbar); Index `saves_user_updated_idx` bisher
     ungenutzt (bei 3 Zeilen normal); Schutz vor bekannten, geleakten Passwörtern ist aus (Auth-Einstellung).
  3. `profiles` hat eine Zeile je Nutzer – passt.

## 5. Nur mit echten Zugangsdaten oder einem Menschen prüfbar

- **Echter Rundweg über das Netz** mit einem großen Stand (9–15 MB): Nimmt die REST-Schnittstelle von Supabase eine so
  große Anfrage an? Wie lange dauert Speichern/Laden auf einer langsamen Leitung? Reichen 60 s (Fund 103)?
- **Schreib-Probe der Rechte** mit zwei echten Konten (Spielstand unter fremder ID anlegen, fremden überschreiben,
  fremden löschen) – nach den Regeln muss alles abgelehnt werden.
- **Abgelaufene Sitzung im Browser:** Was passiert mitten im Spiel, wenn das Erneuern der Anmeldung scheitert? Das
  Spiel springt dann auf die Anmeldeseite (`src/App.tsx:764`); ob der ungespeicherte Fortschritt danach noch da ist,
  muss ein Mensch ausprobieren.
- **Voller Browser-Speicher:** Verträgt supabase-js, dass es seine Sitzung nicht mehr speichern kann (Fund 100, 3.)?
- **Zwei echte Geräte** mit verschieden gestellten Uhren (Fund 101 im echten Browser nachprüfen).
- Ein echter Offline-Test im Browser (Entwicklerwerkzeuge → Network → Offline) für Speichern, Liste, Laden, Wieder-online.

## 6. Geänderte Dateien

- `src/lib/cloudSaves.ts` – Fund 101 (Laden, Liste, veralteter Spiegel); `setSaveClientForTests` für die Tests.
- `src/lib/supabase.ts` – Fund 103 (Zeitgrenze 60 s).
- `src/lib/cloudSaves.cloud.test.ts` – neu, 14 Tests mit nachgebautem Supabase.
- Messskript für die Größe lag nur im Arbeitsordner (nicht eingecheckt); es baut den Stand wie `src/App.tsx:1197` aus
  `play(...)` (`src/balance/playtest.ts:405`) und misst `JSON.stringify` je Jahresende.
