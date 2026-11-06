import { test, expect, type Page } from '@playwright/test';

const agendaId = 'language-switch-agenda-606';
const agendaTitle = 'Stammtisch Überraschung';

const mockApi = async (page: Page) => {
  const agenda = {
    _id: agendaId,
    title: agendaTitle,
    date: new Date(Date.now() + 7 * 24 * 3600 * 1000).toISOString(),
    location: { name: 'Köln', lat: 50.94, lng: 6.96 },
    attendees: [{ id: 'user-lang-1', name: 'Lea Lang', email: 'lea@example.com', cardColor: '#1e293b', securityCode: '2222' }],
    items: [],
  };
  await page.route('**/api/**', async (route) => {
    const url = route.request().url();
    if (url.includes('/user-stats')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ agendasCount: 1, totalItemsContributed: 0 }) });
    } else if (url.includes('/user-agendas')) {
      await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([agenda]) });
    } else if (url.includes('/achievements')) {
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
    const user = { id: 'user-lang-1', name: 'Lea Lang', email: 'lea@example.com', cardColor: '#1e293b', securityCode: '2222' };
    localStorage.setItem('flashagenda_last_user', JSON.stringify(user));
    localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(user));
  }, agendaId);
};

const switchOf = (page: Page) => page.getByTestId('language-switch');
const option = (page: Page, lang: 'DE' | 'EN') => switchOf(page).getByRole('button', { name: lang, exact: true });

test.describe('FlashAgenda - Sprachumschaltung', () => {
  test.beforeEach(async ({ page }) => {
    await mockApi(page);
  });

  test.describe('deutscher Browser', () => {
    test.use({ locale: 'de-DE' });

    test('startet auf Deutsch', async ({ page }) => {
      await page.goto(`/agenda/${agendaId}`);
      await expect(option(page, 'DE')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('lang', 'de');
    });

    test('Umschalten wirkt sofort und bleibt nach Neuladen', async ({ page }) => {
      await page.goto(`/agenda/${agendaId}`);
      await option(page, 'EN').click();
      await expect(option(page, 'EN')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(switchOf(page)).toHaveAttribute('aria-label', 'Language');

      await page.reload();
      await expect(option(page, 'EN')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    });

    test('Agenda-Titel bleibt unverändert', async ({ page }) => {
      await page.goto(`/agenda/${agendaId}`);
      const heading = page.locator('h1').first();
      const before = await heading.textContent();
      await option(page, 'EN').click();
      await expect(heading).toHaveText(before || '');
    });
  });

  test.describe('anderer Browser', () => {
    test.use({ locale: 'fr-FR' });

    test('startet auf Englisch', async ({ page }) => {
      await page.goto(`/agenda/${agendaId}`);
      await expect(option(page, 'EN')).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    });
  });

  test.describe('Platzierung', () => {
    test('steht auf der Startseite neben „FlashAgenda“', async ({ page }) => {
      await page.goto('/');
      const heading = page.getByRole('heading', { name: 'FlashAgenda', exact: true });
      const headingBox = await heading.boundingBox();
      const switchBox = await switchOf(page).boundingBox();
      expect(headingBox && switchBox).toBeTruthy();
      expect(switchBox!.x).toBeGreaterThanOrEqual(headingBox!.x + headingBox!.width - 1);
      expect(Math.abs(switchBox!.y + switchBox!.height / 2 - (headingBox!.y + headingBox!.height / 2))).toBeLessThan(headingBox!.height);
    });

    test('Agenda-Seite: rechts in der Titelzeile, nicht in der schwarzen Leiste, ohne horizontales Scrollen', async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(`/agenda/${agendaId}`);
      const sw = switchOf(page);
      await expect(sw).toBeVisible();
      const box = await sw.boundingBox();
      expect(box!.x + box!.width).toBeLessThanOrEqual(390);
      const titleBox = await page.locator('h1').first().boundingBox();
      expect(box!.x).toBeGreaterThan(titleBox!.x);
      // The black action bar is fixed at the top; the switch must sit below it in the title row
      expect(box!.y).toBeGreaterThan(40);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBeLessThanOrEqual(0);
    });
  });
});
