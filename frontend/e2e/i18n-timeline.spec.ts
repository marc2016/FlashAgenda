import { test, expect, type Page } from '@playwright/test';

// Agenda items area in English: card action titles, new-item dialog and the editor's image dialog.
test.describe('i18n - agenda items in English', () => {
  test.use({ locale: 'en-US' });

  const agendaId = 'i18n-timeline-agenda-606';
  let mockAgenda: any;

  test.beforeEach(async ({ page }) => {
    mockAgenda = {
      _id: agendaId,
      title: 'Englische Agenda',
      date: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
      time: '10:00',
      location: { name: 'Köln', lat: 50.94, lng: 6.96 },
      attendees: [{ id: 'user-en-1', name: 'Erin English', email: 'erin@example.com', cardColor: '#1e293b', securityCode: '1111' }],
      items: [
        {
          _id: 'item-en-1',
          title: 'Punkt eins',
          description: 'Eine **Beschreibung**.',
          author: 'Erin English',
          createdBy: 'user-en-1',
          completed: false,
          pinned: false,
          upvotes: [],
          poll: { question: 'Pizza?', options: [{ id: 'o1', text: 'Ja', votes: ['user-en-1'] }, { id: 'o2', text: 'Nein', votes: [] }] }
        },
        {
          _id: 'item-en-2',
          title: 'Punkt zwei',
          author: 'Erin English',
          createdBy: 'user-en-1',
          completed: true,
          pinned: false,
          upvotes: []
        }
      ]
    };

    await page.route('**/api/**', async (route) => {
      const url = route.request().url();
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
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(mockAgenda) });
      }
    });

    await page.addInitScript((id: string) => {
      const user = { id: 'user-en-1', name: 'Erin English', email: 'erin@example.com', cardColor: '#1e293b', securityCode: '1111' };
      localStorage.setItem('flashagenda_last_user', JSON.stringify(user));
      localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(user));
    }, agendaId);
  });

  const openNewItemDialog = async (page: Page) => {
    await page.goto(`/agenda/${agendaId}`);
    await page.locator('button[title="Add new agenda item"]').click();
    const dialog = page.locator('.p-dialog').filter({ hasText: 'New agenda item' });
    await expect(dialog).toBeVisible();
    return dialog;
  };

  test('item cards show English action titles and labels', async ({ page }) => {
    await page.goto(`/agenda/${agendaId}`);
    const card = page.getByTestId('agenda-item-0');
    await expect(card).toBeVisible();

    for (const title of ['Comments', 'Pin agenda item', 'Thumbs up', 'Mark as discussed', 'Transfer agenda item to an attendee', 'Edit title & description', 'Delete agenda item']) {
      await expect(card.locator(`button[title="${title}"]`)).toHaveCount(1);
    }
    await expect(page.getByTestId('agenda-item-1').locator('button[title="Mark as not yet discussed"]')).toHaveCount(1);
    await expect(card.locator('[title="Created by Erin English"]').first()).toBeAttached();
    await expect(card.getByRole('button', { name: 'Vote' })).toBeVisible();
    await expect(card).toContainText('1 vote (100%)');
    await expect(card).toContainText('0 votes (0%)');
    await expect(page.getByTestId('section-heading-items')).toContainText('Agenda items');
    await expect(page.getByText('1/2 discussed')).toBeVisible();

    // German equivalents are gone; user content stays untouched
    await expect(page.locator('[title="Als besprochen markieren"], [title="Kommentare"], [title="Agendapunkt löschen"]')).toHaveCount(0);
    await expect(card).not.toContainText(/Stimme|Abstimmen/);
    await expect(card).toContainText('Punkt eins');
  });

  test('new-item dialog and editor placeholder are English', async ({ page }) => {
    const dialog = await openNewItemDialog(page);
    await expect(dialog.locator('input[placeholder="Title"]')).toBeVisible();
    const toggle = dialog.getByRole('button', { name: 'Add details & image...' });
    await expect(toggle).toBeVisible();
    await toggle.click();
    await expect(dialog.getByRole('button', { name: 'Collapse details & image' })).toBeVisible();
    await expect(dialog).toContainText('Details:');
    await expect(dialog.getByRole('button', { name: 'Add poll' })).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Save' })).toBeVisible();

    const placeholder = dialog.locator('.mdxeditor [class*="_placeholder_"]');
    await expect(placeholder).toHaveText(/Enter details/);

    await expect(dialog).not.toContainText(/Neuer Agendapunkt|Details & Bild|Details eingeben|Abstimmung hinzufügen|Speichern/);
  });

  test('editor image dialog is English', async ({ page }) => {
    const dialog = await openNewItemDialog(page);
    await dialog.getByRole('button', { name: 'Add details & image...' }).click();
    const editor = dialog.locator('.mdxeditor');
    await expect(editor).toBeVisible();

    const img = editor.locator('.mdxeditor-toolbar button[aria-label^="Insert image"]').first();
    await img.scrollIntoViewIfNeeded();
    await img.click({ force: true });
    const imageDialog = page.locator('.mdxeditor-popup-container [class*="_dialogContent_"]').first();
    await expect(imageDialog).toBeVisible();
    await expect(imageDialog).toContainText('Upload an image');
    await expect(imageDialog).toContainText('Save');
    await expect(imageDialog).not.toContainText(/Bild hochladen|Speichern|Abbrechen/);
  });
});
