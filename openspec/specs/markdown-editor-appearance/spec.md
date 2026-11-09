# markdown-editor-appearance Specification

## Purpose

Legt fest, wie der Markdown-Editor für die Beschreibung eines Agendapunkts aussieht, beim Bearbeiten wie beim Lesen, damit er überall zum dunklen Comic-Design der App passt.

## Requirements

### Requirement: Dunkle Bearbeitungsfläche
Der Editor zum Bearbeiten der Beschreibung eines Agendapunkts MUSS eine dunkle Inhaltsfläche in `#111827` haben. Eine weiße oder helle Fläche DARF NICHT erscheinen, unabhängig davon, in welchem Dialog oder Panel der Editor liegt.

#### Scenario: Dialog beim Anlegen eines Agendapunkts
- **WHEN** ein Benutzer den Dialog zum Anlegen eines Agendapunkts öffnet
- **THEN** hat die Inhaltsfläche des Editors unter „Details:“ die Hintergrundfarbe `#111827`

#### Scenario: Dialog beim Bearbeiten eines Agendapunkts
- **WHEN** ein Benutzer einen bestehenden Agendapunkt mit Beschreibung zum Bearbeiten öffnet
- **THEN** hat die Inhaltsfläche des Editors die Hintergrundfarbe `#111827`

### Requirement: Weiße Schrift im Editor
Text im Editor MUSS weiß (`#ffffff`) dargestellt werden. Das gilt für Absätze, Überschriften, Listen und Zitate. Der Platzhalter MUSS grau sein, damit er von eingegebenem Text unterscheidbar bleibt. Links MÜSSEN gelb (`#facc15`) sein.

#### Scenario: Eingegebener Text
- **WHEN** ein Benutzer im Editor eine Überschrift, einen Absatz und einen Listenpunkt eingibt
- **THEN** sind alle drei in Weiß (`#ffffff`) dargestellt

#### Scenario: Leerer Editor
- **WHEN** der Editor leer ist
- **THEN** ist der Platzhalter „Details eingeben...“ in Grau sichtbar und nicht weiß

### Requirement: Dunkle Toolbar
Die Toolbar des Editors MUSS den Hintergrund `#1f2937` und helle Icons haben. Beim Überfahren und im aktiven Zustand (z. B. Fett eingeschaltet) MUSS ein Button gelb (`#facc15`) hervorgehoben werden.

#### Scenario: Toolbar im Ruhezustand
- **WHEN** der Editor angezeigt wird
- **THEN** hat die Toolbar den Hintergrund `#1f2937`
- **AND** die Icons sind hell auf dunklem Grund erkennbar

#### Scenario: Aktiver Formatierungs-Button
- **WHEN** ein Benutzer „Fett“ in der Toolbar einschaltet
- **THEN** ist der Button gelb (`#facc15`) hervorgehoben

### Requirement: Comic-Rahmen und Fokus
Der Editor MUSS wie die anderen Eingabefelder einen 2px schwarzen Rahmen mit hartem schwarzem Schatten haben. Hat der Editor den Fokus, MUSS der Rahmen gelb (`#facc15`) werden.

#### Scenario: Editor ohne Fokus
- **WHEN** der Editor angezeigt wird und keinen Fokus hat
- **THEN** hat er einen 2px schwarzen Rahmen

#### Scenario: Editor mit Fokus
- **WHEN** ein Benutzer in die Inhaltsfläche klickt
- **THEN** wird der Rahmen des Editors gelb (`#facc15`)

### Requirement: Dunkle Editor-Popups
Popups des Editors (Link einfügen, Bild einfügen, Auswahl des Block-Typs) MÜSSEN einen dunklen Hintergrund mit weißer Schrift haben. Eingabefelder in diesen Popups MÜSSEN ebenfalls dunkel sein.

#### Scenario: Link-Dialog
- **WHEN** ein Benutzer in der Toolbar „Link einfügen“ wählt
- **THEN** erscheint ein Popup mit dunklem Hintergrund und weißer Schrift
- **AND** das URL-Eingabefeld ist dunkel

#### Scenario: Block-Typ-Auswahl
- **WHEN** ein Benutzer die Block-Typ-Auswahl (z. B. „Absatz“) öffnet
- **THEN** ist die Auswahlliste dunkel mit weißer Schrift

