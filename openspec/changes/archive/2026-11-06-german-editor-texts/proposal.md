# Proposal

## Why

Die App ist durchgehend deutsch, der Markdown-Editor zeigt aber eigene englische Texte: Tooltips der Toolbar, Block-Typen („Paragraph“, „Heading 1“), Link-Dialog und Bild-Dialog („Upload an image“, „Save“, „Cancel“). Das wirkt unfertig. Dieser Change ist Stufe 1; eine umschaltbare DE/EN-Oberfläche folgt als eigener Change.

## What Changes

- Alle sichtbaren Texte des Editors erscheinen auf Deutsch: Toolbar-Tooltips, Block-Typ-Auswahl, Link-Dialog, Bild-Dialog, Buttons und Platzhalter in Popups.
- Die Übersetzung liegt an einer zentralen Stelle, damit Stufe 2 (DE/EN-Umschaltung) sie später nur noch umschaltbar machen muss.
- Bedeutung und Funktion der Editor-Elemente bleiben gleich.

## Capabilities

### New Capabilities
(keine)

### Modified Capabilities
- `markdown-editor-appearance`: neue Anforderung, dass alle Editor-Texte deutsch sind.

## Impact

- Neue Übersetzungsdatei im Frontend (z. B. `frontend/src/utils/editorTranslation.ts`).
- `frontend/src/components/AgendaTimeline.tsx`: Editor bekommt die Übersetzung (Bearbeiten-Dialog; Lese-Ansichten zeigen keine Editor-Texte).
- `frontend/e2e/markdown-editor-dark.spec.ts`: Selektoren nutzen heute englische `aria-label`s („Bold“, „Create link“, „Insert image“) und müssen angepasst werden.
