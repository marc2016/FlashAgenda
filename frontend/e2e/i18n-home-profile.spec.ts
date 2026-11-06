import { test, expect, type Page } from '@playwright/test';

const agendaId = 'i18n-home-profile-agenda-707';
const user = { id: 'user-i18n-1', name: 'Ella English', email: 'ella@example.com', cardColor: '#1e293b', securityCode: '3333' };

const mockApi = async (page: Page, { loggedIn }: { loggedIn: boolean }) => {
  const agenda = {
    _id: agendaId,
    title: 'Quarterly Kaffeeklatsch',
    date: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    attendees: [{ id: 'user-other', name: 'Otto Other', isRegistered: true }],
    items: [],
  };
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/user-stats')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ agendasCount: 2, totalItemsContributed: 5 }) });
    } else if (url.includes('/user-agendas')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([agenda]) });
    } else if (url.includes('/user-achievements')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ achievements: [], unlockedCount: 0, totalCount: 0, totalXp: 0, rank: '', level: 1, nextRankAt: 0, pinnedAchievements: [] }),
      });
    } else if (url.includes('/achievements')) {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ teamMilestones: [], personalAchievements: [], dynamicLeaders: [], milestonesUnlocked: 0, totalMilestones: 0 }),
      });
    } else if (url.includes('/passkeys/list')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    } else {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agenda) });
    }
  });
  if (loggedIn) {
    await page.addInitScript((u) => {
      localStorage.setItem('flashagenda_last_user', JSON.stringify(u));
    }, user);
  }
};

test.describe('FlashAgenda - English home & profile', () => {
  test.use({ locale: 'en-US' });

  test('home page shows English texts', async ({ page }) => {
    await mockApi(page, { loggedIn: true });
    await page.goto('/');

    await expect(page.locator('#start-agenda-btn')).toHaveText(/START AGENDA!/);
    await expect(page.getByText('Your agendas (1)')).toBeVisible();
    await expect(page.getByTestId('agenda-tab-upcoming')).toContainText('Upcoming');
    await expect(page.getByTestId('agenda-status')).toHaveText('UPCOMING');
    await expect(page.locator('#code-login-header-btn')).toHaveAttribute('title', 'Sign in with one-time code / PIN');

    await expect(page.getByText('AGENDA STARTEN!')).toHaveCount(0);
    await expect(page.getByText('Deine Agenden', { exact: false })).toHaveCount(0);
    await expect(page.getByText('ANSTEHEND')).toHaveCount(0);
  });

  test('code login dialog is in English', async ({ page }) => {
    await mockApi(page, { loggedIn: false });
    await page.goto('/');
    await page.locator('#code-login-header-btn').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('Sign in with one-time code')).toBeVisible();
    await expect(dialog.getByText('Enter your security code.')).toBeVisible();
    await expect(dialog.locator('#submit-code-login-btn')).toHaveText(/SIGN IN/);
    await expect(dialog.getByText('Mit Einmal-Code anmelden')).toHaveCount(0);
    await expect(dialog.getByText('Gib deinen Sicherheitscode ein.')).toHaveCount(0);
  });

  test('profile dialog is in English', async ({ page }) => {
    await mockApi(page, { loggedIn: true });
    await page.goto('/');
    await page.getByTitle('My user profile & pass').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText("That's you")).toBeVisible();
    await expect(dialog.getByText('2 joined')).toBeVisible();
    await expect(dialog.getByText('5 created')).toBeVisible();
    await expect(dialog.getByText('GLOBAL TROPHIES')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Close' })).toBeVisible();

    await expect(dialog.getByText('Das bist du')).toHaveCount(0);
    await expect(dialog.getByText('Beigetreten', { exact: false })).toHaveCount(0);
    await expect(dialog.getByText('GLOBALE TROPHÄEN')).toHaveCount(0);
  });

  test('identification dialog on an agenda is in English', async ({ page }) => {
    await mockApi(page, { loggedIn: false });
    await page.goto(`/agenda/${agendaId}`);

    const dialog = page.getByRole('dialog').filter({ hasText: 'Who are you?' });
    await expect(dialog).toBeVisible();
    await expect(dialog.getByText('Pick your name from the list:')).toBeVisible();
    await expect(dialog.getByPlaceholder('Your name')).toBeVisible();
    await expect(dialog.getByRole('button', { name: 'Cancel' })).toBeVisible();

    await expect(page.getByText('Wer bist du?')).toHaveCount(0);
    await expect(page.getByText('Trage dich neu ein:')).toHaveCount(0);

    // Registered person: the security code dialog opens in English too
    await dialog.getByRole('button', { name: 'Otto Other' }).click();
    await expect(page.getByText('Confirm security code')).toBeVisible();
    await expect(page.getByPlaceholder('4-digit code')).toBeVisible();
    await expect(page.getByText('Sicherheitscode bestätigen')).toHaveCount(0);
  });
});