### Requirement: Unverändertes Aussehen beim Lesen
Schreibgeschützte Anzeigen der Beschreibung (aufgeklappte Agenda-Karte, Präsentationsansicht) MÜSSEN transparent auf ihrem Panel liegen, ohne eigenen Rahmen, ohne Toolbar und ohne Mindesthöhe, mit weißer Schrift.

#### Scenario: Aufgeklappte Agenda-Karte
- **WHEN** ein Benutzer die Details eines Agendapunkts mit Beschreibung aufklappt
- **THEN** erscheint die Beschreibung in weißer Schrift direkt auf dem dunklen Kartenhintergrund, ohne Rahmen und ohne leeren Leerraum darunter

#### Scenario: Präsentationsansicht
- **WHEN** in der Präsentation ein Agendapunkt mit Beschreibung angezeigt wird
- **THEN** erscheint die Beschreibung in weißer Schrift direkt auf dem Panel, ohne Rahmen

### Requirement: Editor-Popups passen auf schmale Bildschirme
Der Link-Dialog und der Bild-Dialog des Editors MÜSSEN vollständig innerhalb der Bildschirmbreite liegen. Eingabefelder und Buttons DÜRFEN NICHT abgeschnitten sein. Auf breiten Bildschirmen MUSS das bisherige Aussehen erhalten bleiben.

#### Scenario: Link-Dialog auf dem Handy
- **WHEN** ein Benutzer auf einem 390px breiten Bildschirm in der Editor-Toolbar „Link einfügen“ wählt
- **THEN** liegt das Popup vollständig innerhalb des Bildschirms
- **AND** die Buttons zum Speichern und Abbrechen sind vollständig sichtbar

#### Scenario: Bild-Dialog auf dem Handy
- **WHEN** ein Benutzer auf einem 390px breiten Bildschirm in der Editor-Toolbar „Bild einfügen“ wählt
- **THEN** liegt der Dialog vollständig innerhalb des Bildschirms
- **AND** alle Eingabefelder sind vollständig sichtbar
- **AND** die Überschrift steht über den Eingabefeldern, nicht daneben

#### Scenario: Desktop unverändert
- **WHEN** ein Benutzer auf einem 1280px breiten Bildschirm den Link-Dialog öffnet
- **THEN** haben die Eingabefelder dieselbe Breite wie vor der Änderung

### Requirement: Editor-Texte in der gewählten Sprache
Alle sichtbaren Texte des Markdown-Editors MÜSSEN in der gewählten Oberflächensprache erscheinen. Das gilt für Tooltips und Beschriftungen der Toolbar, die Block-Typ-Auswahl sowie Überschriften, Feldbeschriftungen und Buttons im Link- und Bild-Dialog. Bei deutscher Oberfläche DÜRFEN keine englischen Standardtexte der Editor-Bibliothek erscheinen.

#### Scenario: Bild-Dialog
- **WHEN** ein Benutzer bei deutscher Oberfläche in der Toolbar „Bild einfügen“ wählt
- **THEN** sind Überschrift, Feldbeschriftungen und Buttons des Dialogs deutsch (z. B. „Bild hochladen“, „Speichern“, „Abbrechen“)

#### Scenario: Link-Dialog
- **WHEN** ein Benutzer bei deutscher Oberfläche in der Toolbar „Link einfügen“ wählt
- **THEN** sind Feldbeschriftungen und Buttons des Dialogs deutsch

#### Scenario: Block-Typ-Auswahl
- **WHEN** ein Benutzer bei deutscher Oberfläche die Block-Typ-Auswahl öffnet
- **THEN** heißen die Einträge deutsch, z. B. „Absatz“, „Zitat“, „Überschrift 1“

#### Scenario: Toolbar-Tooltips
- **WHEN** ein Benutzer bei deutscher Oberfläche mit der Maus über einen Toolbar-Button fährt
- **THEN** ist der Tooltip deutsch, z. B. „Fett“, „Kursiv“, „Rückgängig“

#### Scenario: Englische Oberfläche
- **WHEN** ein Benutzer bei englischer Oberfläche den Bild-Dialog öffnet
- **THEN** sind die Texte englisch (z. B. „Upload an image“, „Save“, „Cancel“)
