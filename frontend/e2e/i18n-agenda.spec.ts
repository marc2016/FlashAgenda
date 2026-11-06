import { test, expect, type Page } from '@playwright/test';
import fs from 'node:fs';

// English sample of the agenda page (header, attendees, follow-up dialog, ICS export).
const agendaId = 'i18n-agenda-707';

const mockApi = async (page: Page) => {
  const agenda = {
    _id: agendaId,
    title: 'Stammtisch Überraschung',
    date: '2026-12-24T18:30:00.000Z',
    location: { name: 'Köln', lat: 50.94, lng: 6.96 },
    closeBeforeHours: 12,
    attendees: [
      { id: 'user-en-1', name: 'Lea Lang', email: 'lea@example.com', cardColor: '#1e293b', securityCode: '2222' },
      { id: 'user-en-2', name: 'Tom Tester', cardColor: '#8b0000', lastSeen: new Date(Date.now() - 2 * 3600 * 1000 - 60 * 1000).toISOString() },
    ],
    items: [
      { _id: 'item-1', title: 'Kassenbericht', author: 'Lea Lang', createdBy: 'user-en-1', pinned: true, upvotes: [] },
    ],
  };
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/achievements')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ teamMilestones: [], personalAchievements: [], dynamicLeaders: [], milestonesUnlocked: 0, totalMilestones: 0 }),
      });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agenda) });
    }
  });
  await page.addInitScript((id: string) => {
    const user = { id: 'user-en-1', name: 'Lea Lang', email: 'lea@example.com', cardColor: '#1e293b', securityCode: '2222' };
    localStorage.setItem('flashagenda_last_user', JSON.stringify(user));
    localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(user));
  }, agendaId);
};

test.describe('Agenda page in English', () => {
  test.use({ locale: 'en-US', timezoneId: 'Europe/Berlin' });

  test.beforeEach(async ({ page }) => {
    await mockApi(page);
    await page.goto(`/agenda/${agendaId}`);
    await expect(page.locator('h1').first()).toBeVisible();
  });

  test('shows section headings, attendee area and details in English', async ({ page }) => {
    await expect(page.getByRole('heading', { name: 'People', exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Personen', exact: true })).toHaveCount(0);
    await expect(page.getByTestId('collapse-toggle-attendees')).toHaveAttribute('aria-label', 'Collapse People');

    await expect(page.getByText('This is you')).toBeVisible();
    await expect(page.getByText('Last online').first()).toBeVisible();
    await expect(page.getByText('Items created').first()).toBeVisible();
    await expect(page.getByText('1 item', { exact: true })).toBeVisible();
    await expect(page.getByText('2 h ago')).toBeVisible();
    await expect(page.getByText('Add person', { exact: true })).toBeVisible();
    await expect(page.getByText('Das bist du')).toHaveCount(0);
    await expect(page.getByText('Zuletzt online')).toHaveCount(0);
    await expect(page.getByText('Person hinzufügen')).toHaveCount(0);

    await expect(page.getByText('Closes: 12h before')).toBeVisible();
    await expect(page.getByText('Standard items: Off')).toBeVisible();
    await expect(page.getByText('Schluss: 12h vorher')).toHaveCount(0);

    // Collapsed details show the date in English format
    await page.getByTestId('collapse-toggle-details').click();
    const summary = page.getByTestId('section-summary-details');
    await expect(summary).toHaveText('24 Dec 2026 · 19:30 · Köln');
    await expect(summary).not.toContainText('24.12.2026');
    await expect(page.getByTestId('collapse-toggle-details')).toHaveAttribute('aria-label', 'Expand Details');
    await page.getByTestId('collapse-toggle-details').click();
  });

  test('follow-up dialog is in English', async ({ page }) => {
    const newAgendaButton = page.locator('button[title="New agenda (keep title & people)"]:visible, button[title="New agenda"]:visible').first();
    await newAgendaButton.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Create new agenda').first()).toBeVisible();
    await expect(dialog.getByText('Agenda topics')).toBeVisible();
    await expect(dialog.getByText('Pinned')).toBeVisible();
    await expect(dialog.getByText('Neue Agenda erstellen')).toHaveCount(0);
  });

  test('calendar export (ICS) uses English texts', async ({ page }) => {
    const downloadPromise = page.waitForEvent('download');
    await page.getByRole('button', { name: 'Calendar (.ics)' }).click();
    const download = await downloadPromise;
    const filePath = await download.path();
    const ics = fs.readFileSync(filePath!, 'utf8');

    expect(ics).toContain('SUMMARY:Stammtisch Überraschung');
    expect(ics).toContain('DESCRIPTION:Link to the agenda: ');
    expect(ics).toContain('\\n\\nAttendees:\\n- Lea Lang (lea@example.com)');
    expect(ics).toContain('\\n\\nAgenda items:\\n- Kassenbericht');
    expect(ics).toContain('mailto:unknown@flashagenda');
    expect(ics).toContain('PRODID:-//FlashAgenda//NONSGML v1.0//EN');
    expect(ics).not.toContain('Teilnehmer:');
    expect(ics).not.toContain('Agendapunkte:');
    expect(ics).not.toContain('Link zur Agenda');
  });
});
