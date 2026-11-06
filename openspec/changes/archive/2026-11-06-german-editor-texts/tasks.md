# Tasks

## 1. Deutsche Editor-Texte

- [x] 1.1 Zentrale Übersetzung `frontend/src/utils/editorTranslation.ts` anlegen: Funktion im Format der `translation`-Option des MDXEditors mit deutschen Texten für alle Schlüssel der genutzten Plugins (Toolbar, Block-Typen, Listen, Link-Dialog, Bild-Dialog); unbekannte Schlüssel fallen auf den Standardtext zurück, Platzhalter wie `{{level}}` werden ersetzt. Prüfen: Jeder Schlüssel aus den genutzten Plugins der Bibliothek hat einen deutschen Eintrag (per Abgleich mit den `t("…")`-Aufrufen im Paket).
- [x] 1.2 Übersetzung im Bearbeiten-Editor in `AgendaTimeline.tsx` übergeben. Prüfen: Bild-Dialog, Link-Dialog, Block-Typ-Liste und Tooltips sind in der App deutsch.
- [x] 1.3 `frontend/e2e/markdown-editor-dark.spec.ts` auf die deutschen `aria-label`s umstellen und einen Test ergänzen, der im Bild-Dialog, im Link-Dialog und in der Block-Typ-Liste deutsche Texte prüft und englische („Upload an image“, „Save“, „Paragraph“) ausschließt. Prüfen: Tests laufen in den Profilen chromium und mobile-chrome grün.
- [x] 1.4 Screenshots von Bild-Dialog, Link-Dialog und Block-Typ-Liste auf 390px sichten. Prüfen: Keine englischen Texte, nichts abgeschnitten (deutsche Texte sind teils länger).

## Workflow follow-up

- Change nach Review mit `/opsx:archive` archivieren.
- Stufe 2 (DE/EN-Umschaltung) als eigenen Change planen; die Übersetzung aus 1.1 wird dort umschaltbar.
