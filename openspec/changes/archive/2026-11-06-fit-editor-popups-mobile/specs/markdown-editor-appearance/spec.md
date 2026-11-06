# Spec Delta

## ADDED Requirements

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
