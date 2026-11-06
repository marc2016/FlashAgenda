import { test, expect, type Locator, type Page } from '@playwright/test';

const EDITOR_BG = 'rgb(17, 24, 39)'; // #111827
const TOOLBAR_BG = 'rgb(31, 41, 55)'; // #1f2937
const WHITE = 'rgb(255, 255, 255)';
const YELLOW = 'rgb(250, 204, 21)'; // #facc15
const BLACK = 'rgb(0, 0, 0)';
const TRANSPARENT = 'rgba(0, 0, 0, 0)';

const css = (locator: Locator, prop: string) =>
  locator.evaluate((el: Element, p: string) => getComputedStyle(el).getPropertyValue(p), prop);

/** Relative luminance check: true when the colour is dark (bg) */
const isDark = (rgb: string) => {
  const [r, g, b] = (rgb.match(/\d+/g) || []).map(Number);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 80;
};

test.describe('FlashAgenda - Markdown-Editor im dunklen Design', () => {
  const agendaId = 'dark-editor-agenda-505';
  let mockAgenda: any;

  test.beforeEach(async ({ page }) => {
    mockAgenda = {
      _id: agendaId,
      title: 'Dunkler Editor',
      date: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      time: '10:00',
      location: { name: 'Köln', lat: 50.94, lng: 6.96 },
      attendees: [{ id: 'user-dark-1', name: 'Dana Dunkel', email: 'dana@example.com', cardColor: '#1e293b', securityCode: '1111' }],
      items: [
        {
          _id: 'item-dark-1',
          title: 'Punkt mit Beschreibung',
          description: 'Ein **fetter** Text mit [Link](https://example.com).',
          author: 'Dana Dunkel',
          createdBy: 'user-dark-1',
          completed: false,
          pinned: false,
          upvotes: []
        }
      ]
    };

    await page.route('**/api/**', async (route) => {
      const url = route.request().url();
      const method = route.request().method();
      if (url.includes('/user-stats')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ agendasCount: 1, totalItemsContributed: 1 }) });
      } else if (url.includes('/user-agendas')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([mockAgenda]) });
      } else if (url.includes('/user-profile')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true }) });
      } else if (url.includes('/achievements')) {
        await route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ teamMilestones: [], personalAchievements: [], dynamicLeaders: [], milestonesUnlocked: 0, totalMilestones: 0 })
        });
      } else if (method === 'PUT' || method === 'POST') {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockAgenda) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockAgenda) });
      }
    });

    await page.addInitScript((id: string) => {
      const user = { id: 'user-dark-1', name: 'Dana Dunkel', email: 'dana@example.com', cardColor: '#1e293b', securityCode: '1111' };
      localStorage.setItem('flashagenda_last_user', JSON.stringify(user));
      localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(user));
    }, agendaId);
  });

  const openNewItemEditor = async (page: Page) => {
    await page.goto(`/agenda/${agendaId}`);
    await page.locator('button[title="Neuen Agendapunkt hinzufügen"]').click();
    const dialog = page.locator('.p-dialog').filter({ hasText: 'Neuer Agendapunkt' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Details & Bild hinzufügen...' }).click();
    const editor = dialog.locator('.mdxeditor');
    await expect(editor).toBeVisible();
    return editor;
  };

  test('Bearbeitungsfläche, Toolbar, Rahmen und Schrift sind dunkel bzw. weiß', async ({ page }) => {
    const editor = await openNewItemEditor(page);

    expect(await css(editor, 'background-color')).toBe(EDITOR_BG);
    expect(await css(editor, 'border-top-width')).toBe('2px');
    expect(await css(editor, 'border-top-color')).toBe(BLACK);
    expect(await css(editor.locator('.mdxeditor-toolbar'), 'background-color')).toBe(TOOLBAR_BG);

    // Placeholder is grey, not white
    const placeholder = editor.locator('[class*="_placeholder_"]');
    await expect(placeholder).toHaveText(/Details eingeben/);
    const placeholderColor = await css(placeholder, 'color');
    expect(placeholderColor).not.toBe(WHITE);

    // Focus turns the border yellow; typed text is white
    const content = editor.locator('[contenteditable="true"]');
    await content.click();
    await page.keyboard.type('Ein Absatz');
    await page.keyboard.press('Enter');
    await page.keyboard.type('- Listenpunkt');
    await expect(editor).toHaveCSS('border-top-color', YELLOW);
    expect(await css(content.locator('p').first(), 'color')).toBe(WHITE);
    expect(await css(content.locator('li').first(), 'color')).toBe(WHITE);
  });

  test('Aktiver Fett-Button ist gelb hervorgehoben', async ({ page }) => {
    const editor = await openNewItemEditor(page);
    await editor.locator('[contenteditable="true"]').click();
    await editor.locator('.mdxeditor-toolbar button[aria-label^="Fett"]').first().click();
    // aria-label switches after activation, so locate the toggled button by its state
    const activeBold = editor.locator('.mdxeditor-toolbar button[data-state="on"]').first();
    await expect(activeBold).toBeVisible();
    await expect(activeBold).toHaveCSS('background-color', YELLOW);
  });

  test('Link-Dialog ist dunkel mit weißer Schrift', async ({ page }) => {
    const editor = await openNewItemEditor(page);
    await editor.locator('[contenteditable="true"]').click();
    await editor.locator('.mdxeditor-toolbar button[aria-label^="Link einfügen"]').first().click();

    const popup = page.locator('.mdxeditor-popup-container [class*="_linkDialogPopoverContent_"]');
    await expect(popup).toBeVisible();
    expect(isDark(await css(popup, 'background-color'))).toBe(true);
    expect(await css(popup, 'color')).toBe(WHITE);

    const input = popup.locator('input').first();
    expect(await css(input, 'background-color')).toBe(EDITOR_BG);
    expect(await css(input, 'color')).toBe(WHITE);
  });

  test('Block-Typ-Auswahl ist dunkel mit weißer Schrift', async ({ page }) => {
    const editor = await openNewItemEditor(page);
    await editor.locator('[contenteditable="true"]').click();
    await editor.locator('.mdxeditor-toolbar [role="combobox"]').first().click();

    const option = page.locator('.mdxeditor-popup-container [role="option"]').first();
    await expect(option).toBeVisible();
    expect(await css(option, 'color')).toBe(WHITE);
    const list = page.locator('.mdxeditor-popup-container [role="listbox"]').first();
    expect(isDark(await css(list, 'background-color'))).toBe(true);
  });

  test('Lese-Ansicht in der aufgeklappten Karte bleibt transparent ohne Rahmen', async ({ page }) => {
    await page.goto(`/agenda/${agendaId}`);
    await page.getByRole('button', { name: 'Details', exact: true }).first().click();

    const readOnly = page.locator('.comic-panel-dark .agenda-details-container .mdxeditor').first();
    await expect(readOnly).toBeVisible();
    expect(await css(readOnly, 'background-color')).toBe(TRANSPARENT);
    expect(await css(readOnly, 'border-top-style')).toBe('none');
    expect(await css(readOnly, 'box-shadow')).toBe('none');
    expect(await css(readOnly.locator('p').first(), 'color')).toBe(WHITE);
  });

  test.describe('Popups auf schmalen Bildschirmen', () => {
    test.use({ viewport: { width: 390, height: 844 } });

    const expectInsideViewport = async (locator: Locator) => {
      await expect(locator).toBeVisible();
      const box = await locator.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
    };

    test('Link-Dialog passt auf 390px', async ({ page }) => {
      const editor = await openNewItemEditor(page);
      await editor.locator('[contenteditable="true"]').click();
      await editor.locator('.mdxeditor-toolbar button[aria-label^="Link einfügen"]').first().click();
      const popup = page.locator('.mdxeditor-popup-container [class*="_linkDialogPopoverContent_"]');
      await expectInsideViewport(popup);
      await expectInsideViewport(popup.locator('button[type="submit"]'));
      await expectInsideViewport(popup.locator('button[type="reset"]'));
    });

    test('Bild-Dialog passt auf 390px', async ({ page }) => {
      const editor = await openNewItemEditor(page);
      const img = editor.locator('.mdxeditor-toolbar button[aria-label^="Bild einfügen"]').first();
      await img.scrollIntoViewIfNeeded();
      await img.click({ force: true });
      const dialog = page.locator('.mdxeditor-popup-container [class*="_dialogContent_"]').first();
      await expectInsideViewport(dialog);
      const inputs = dialog.locator('input:not([type="file"]):visible');
      const count = await inputs.count();
      expect(count).toBeGreaterThan(0);
      for (let n = 0; n < count; n++) await expectInsideViewport(inputs.nth(n));

      // Heading sits above the form, not beside it
      const head = await dialog.locator('h2').boundingBox();
      const form = await dialog.locator('form').boundingBox();
      expect(head!.y + head!.height).toBeLessThanOrEqual(form!.y + 1);
    });
  });

  test.describe('Popups auf dem Desktop', () => {
    test.use({ viewport: { width: 1280, height: 800 } });

    test('URL-Feld im Link-Dialog behält seine bisherige Breite', async ({ page }) => {
      const editor = await openNewItemEditor(page);
      await editor.locator('[contenteditable="true"]').click();
      await editor.locator('.mdxeditor-toolbar button[aria-label^="Link einfügen"]').first().click();
      const input = page.locator('.mdxeditor-popup-container [class*="_linkDialogPopoverContent_"] input').first();
      await expect(input).toBeVisible();
      // 364px is the library's default on desktop, measured before this change
      expect(await css(input, 'width')).toBe('364px');
    });
  });

  test.describe('Editor-Texte auf Deutsch', () => {
    test('Bild-Dialog, Link-Dialog, Block-Typen und Tooltips sind deutsch', async ({ page }) => {
      const editor = await openNewItemEditor(page);
      const toolbar = editor.locator('.mdxeditor-toolbar');
      for (const label of ['Rückgängig', 'Fett', 'Kursiv', 'Unterstrichen', 'Aufzählung', 'Link einfügen', 'Bild einfügen']) {
        await expect(toolbar.locator(`button[aria-label^="${label}"]`).first()).toBeAttached();
      }

      await editor.locator('[contenteditable="true"]').click();
      await toolbar.locator('[role="combobox"]').first().click();
      const options = page.locator('.mdxeditor-popup-container [role="option"]');
      await expect(options.filter({ hasText: 'Absatz' })).toBeVisible();
      await expect(options.filter({ hasText: 'Zitat' })).toBeVisible();
      await expect(options.filter({ hasText: 'Überschrift 1' })).toBeVisible();
      await expect(options.filter({ hasText: /Paragraph|Heading|Quote/ })).toHaveCount(0);
      await options.filter({ hasText: 'Absatz' }).click();

      await editor.locator('[contenteditable="true"]').click();
      await toolbar.locator('button[aria-label^="Link einfügen"]').first().click();
      const link = page.locator('.mdxeditor-popup-container [class*="_linkDialogPopoverContent_"]');
      await expect(link).toBeVisible();
      await expect(link).toContainText('Linktext');
      await expect(link).toContainText('Speichern');
      await expect(link).toContainText('Abbrechen');
      await expect(link).not.toContainText(/Anchor text|Save|Cancel/);
      await link.locator('button[type="reset"]').click();

      const img = toolbar.locator('button[aria-label^="Bild einfügen"]').first();
      await img.scrollIntoViewIfNeeded();
      await img.click({ force: true });
      const dialog = page.locator('.mdxeditor-popup-container [class*="_dialogContent_"]').first();
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText('Bild hochladen');
      await expect(dialog).toContainText('Speichern');
      await expect(dialog).not.toContainText(/Upload an image|Save|Cancel|Title:/);
    });
  });
});
