# Tasks

## 1. Dunkler Standard für den Editor

- [x] 1.1 In `frontend/src/index.css` die Regeln „MDX Editor White Background Customization“ umstellen: `.mdxeditor` mit Hintergrund `#111827`, Schrift `#ffffff`, Rahmen `2px solid #000`, Schatten `3px 3px 0 #000`; `.mdxeditor:focus-within` mit Rahmen `#facc15`. Prüfen: Im Dialog „Details:“ ist der Editor dunkel mit schwarzem Rahmen und wird beim Klicken gelb umrandet.
- [x] 1.2 Toolbar umstellen: Hintergrund `#1f2937`, Trennlinie `#374151`, Icons `#f3f4f6`, Hover-Icon `#facc15`, aktiver Button gelber Hintergrund mit Icon `#111827`. Prüfen: „Fett“ einschalten hebt den Button gelb hervor, Icons sind auf dunklem Grund erkennbar.
- [x] 1.3 Inhaltsregeln (Absätze, Überschriften, Listen, Zitate, Tabellen) auf `#ffffff` umstellen, Platzhalter auf `#9ca3af`, Links auf `#facc15`. Prüfen: Eingegebene Überschrift, Absatz und Listenpunkt sind weiß, leerer Editor zeigt grauen Platzhalter.
- [x] 1.4 Neuen e2e-Test `frontend/e2e/markdown-editor-dark.spec.ts` anlegen (API-Mocks wie in `presentation-panels.spec.ts`): Dialog zum Anlegen eines Agendapunkts öffnen und per `getComputedStyle` prüfen, dass Inhaltsfläche `rgb(17, 24, 39)`, Toolbar `rgb(31, 41, 55)` und eingegebener Text `rgb(255, 255, 255)` sind und der Rahmen bei Fokus `rgb(250, 204, 21)` wird. Prüfen: Test läuft grün.

## 2. Dunkle Popups

- [x] 2.1 `.mdxeditor-popup-container` und seine Eingabefelder dunkel gestalten (Hintergrund `#1f2937`, Eingaben `#111827`, Rahmen `#374151`, Schrift `#ffffff`), außerdem die Inhalte der Block-Typ-Auswahl und vorhandene Tooltips. Prüfen: Link-Dialog, Bild-einfügen-Dialog und Block-Typ-Liste einmal öffnen, alle sind dunkel mit weißer Schrift.
- [x] 2.2 e2e-Test aus 1.4 erweitern: Link-Dialog öffnen und prüfen, dass Popup-Hintergrund dunkel und Schrift weiß ist. Prüfen: Test läuft grün.

## 3. Lese-Ansichten absichern

- [x] 3.1 Regeln `.comic-panel-dark .mdxeditor …` vereinfachen (separate Weiß-Regel entfällt) und um `box-shadow: none` sowie neutralen Rahmen auch bei `:focus-within` ergänzen. Prüfen: Aufgeklappte Agenda-Karte und Präsentationsansicht zeigen die Beschreibung wie bisher transparent, ohne Rahmen und ohne Schatten.
- [x] 3.2 e2e-Test aus 1.4 erweitern: Aufgeklappte Karte mit Beschreibung prüfen (Editor-Hintergrund transparent, kein Rahmen, kein Schatten, Text weiß). Prüfen: Test läuft grün, außerdem `npx playwright test e2e/presentation-panels.spec.ts` bleibt grün.

## 4. Abschluss

- [x] 4.1 Kompletten e2e-Lauf in den Chromium-Profilen ausführen (`npx playwright test --project=chromium --project=mobile-chrome`). Die WebKit-Profile (mobile-safari, small-mobile) starten im Container nicht, weil System-Bibliotheken fehlen; sie laufen lokal bzw. in der CI. Prüfen: Keine neuen Fehler gegenüber `main` (einziger Ausfall ist der lastabhängige Performance-Test, der einzeln mit und ohne Änderung grün ist).
- [x] 4.2 Screenshots vom Dialog (leer und mit Text), vom offenen Link-Popup und von der aufgeklappten Karte auf Handy-Breite (390px) erstellen und sichten. Prüfen: Keine hellen Flächen oder schlecht lesbaren Elemente.

## Workflow follow-up

- Change nach Review mit `/opsx:archive` archivieren.
