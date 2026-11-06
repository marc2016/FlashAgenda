import { test, expect, type Page } from '@playwright/test';

// Server responses carry a `code`; the UI shows the text for that code in the UI language.
const openAdminLogin = async (page: Page, buttonTitle: string) => {
  await page.goto('/');
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await page.evaluate((title) => {
    (document.querySelector(`button[title="${title}"]`) as HTMLElement | null)?.click();
  }, buttonTitle);
};

const submitWrongPassword = async (page: Page, submitLabel: string) => {
  const passwordInput = page.locator('input[type="password"]');
  await passwordInput.click();
  await passwordInput.pressSequentially('wrongpassword', { delay: 20 });
  await page.locator(`.p-dialog button:has-text("${submitLabel}")`).click({ force: true });
};

test.describe('FlashAgenda - Server-Meldungen in der gewählten Sprache', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('**/api/admin/login*', (route) =>
      route.fulfill({
        status: 401,
        contentType: 'application/json',
        body: JSON.stringify({ code: 'ADMIN_PASSWORD_WRONG', message: 'Falsches Admin-Passwort' }),
      })
    );
  });

  test.describe('englische Oberfläche', () => {
    test.use({ locale: 'en-US' });

    test('known code is shown in English', async ({ page }) => {
      await openAdminLogin(page, 'Admin area');
      await expect(page.getByText('Administrator login')).toBeVisible();
      await submitWrongPassword(page, 'Log in');
      const error = page.locator('.p-dialog .text-red-400');
      await expect(error).toHaveText('Wrong admin password');
      await expect(error).not.toContainText('Falsches');
    });

    test('unknown code falls back to the server message', async ({ page }) => {
      await page.route('**/api/admin/login*', (route) =>
        route.fulfill({
          status: 401,
          contentType: 'application/json',
          body: JSON.stringify({ code: 'SOMETHING_NEW', message: 'Neue Servermeldung' }),
        })
      );
      await openAdminLogin(page, 'Admin area');
      await submitWrongPassword(page, 'Log in');
      await expect(page.locator('.p-dialog .text-red-400')).toHaveText('Neue Servermeldung');
    });
  });

  test.describe('deutsche Oberfläche', () => {
    test.use({ locale: 'de-DE' });

    test('known code is shown in German', async ({ page }) => {
      await openAdminLogin(page, 'Admin-Verwaltung');
      await submitWrongPassword(page, 'Anmelden');
      await expect(page.locator('.p-dialog .text-red-400')).toHaveText('Falsches Admin-Passwort');
    });
  });
});
