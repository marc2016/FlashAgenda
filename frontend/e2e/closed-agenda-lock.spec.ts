import { test, expect, type Page } from '@playwright/test';

// A closed agenda is frozen: items cannot be added, edited, moved or deleted, and moving the
// date does not reopen it. Meeting actions (done, likes) keep working.
const AGENDA_ID = 'closed-lock-agenda-606';
const ME = { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', securityCode: '1234', secretGuid: '550e8400-e29b-41d4-a716-446655440000', isRegistered: true };
const HOUR = 60 * 60 * 1000;

const CLOSED_HINT = 'Die Agenda ist geschlossen: Agendapunkte können nicht mehr geändert werden';

interface SetupOptions {
  creator: string;
  hoursAhead: number;
}

async function setup(page: Page, { creator, hoursAhead }: SetupOptions) {
  let agenda: any = {
    _id: AGENDA_ID,
    title: 'Sperr-Test',
    isArchived: false,
    createdBy: creator,
    date: new Date(Date.now() + hoursAhead * HOUR).toISOString(),
    closeBeforeHours: 12,
    items: [
      { _id: 'item-1', title: 'Mein Punkt', description: 'Von mir', createdBy: 'user-1', author: 'Max Mustermann', completed: false, pinned: false, upvotes: [] },
      { _id: 'item-2', title: 'Annas Punkt', createdBy: 'user-2', author: 'Anna Schmidt', completed: false, pinned: false, upvotes: [] },
    ],
    attendees: [
      { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', cardColor: '#0a4b7c', isRegistered: true },
      { id: 'user-2', _id: 'user-2', name: 'Anna Schmidt', cardColor: '#8b0000' },
    ],
  };
  const puts: any[] = [];

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('/audits')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (url.includes('/user-agendas')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([agenda]) });
    if (url.includes('/user-stats')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"agendasCount":1,"totalItemsContributed":0}' });
    if (url.includes('/verify')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: ME }) });
    if (req.method() === 'PUT' && url.endsWith(`/api/agendas/${AGENDA_ID}`)) {
      const body = req.postDataJSON() || {};
      puts.push(body);
      agenda = { ...agenda, ...body };
    }
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agenda) });
  });

  await page.addInitScript(([me, id]) => {
    localStorage.setItem('flashagenda_pwa_banner_dismissed', 'true');
    localStorage.setItem('flashagenda_last_user', JSON.stringify(me));
    localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(me));
  }, [ME, AGENDA_ID] as const);

  await page.goto(`/agenda/${AGENDA_ID}`);
  await expect(page.getByTestId('agenda-item-0')).toBeVisible();
  return { puts };
}

const card = (page: Page, title: string) =>
  page.locator('[data-testid^="agenda-item-"]', { hasText: title }).first();

test.describe('FlashAgenda - Closed agenda lock', () => {
  test('participant: own items can no longer be edited, moved or deleted; date is locked', async ({ page }) => {
    const { puts } = await setup(page, { creator: 'user-2', hoursAhead: 2 });

    await expect(page.getByText('Agenda ist geschlossen').first()).toBeVisible();
    await expect(page.locator('button[title="Neuen Agendapunkt hinzufügen"]')).toHaveCount(0);

    const mine = card(page, 'Mein Punkt');
    for (const id of ['edit-item', 'delete-item', 'transfer-item']) {
      const btn = mine.locator(`[data-testid^="${id}-"]`);
      await btn.scrollIntoViewIfNeeded();
      await expect(btn).toBeDisabled();
      await expect(btn).toHaveAttribute('title', CLOSED_HINT);
    }

    // Date: no way to open the picker
    const lock = page.getByTestId('agenda-date-locked');
    await lock.scrollIntoViewIfNeeded();
    await expect(lock).toBeVisible();
    await expect(page.locator('button[aria-label="Edit Date"]')).toHaveCount(0);
    await expect(page.locator('.p-calendar input').first()).toBeDisabled();

    // Meeting actions still work
    await mine.locator('button[title="Als besprochen markieren"]').click();
    await expect.poll(() => puts.length).toBeGreaterThan(0);
    const sent = puts.at(-1);
    expect(sent.items.find((i: any) => i._id === 'item-1').completed).toBe(true);
    expect(sent.items.find((i: any) => i._id === 'item-1').title).toBe('Mein Punkt');
  });

  test('creator: items are frozen too, and moving the date keeps the agenda closed', async ({ page }) => {
    const { puts } = await setup(page, { creator: 'user-1', hoursAhead: 2 });

    for (const title of ['Mein Punkt', 'Annas Punkt']) {
      const edit = card(page, title).locator('[data-testid^="edit-item-"]');
      await edit.scrollIntoViewIfNeeded();
      await expect(edit).toBeDisabled();
      await expect(card(page, title).locator('[data-testid^="delete-item-"]')).toBeDisabled();
    }

    // The creator may still move the date; the agenda is sent as closed with it
    await expect(page.getByTestId('agenda-date-locked')).toHaveCount(0);
    const editDate = page.locator('button[aria-label="Edit Date"]');
    await editDate.scrollIntoViewIfNeeded();
    await editDate.click();
    const panel = page.locator('.p-datepicker').last();
    await expect(panel).toBeVisible();
    await panel.locator('.p-datepicker-next').first().click();
    await panel.locator('td:not(.p-datepicker-other-month) span:not(.p-disabled)', { hasText: /^15$/ }).first().click();

    await expect.poll(() => puts.find((p) => p.date !== undefined)).toBeTruthy();
    const datePut = puts.find((p) => p.date !== undefined);
    expect(datePut.isManuallyClosed).toBe(true);

    await page.keyboard.press('Escape');
    await expect(page.getByText('Agenda ist geschlossen').first()).toBeVisible();
    await expect(page.locator('button[title="Neuen Agendapunkt hinzufügen"]')).toHaveCount(0);

    // Standard items cannot be switched on a closed agenda
    await expect(page.getByTestId('standard-items-setting').locator('.p-inputswitch')).toHaveClass(/p-disabled/);
  });

  test('open agenda: own items stay editable and the date can be changed', async ({ page }) => {
    await setup(page, { creator: 'user-2', hoursAhead: 72 });

    await expect(page.locator('button[title="Neuen Agendapunkt hinzufügen"]')).toBeVisible();
    const edit = card(page, 'Mein Punkt').locator('[data-testid^="edit-item-"]');
    await edit.scrollIntoViewIfNeeded();
    await expect(edit).toBeEnabled();
    await expect(edit).toHaveAttribute('title', 'Titel & Beschreibung bearbeiten');
    await expect(page.locator('button[aria-label="Edit Date"]')).toHaveCount(1);
    await expect(page.getByTestId('agenda-date-locked')).toHaveCount(0);
  });
});
