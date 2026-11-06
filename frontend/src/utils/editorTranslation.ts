// German texts for the MDXEditor UI (toolbar, block types, link and image dialogs).
// Central place so a later DE/EN switch only needs to choose the dictionary.

type Translation = (key: string, defaultValue: string, interpolations?: Record<string, unknown>) => string;

const DE: Record<string, string> = {
  // Content area
  'contentArea.editableMarkdown': 'Bearbeitbarer Text',

  // Toolbar
  'toolbar.undo': 'Rückgängig {{shortcut}}',
  'toolbar.redo': 'Wiederholen {{shortcut}}',
  'toolbar.bold': 'Fett',
  'toolbar.removeBold': 'Fett entfernen',
  'toolbar.italic': 'Kursiv',
  'toolbar.removeItalic': 'Kursiv entfernen',
  'toolbar.underline': 'Unterstrichen',
  'toolbar.removeUnderline': 'Unterstreichung entfernen',
  'toolbar.strikethrough': 'Durchgestrichen',
  'toolbar.removeStrikethrough': 'Durchstreichung entfernen',
  'toolbar.highlight': 'Hervorheben',
  'toolbar.removeHighlight': 'Hervorhebung entfernen',
  'toolbar.inlineCode': 'Als Code formatieren',
  'toolbar.removeInlineCode': 'Code-Format entfernen',
  'toolbar.subscript': 'Tiefgestellt',
  'toolbar.removeSubscript': 'Tiefstellung entfernen',
  'toolbar.superscript': 'Hochgestellt',
  'toolbar.removeSuperscript': 'Hochstellung entfernen',
  'toolbar.bulletedList': 'Aufzählung',
  'toolbar.numberedList': 'Nummerierte Liste',
  'toolbar.checkList': 'Checkliste',
  'toolbar.link': 'Link einfügen',
  'toolbar.image': 'Bild einfügen',
  'toolbar.table': 'Tabelle einfügen',
  'toolbar.thematicBreak': 'Trennlinie einfügen',
  'toolbar.codeBlock': 'Codeblock einfügen',
  'toolbar.admonition': 'Hinweisbox einfügen',
  'toolbar.toggleGroup': 'Umschaltgruppe',
  'toolbar.richText': 'Formatierter Text',
  'toolbar.source': 'Quelltext',
  'toolbar.diffMode': 'Änderungen',
  'toolbar.editFrontmatter': 'Metadaten bearbeiten',
  'toolbar.insertFrontmatter': 'Metadaten einfügen',
  'toolbar.blockTypeSelect.placeholder': 'Absatzformat',
  'toolbar.blockTypeSelect.selectBlockTypeTooltip': 'Absatzformat wählen',
  'toolbar.blockTypes.paragraph': 'Absatz',
  'toolbar.blockTypes.quote': 'Zitat',
  'toolbar.blockTypes.heading': 'Überschrift {{level}}',

  // Link dialog and preview
  'createLink.url': 'URL',
  'createLink.urlPlaceholder': 'URL auswählen oder einfügen',
  'createLink.text': 'Linktext',
  'createLink.textTooltip': 'Der Text, der als Link angezeigt wird',
  'createLink.title': 'Linktitel',
  'createLink.titleTooltip': 'Titel des Links, erscheint beim Darüberfahren',
  'createLink.saveTooltip': 'URL übernehmen',
  'createLink.cancelTooltip': 'Änderung verwerfen',
  'linkPreview.edit': 'Link bearbeiten',
  'linkPreview.remove': 'Link entfernen',
  'linkPreview.copyToClipboard': 'In die Zwischenablage kopieren',
  'linkPreview.copied': 'Kopiert!',

  // Image dialog and image editor
  'uploadImage.dialogTitle': 'Bild hochladen',
  'uploadImage.uploadInstructions': 'Bild vom Gerät hochladen:',
  'uploadImage.addViaUrlInstructions': 'Oder Bild über eine URL einfügen:',
  'uploadImage.addViaUrlInstructionsNoUpload': 'Bild über eine URL einfügen:',
  'uploadImage.autoCompletePlaceholder': 'Bildadresse auswählen oder einfügen',
  'uploadImage.alt': 'Alternativtext:',
  'uploadImage.title': 'Titel:',
  'uploadImage.width': 'Breite:',
  'uploadImage.height': 'Höhe:',
  'imageEditor.editImage': 'Bild bearbeiten',
  'imageEditor.deleteImage': 'Bild löschen',

  // Shared dialog controls
  'dialogControls.save': 'Speichern',
  'dialogControls.cancel': 'Abbrechen',
  'dialog.close': 'Dialog schließen',
};

export const germanEditorTranslation: Translation = (key, defaultValue, interpolations) => {
  const template = DE[key] ?? defaultValue;
  if (!interpolations) return template.replace(/\s*\{\{\w+\}\}/g, '');
  return template.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
    interpolations[name] !== undefined ? String(interpolations[name]) : ''
  ).trim();
};
