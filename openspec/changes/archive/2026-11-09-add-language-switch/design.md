# Design

## Context

Alle Oberflächentexte stehen heute als deutsche Literale in rund 30 Dateien unter `frontend/src` (Seiten, Komponenten, `services/notificationService.ts`, `services/achievementService.ts`, `utils/textUtils.ts`). PrimeReact wird in `main.tsx` fest auf `de` gestellt; Datumsangaben nutzen an 4 Stellen fest `'de-DE'`. Die Editor-Texte liegen seit Stufe 1 in `utils/editorTranslation.ts`. Das Backend schickt deutsche Fehlertexte als `message` (`server.ts`, `routes/admin.ts`, `routes/agenda.ts`, `routes/passkeys.ts`) und führt einen eigenen Erfolgs-Katalog mit deutschen Titeln. Die e2e-Tests suchen an ~190 Stellen über deutsche Texte.

## Goals / Non-Goals

**Goals:**
- Eine Quelle für Texte je Sprache; Umschalten ohne Neuladen.
- Bestehende e2e-Tests laufen unverändert auf Deutsch weiter.

**Non-Goals:**
- Weitere Sprachen außer DE/EN (die Struktur lässt sie aber zu).
- Übersetzung von Inhalten der Benutzer.
- Sprache pro Benutzerprofil auf dem Server speichern.

## Decisions

### 1. `i18next` + `react-i18next`
Etabliert, unterstützt Platzhalter, Mehrzahl und Sprachwechsel zur Laufzeit; `useTranslation()` rendert betroffene Komponenten neu. Wörterbücher werden als TypeScript-Module mitgebündelt (`src/i18n/de.ts`, `src/i18n/en.ts`), gegliedert nach Bereichen (`common`, `agenda`, `timeline`, `live`, `achievements`, `admin`, `errors`, `editor` …). Für Code außerhalb von React (Services, ICS-Export) wird die `i18n`-Instanz direkt mit `i18n.t()` genutzt.
- Alternative: eigener kleiner Context mit Wörterbuch. Verworfen, weil Mehrzahl, Platzhalter und Tests mit Typprüfung nachgebaut werden müssten.

### 2. Spracherkennung selbst, ohne Detector-Plugin
Beim Start: gespeicherter Wert in `localStorage` (`flashagenda_language`), sonst `navigator.languages` – beginnt die erste Sprache mit `de`, gilt Deutsch, sonst Englisch. Zugriff auf `localStorage` in try/catch. Eine kleine Funktion ist übersichtlicher als das Detector-Plugin mit seiner Konfiguration.

### 3. Umschalter als eigene Komponente `LanguageSwitch`
Zwei Segmente `DE | EN` im Comic-Stil (schwarzer Rand, harter Schatten, aktives Segment gelb). Eingebaut am rechten Ende der Titelzeile in `AgendaHeader.tsx` und `Home.tsx`; die Titelzeile bekommt dafür `margin-left: auto` für den Schalter, der Titel darf weiter umbrechen. `aria-pressed` kennzeichnet die aktive Sprache.

### 4. Bibliotheken und Formate folgen `languageChanged`
Ein Listener auf `i18n.on('languageChanged')` setzt PrimeReact (`locale('de' | 'en')`), `document.documentElement.lang` und speichert die Wahl. Datumsangaben laufen über einen Helfer `formatDate/formatDateTime` mit der aktuellen Sprache (`de-DE` bzw. `en-GB`). Die Editor-Übersetzung aus Stufe 1 wird zu `editorTranslation(lang)`; die deutschen Texte wandern unter `editor.*` ins Wörterbuch.

### 5. Server-Fehler über Codes
Fehlerantworten bekommen ein zusätzliches Feld `code` (z. B. `RATE_LIMITED`, `ADMIN_TOKEN_INVALID`); `message` bleibt für Kompatibilität. Das Frontend zeigt `t('errors.' + code)` und fällt bei unbekanntem Code auf `message` zurück. Erfolge: Das Frontend übersetzt Titel und Beschreibung über die ID (`achievements.<id>.title`); vom Backend gelieferte Titel werden nur als Rückfall genutzt.

### 6. Tests
`playwright.config.ts` setzt `use.locale = 'de-DE'`, damit die vorhandenen Tests deutsch bleiben. Ein neuer Test prüft Standard nach Browsersprache (über `test.use({ locale })`), Umschalten, Speichern und eine englische Stichprobe. Ein Unit-Test im Frontend prüft, dass `de` und `en` dieselben Schlüssel haben.

## Risks / Trade-offs

- [Übersehene Literale bleiben deutsch] → Nach der Umstellung Suche nach deutschen Zeichen und typischen Wörtern in `src` (außer Wörterbüchern) als eigener Prüfschritt; Schlüssel-Gleichheitstest zwischen `de` und `en`.
- [Großer Diff, Konflikte mit paralleler Arbeit] → Umstellung bereichsweise in kleinen Schritten (je Gruppe in `tasks.md`), nach jeder Gruppe e2e grün.
- [Englische Texte länger/kürzer, Layout bricht auf 390px] → Screenshot-Prüfung der Hauptansichten auf 390px in Englisch.
- [Server-Texte ohne Code] → Rückfall auf `message` verhindert leere Meldungen.

## Migration Plan

Reine Frontend-/Backend-Auslieferung ohne Datenmigration. Die API-Erweiterung um `code` ist abwärtskompatibel, daher kann das Backend vor dem Frontend ausgerollt werden. Rollback durch Zurücksetzen der Commits.

## Deliberate exceptions (found in the final sweep)

- **Stored audit entries:** Audit log entries are written as German text (frontend and backend) and stored with the agenda. Known actions are translated when shown (`AuditLogModal`, `timeline.audit.actions.*`); the free-text details stay as stored, since they mix in user content (item titles, names) and older entries exist.
- **Stored fallbacks:** Fallback names sent to the server (`'Unbekannt'`, `'Teilnehmer'`, `'Benutzer'`, `'System'`) remain German stored data.
- **Session notes:** Quick notes from the live session are stored with the fixed prefix `Sitzungsnotiz / Beschluss:` (`utils/sessionNote.ts`); the item list shows the prefix translated, the presentation strips it.
- **New agenda defaults:** The default title and creator name of a newly created agenda are written in the creator's UI language (they are editable user content afterwards).
- **PrimeReact German locale** (`i18n/primeLocale.ts`) and code comments contain German by nature.
