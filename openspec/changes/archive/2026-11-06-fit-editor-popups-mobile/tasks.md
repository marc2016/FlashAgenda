# Tasks

## 1. Popups an schmale Bildschirme anpassen

- [x] 1.1 In `frontend/src/index.css` für Link-Popover und Bild-Dialog (`[class*="_linkDialogPopoverContent_"]`, `[class*="_dialogContent_"]`) `max-width: calc(100vw - 16px)` und `box-sizing: border-box` setzen und die festen 20rem-Felder darin auf `width: 100%` mit `max-width: 20rem` begrenzen. Prüfen: Auf 390px liegen beide Popups im Bildschirm, auf Desktop behalten die Felder ihre bisherige Breite.
- [x] 1.2 `frontend/e2e/markdown-editor-dark.spec.ts` um Tests auf 390px Breite erweitern: Link-Dialog und Bild-Dialog öffnen und per `boundingBox()` prüfen, dass linker Rand ≥ 0 und rechter Rand ≤ 390 ist; zusätzlich ein Desktop-Test, dass das URL-Feld seine bisherige Breite (364px) behält. Prüfen: Tests laufen in den Profilen chromium und mobile-chrome grün.
- [x] 1.4 Im Bild-Dialog die Überschrift über die Felder stellen (Dialog-Inhalt als Spalte) und im Test aus 1.2 prüfen, dass die Überschrift oberhalb des Formulars liegt. Prüfen: Test grün, Screenshot zeigt die Überschrift oben.
- [x] 1.3 Screenshots beider Popups auf 390px erstellen und sichten. Prüfen: Nichts ist abgeschnitten, kein horizontales Scrollen.

## Workflow follow-up

- Change nach Review mit `/opsx:archive` archivieren.
