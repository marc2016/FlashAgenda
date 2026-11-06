# Design

## Context

Alle Editor-Instanzen nutzen dieselbe Komponente (`MDXEditor` aus `@mdxeditor/editor`). Gestaltet wird sie ausschließlich über globale Overrides in `frontend/src/index.css`:

- `.mdxeditor`, `.mdxeditor-toolbar-container`, `.mdxeditor-content-editable` und Kinder: heute weiß/hellgrau mit dunkler Schrift, jeweils mit `!important`.
- `.mdxeditor-popup-container` (wird in `body` gerendert): heute weiß.
- `.comic-panel-dark .mdxeditor …`: macht schreibgeschützte Instanzen in dunklen Panels transparent, rahmenlos, ohne Mindesthöhe und mit weißer Schrift.

Instanzen: Bearbeiten in `AgendaTimeline.tsx` (Dialog „Details:“), Lesen in `AgendaTimeline.tsx` (Karte, innerhalb `.comic-panel-dark`) und `LiveMeetingModal.tsx` (Präsentation, innerhalb `.comic-panel-dark`).

## Goals / Non-Goals

**Goals:**
- Ein einziger, globaler dunkler Standard für den Editor statt einer hellen Basis mit dunklen Ausnahmen.
- Farben aus dem bestehenden Comic-Schema wiederverwenden (`.comic-input`, `.comic-panel-dark`).

**Non-Goals:**
- Keine Änderung an Toolbar-Inhalt, Plugins oder Editor-Verhalten.
- Keine Theme-Umschaltung (hell/dunkel); die App ist durchgehend dunkel.
- Keine Änderung an der Markdown-Darstellung außerhalb des Editors.

## Decisions

### 1. Bestehende Overrides umfärben statt `dark-theme`-Klasse der Bibliothek
Die vorhandenen `.mdxeditor-*`-Regeln in `index.css` bekommen dunkle Werte. Die eingebaute `dark-theme`-Klasse von MDXEditor wird nicht verwendet.

- **Warum:** Die Overrides existieren bereits und decken genau die genutzten Teile ab. Die Farbtokens der Bibliothek (Radix-Paletten) passen nicht zum Comic-Stil und müssten ohnehin überschrieben werden. Außerdem bräuchte jede Instanz die Klasse, auch die Popups.
- **Alternative:** `className="dark-theme"` an jedem `MDXEditor` plus Akzent-Overrides. Verworfen, weil es zwei Farbquellen mischt und Komponenten-Änderungen erfordert.

### 2. Farbwerte
| Element | Wert | Herkunft |
|---|---|---|
| Inhaltsfläche | `#111827` | `.comic-input` |
| Toolbar | `#1f2937` | `.comic-panel-dark` |
| Text | `#ffffff` | Anforderung |
| Platzhalter | `#9ca3af` | Tailwind/Prime `gray-400`, wie andere Hinweistexte |
| Akzent (Links, Hover, aktiv, Fokus) | `#facc15` | `.comic-input:focus` |
| Rahmen / Schatten | `2px #000` / `3px 3px 0 #000` | `.comic-input` |
| Popup-Hintergrund / Eingaben | `#1f2937` / `#111827`, Rahmen `#374151` | Panel-/Input-Farben |

Aktiver Toolbar-Button: gelber Hintergrund mit dunklem Icon (`#111827`), so wie heute; nur Hover färbt das Icon gelb.

### 3. Fokus über `:focus-within`
Der gelbe Rahmen wird an `.mdxeditor:focus-within` gesetzt, damit er erscheint, sobald irgendein Teil des Editors fokussiert ist. So funktioniert es auch bei `.comic-input`.

### 4. Lese-Regeln bleiben am Panel
`.comic-panel-dark .mdxeditor …` bleibt bestehen und entfernt weiter Rahmen, Schatten, Hintergrund, Padding und Mindesthöhe. Die Farbregel für weißen Text wird überflüssig (Standard ist jetzt weiß) und kann zusammengefasst werden. Schatten und Fokusrahmen müssen dort zusätzlich neutralisiert werden, weil sie neu zum Standard hinzukommen.

## Risks / Trade-offs

- [Neuer Schatten oder Fokusrahmen schlägt auf die Lese-Ansichten durch] → `box-shadow: none` und neutralen Rahmen in der `.comic-panel-dark`-Regel ergänzen; durch e2e-Test der aufgeklappten Karte abgesichert.
- [Elemente der Bibliothek ohne eigene Override-Regel (z. B. Dropdown-Items des Block-Typs, Tooltips) bleiben hell] → Beim Umsetzen alle genutzten Popups einmal öffnen und prüfen; Selektoren für die Radix-Select-Inhalte ergänzen.
- [Viele `!important`-Regeln] → In Kauf genommen, damit es konsistent mit dem bestehenden Stil der Datei bleibt.

## Migration Plan

Reine CSS-Änderung, ausgeliefert mit dem nächsten Frontend-Build. Rollback durch Zurücksetzen der Änderung in `index.css`.
