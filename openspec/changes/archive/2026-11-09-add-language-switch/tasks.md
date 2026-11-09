# Tasks

## 1. Grundlage

- [x] 1.1 `i18next` und `react-i18next` im Frontend installieren, `src/i18n/index.ts` mit Initialisierung, Spracherkennung (gespeicherter Wert, sonst `navigator.languages`: `de*` → Deutsch, sonst Englisch) und Speicherung in `localStorage` (`flashagenda_language`, in try/catch) anlegen; leere Wörterbücher `de.ts`/`en.ts`. Prüfen: `npm run build` läuft, App startet unverändert.
- [x] 1.2 Listener für Sprachwechsel: PrimeReact-Locale (`de`/`en`) und `document.documentElement.lang` setzen; feste `locale('de')` in `main.tsx` ersetzen. Prüfen: Kalender-Komponente zeigt nach Wechsel englische Monatsnamen.
- [x] 1.3 Datumshelfer `formatDate`/`formatDateTime` nach aktueller Sprache anlegen und die 4 festen `'de-DE'`-Stellen umstellen. Prüfen: Datumsanzeigen bei Deutsch unverändert, bei Englisch englisch.
- [x] 1.4 `playwright.config.ts` auf `locale: 'de-DE'` setzen und Unit-Test anlegen, der gleiche Schlüssel in `de` und `en` prüft. Prüfen: kompletter e2e-Lauf (chromium, mobile-chrome) grün wie vorher, Unit-Test grün.

## 2. Umschalter

- [x] 2.1 Komponente `LanguageSwitch` (`DE | EN`, Comic-Stil, aktives Segment gelb, `aria-pressed`) bauen und rechts in der Titelzeile von `AgendaHeader.tsx` und `Home.tsx` einbauen, nicht in der schwarzen Leiste. Prüfen: Schalter sichtbar auf beiden Seiten, auf 390px mit langem Titel ohne horizontales Scrollen.
- [x] 2.2 e2e-Test `frontend/e2e/language-switch.spec.ts`: Standard `de-DE` → Deutsch, `fr-FR` → Englisch, Umschalten wirkt ohne Neuladen, Wahl bleibt nach Neuladen, Agenda-Titel bleibt unverändert. Prüfen: Test grün in chromium und mobile-chrome.

## 3. Texte auslagern

- [x] 3.1 Startseite, Home-Komponenten und Banner (`Home.tsx`, `AgendaOverviewCard.tsx`, `PwaInstallBanner.tsx`, `PasskeyHintBanner.tsx`) auf `t()` umstellen, englische Texte ergänzen. Prüfen: e2e `home.spec.ts` grün; Stichprobe auf Englisch im Test aus 2.2.
- [x] 3.2 Agenda-Seite: `AgendaDetail.tsx`, `AgendaHeader.tsx` (inkl. ICS-Export und Teilen-Text), `AgendaAttendees.tsx`, `PersonChip.tsx`, `CreateFollowUpAgendaDialog.tsx`. Prüfen: e2e `agenda-detail`, `collapsible-sections`, `follow-up-agenda` grün; englischer ICS-Text im Test aus 2.2.
- [x] 3.3 Agendapunkte: `AgendaTimeline.tsx`, `PollVoteModal.tsx`, `TransferItemModal.tsx`, `PendingTransfersModal.tsx`, `AuditLogModal.tsx`. Prüfen: e2e `agenda-interactions`, `item-transfer`, `standard-items`, `comments-and-permissions` grün.
- [x] 3.4 Live-Präsentation: `LiveMeetingModal.tsx`. Prüfen: e2e `live-meeting`, `presentation-*` grün.
- [x] 3.5 Identität und Profil: `UserIdentificationModal.tsx`, `UserCodeLoginModal.tsx`, `UserProfileModal.tsx`, `services/passkeyService.ts`. Prüfen: e2e `attendees-totp`, `passkeys`, `user-profile` grün.
- [x] 3.6 Erfolge: Titel und Beschreibungen nach ID ins Wörterbuch (`achievements.<id>.*`), `AchievementModal.tsx`, `AchievementToast.tsx`, `AchievementLeaderboardModal.tsx`, `AgendaAchievementBanner.tsx`, `PinnedAchievementBadge.tsx`, `services/achievementService.ts`; Backend-Titel nur als Rückfall. Prüfen: e2e `achievements` grün; englischer Erfolgsname im Test aus 2.2.
- [x] 3.7 Admin-Bereich: `AdminPage.tsx`, `AdminLoginModal.tsx`. Prüfen: e2e `admin` grün.
- [x] 3.8 Übrige Services und Helfer: `services/notificationService.ts`, `utils/textUtils.ts`. Prüfen: Benachrichtigungstexte folgen der Sprache (Unit- oder e2e-Stichprobe).
- [x] 3.9 Editor: Stufe-1-Übersetzung ins Wörterbuch (`editor.*`) überführen, englische Texte ergänzen, `translation` aus aktueller Sprache. Prüfen: `markdown-editor-dark.spec.ts` grün; englischer Bild-Dialog („Upload an image“) im Test aus 2.2.
- [x] 3.10 Suche nach verbliebenen deutschen Literalen in `frontend/src` außerhalb der Wörterbücher. Prüfen: Suche findet nur Kommentare oder bewusste Ausnahmen (dokumentiert).

## 4. Backend-Fehlercodes

- [x] 4.1 Fehlerantworten in `server.ts`, `routes/admin.ts`, `routes/agenda.ts`, `routes/passkeys.ts` um `code` ergänzen, `message` beibehalten; Backend-Tests anpassen/ergänzen. Prüfen: `npm run test:backend` grün, jede Fehlerantwort hat einen Code.
- [x] 4.2 Frontend zeigt `t('errors.' + code)` mit Rückfall auf `message`; Texte für alle Codes in `de`/`en`. Prüfen: e2e-Fall „zu viele Anfragen“ bzw. ein gemockter Fehler erscheint auf Englisch.

## 5. Abschluss

- [x] 5.1 Kompletter e2e-Lauf (chromium, mobile-chrome) und Backend-Tests. Prüfen: keine neuen Fehler gegenüber `main`.
- [x] 5.2 Screenshots auf 390px in Englisch: Startseite, Agenda-Seite, Agendapunkt-Dialog, Live-Präsentation, Erfolge. Prüfen: nichts abgeschnitten, keine deutschen Reste außer Benutzerinhalten.

## Workflow follow-up

- Change nach Review mit `/opsx:archive` archivieren.
