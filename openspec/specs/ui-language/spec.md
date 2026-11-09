# ui-language Specification

## Purpose

Legt fest, in welcher Sprache die Oberfläche von FlashAgenda erscheint, wie Benutzer zwischen Deutsch und Englisch wechseln und welche Teile der App der gewählten Sprache folgen.

## Requirements

### Requirement: Standardsprache nach Browser
Beim ersten Öffnen MUSS die Oberfläche Deutsch sein, wenn die bevorzugte Browsersprache Deutsch ist, und sonst Englisch.

#### Scenario: Deutscher Browser
- **WHEN** ein Benutzer die App zum ersten Mal mit Browsersprache `de-DE` öffnet
- **THEN** ist die Oberfläche deutsch

#### Scenario: Anderer Browser
- **WHEN** ein Benutzer die App zum ersten Mal mit Browsersprache `fr-FR` öffnet
- **THEN** ist die Oberfläche englisch

### Requirement: Sprachumschalter in der Titelzeile
Auf der Agenda-Seite und auf der Startseite MUSS rechts in der Titelzeile ein Umschalter `DE | EN` stehen, der die aktive Sprache hervorhebt. Er DARF NICHT in der schwarzen Aktionsleiste liegen. Ein Wechsel MUSS sofort und ohne Neuladen wirken.

#### Scenario: Wechsel auf der Agenda-Seite
- **WHEN** ein Benutzer auf der Agenda-Seite im Umschalter „EN“ wählt
- **THEN** erscheinen alle Texte der Oberfläche sofort auf Englisch
- **AND** „EN“ ist im Umschalter hervorgehoben

#### Scenario: Umschalter auf der Startseite
- **WHEN** ein Benutzer die Startseite öffnet
- **THEN** steht der Umschalter rechts neben der Überschrift „FlashAgenda“

#### Scenario: Schmaler Bildschirm
- **WHEN** die Agenda-Seite auf einem 390px breiten Bildschirm mit langem Agenda-Titel angezeigt wird
- **THEN** ist der Umschalter vollständig sichtbar und es entsteht kein horizontales Scrollen

### Requirement: Gewählte Sprache bleibt erhalten
Die gewählte Sprache MUSS auf dem Gerät gespeichert werden und beim nächsten Öffnen wieder gelten, unabhängig von der Browsersprache.

#### Scenario: Neu laden
- **WHEN** ein Benutzer mit deutschem Browser „EN“ wählt und die Seite neu lädt
- **THEN** ist die Oberfläche weiterhin englisch

### Requirement: Ganze Oberfläche folgt der Sprache
Alle festen Texte der Oberfläche MÜSSEN in der gewählten Sprache erscheinen: Seiten, Dialoge, Meldungen, Fehlermeldungen vom Server, Erfolge, Kalender-Komponenten, Datumsangaben sowie exportierte Kalendertexte und Teilen-Texte. Inhalte von Benutzern (Titel, Beschreibungen, Kommentare, Namen) DÜRFEN NICHT verändert werden.

#### Scenario: Fehlermeldung vom Server
- **WHEN** bei englischer Oberfläche eine Anfrage wegen zu vieler Zugriffe abgelehnt wird
- **THEN** erscheint die Fehlermeldung auf Englisch

#### Scenario: Erfolge
- **WHEN** bei englischer Oberfläche ein Benutzer die Erfolge öffnet
- **THEN** sind Namen und Beschreibungen der Erfolge englisch

#### Scenario: Datum
- **WHEN** bei englischer Oberfläche ein Agenda-Datum angezeigt wird
- **THEN** ist es im englischen Format dargestellt

#### Scenario: Inhalte bleiben unverändert
- **WHEN** ein Benutzer mit deutschem Agenda-Titel auf „EN“ umschaltet
- **THEN** bleibt der Agenda-Titel unverändert deutsch
