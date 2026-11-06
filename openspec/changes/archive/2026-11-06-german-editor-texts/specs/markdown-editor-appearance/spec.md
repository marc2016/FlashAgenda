# Spec Delta

## ADDED Requirements

### Requirement: Editor-Texte auf Deutsch
Alle sichtbaren Texte des Markdown-Editors MÜSSEN deutsch sein. Das gilt für Tooltips und Beschriftungen der Toolbar, die Block-Typ-Auswahl sowie Überschriften, Feldbeschriftungen und Buttons im Link- und Bild-Dialog. Englische Standardtexte der Editor-Bibliothek DÜRFEN NICHT erscheinen.

#### Scenario: Bild-Dialog
- **WHEN** ein Benutzer in der Toolbar „Bild einfügen“ wählt
- **THEN** sind Überschrift, Feldbeschriftungen und Buttons des Dialogs deutsch (z. B. „Bild hochladen“, „Speichern“, „Abbrechen“)

#### Scenario: Link-Dialog
- **WHEN** ein Benutzer in der Toolbar „Link einfügen“ wählt
- **THEN** sind Feldbeschriftungen und Buttons des Dialogs deutsch

#### Scenario: Block-Typ-Auswahl
- **WHEN** ein Benutzer die Block-Typ-Auswahl öffnet
- **THEN** heißen die Einträge deutsch, z. B. „Absatz“, „Zitat“, „Überschrift 1“

#### Scenario: Toolbar-Tooltips
- **WHEN** ein Benutzer mit der Maus über einen Toolbar-Button fährt
- **THEN** ist der Tooltip deutsch, z. B. „Fett“, „Kursiv“, „Rückgängig“
