# Proposal

## Why

FlashAgenda ist heute fest deutsch: Alle Texte stehen direkt im Code, ohne Übersetzungssystem. Englischsprachige Teilnehmer können die App nicht in ihrer Sprache nutzen. Stufe 1 (`german-editor-texts`) hat die Editor-Texte bereits zentral gebündelt; jetzt soll die ganze Oberfläche zwischen Deutsch und Englisch umschaltbar werden.

## What Changes

- Die Oberfläche gibt es auf Deutsch und Englisch. Beim ersten Öffnen gilt die Browsersprache (Deutsch bei deutschem Browser, sonst Englisch); danach merkt sich das Gerät die Wahl.
- Neuer Umschalter `DE | EN` rechts in der Titelzeile: auf der Agenda-Seite neben dem Agenda-Titel, auf der Startseite neben „FlashAgenda“. Nicht in der schwarzen Aktionsleiste.
- Alle festen Texte der Oberfläche werden in Wörterbücher (de, en) ausgelagert, einschließlich Admin-Seite, Erfolge, Benachrichtigungen, Kalender-Export und Teilen-Texten.
- Editor-Texte, PrimeReact-Komponenten (z. B. Kalender) und Datumsformate folgen der gewählten Sprache.
- Das Backend liefert bei Fehlern zusätzlich zur bisherigen `message` einen festen Code (`code`); das Frontend zeigt den übersetzten Text zum Code. Die Erweiterung ist abwärtskompatibel. Namen und Beschreibungen von Erfolgen übersetzt das Frontend anhand der Erfolgs-ID.
- Inhalte von Nutzern (Agenda-Titel, Beschreibungen, Kommentare) werden nicht übersetzt.

## Capabilities

### New Capabilities
- `ui-language`: Wahl der Oberflächensprache (Standard, Umschalter, Speicherung) und welche Teile der Oberfläche ihr folgen.

### Modified Capabilities
- `markdown-editor-appearance`: Die Anforderung „Editor-Texte auf Deutsch“ wird zu „Editor-Texte in der gewählten Sprache“.

## Impact

- Frontend: neue Abhängigkeit `i18next`/`react-i18next`, Wörterbücher, rund 30 Komponenten- und Service-Dateien, `main.tsx` (PrimeReact-Locale), Datumsformatierung an 4 Stellen.
- Backend: Fehlerantworten in `server.ts`, `routes/admin.ts`, `routes/agenda.ts`, `routes/passkeys.ts` bekommen Codes; Erfolgs-Katalog in `services/achievementService.ts` liefert IDs, Texte wandern ins Frontend.
- e2e-Tests: laufen fest mit Browsersprache `de-DE`, damit bestehende Tests auf Deutsch bleiben; neue Tests für Umschalter und Englisch.
