# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Editor-Texte auf Deutsch`
- TO: `### Requirement: Editor-Texte in der gewählten Sprache`

## MODIFIED Requirements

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
