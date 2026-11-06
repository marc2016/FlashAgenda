# Proposal

## Why

Der Markdown-Editor (MDXEditor) für die Details eines Agendapunkts ist als einziges Element im sonst dunklen Comic-Dialog weiß gestaltet. Toolbar, Inhaltsfläche und Popups wirken dadurch wie ein Fremdkörper. Die schreibgeschützten Anzeigen sind nur zufällig dunkel, weil sie in einem dunklen Panel liegen. Der Editor soll überall einheitlich dunkel sein und zum Rest der App passen.

## What Changes

- Dunkel wird das globale Standard-Aussehen des Editors. Die heutige helle Gestaltung („MDX Editor White Background Customization“) entfällt.
- Inhaltsfläche in `#111827` (wie die anderen Eingabefelder), Toolbar in `#1f2937` (wie die dunklen Panels), Schrift im Editor weiß (`#ffffff`).
- Comic-Rahmen (2px schwarz, harter schwarzer Schatten) und gelber Fokusrahmen (`#facc15`) wie bei den anderen Eingabefeldern.
- Toolbar-Icons hell, Hover und aktiver Zustand gelb. Platzhalter grau, Links gelb.
- Die Popups des Editors (Link-Dialog, Block-Typ-Auswahl, Bild einfügen) werden ebenfalls dunkel mit weißer Schrift.
- Schreibgeschützte Anzeigen (aufgeklappte Agenda-Karte, Präsentationsansicht) behalten ihr heutiges Aussehen: transparent, ohne Rahmen, weißer Text.

## Capabilities

### New Capabilities
- `markdown-editor-appearance`: Aussehen des Markdown-Editors für Agendapunkt-Beschreibungen im Bearbeiten- und Lesemodus, einschließlich seiner Popups.

### Modified Capabilities
(keine – `live-presentation-view` verlangt nur eine formatierte Darstellung der Beschreibung, und die bleibt unverändert)

## Impact

- `frontend/src/index.css`: Regeln für den MDXEditor.
- Betroffene Instanzen: `frontend/src/components/AgendaTimeline.tsx` (Dialog „Details:“ beim Erstellen/Bearbeiten, Lese-Ansicht in der aufgeklappten Karte) und `frontend/src/components/LiveMeetingModal.tsx` (Präsentationsansicht).
- Keine Änderungen an API, Datenmodell oder Abhängigkeiten.
