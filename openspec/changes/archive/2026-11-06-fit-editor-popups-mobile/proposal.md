# Proposal

## Why

Auf Handys (z. B. 390px Breite) sind der Link-Dialog und der Bild-Dialog des Markdown-Editors breiter als der Bildschirm. Eingabefelder und die Buttons „Save“/„Cancel“ werden abgeschnitten und lassen sich nur schwer bedienen. Ursache sind feste Feldbreiten von 20rem in der Editor-Bibliothek.

## What Changes

- Link-Dialog und Bild-Dialog passen auf schmale Bildschirme: höchstens Bildschirmbreite minus Rand, ohne horizontales Scrollen.
- Eingabefelder in diesen Popups schrumpfen mit, statt fest 320px breit zu sein.
- Im Bild-Dialog steht die Überschrift über den Eingabefeldern statt daneben.
- Auf breiten Bildschirmen bleibt das Aussehen unverändert (gleiche Feldbreiten wie bisher).

## Capabilities

### New Capabilities
(keine)

### Modified Capabilities
- `markdown-editor-appearance`: neue Anforderung, dass Editor-Popups auf schmale Bildschirme passen.

## Impact

- `frontend/src/index.css`: zusätzliche Regeln für die Editor-Popups.
- `frontend/e2e/markdown-editor-dark.spec.ts`: Test auf 390px Breite.
