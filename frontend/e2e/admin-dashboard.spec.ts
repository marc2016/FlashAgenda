import { test, expect, type Page } from '@playwright/test';

// Admin dashboard actions: search, archive toggle, delete, password change, logout and auth errors.
const TOKEN = 'mock-admin-jwt-token';

const baseAgendas = () => [
  {
    _id: 'agenda-1',
    title: 'Team Sync Alpha',
    createdBy: 'Max',
    createdAt: '2026-07-31T12:00:00.000Z',
    isArchived: false,
    items: [{ title: 'A' }, { title: 'B' }],
    attendees: [{ name: 'Max' }, { name: 'Erika' }, { name: 'Lea' }]
  },
  {
    _id: 'agenda-2',
    title: 'Projekt Review Beta',
    isArchived: true,
    items: [],
    attendees: [{ name: 'Erika' }]
  }
];

async function setup(page: Page, options: { listStatus?: number } = {}) {
  const agendas = baseAgendas();
  const calls: { method: string; url: string; auth?: string; body?: any }[] = [];

  await page.addInitScript((token) => {
    localStorage.setItem('flashagenda_pwa_banner_dismissed', 'true');
    if (!localStorage.getItem('flashagenda_admin_token_set')) {
      localStorage.setItem('flashagenda_admin_token', token);
      localStorage.setItem('flashagenda_admin_token_set', '1');
    }
  }, TOKEN);

  await page.route('**/api/agendas/user-agendas**', (route) =>
    route.fulfill({ status: 200, contentType: 'application/json', body: '[]' })
  );

  await page.route('**/api/admin/**', async (route) => {
    const req = route.request();
    const url = new URL(req.url());
    const body = req.postData() ? JSON.parse(req.postData()!) : undefined;
    calls.push({ method: req.method(), url: url.pathname, auth: req.headers()['authorization'], body });

    if (url.pathname === '/api/admin/agendas' && req.method() === 'GET') {
      if (options.listStatus && options.listStatus !== 200) {
        return route.fulfill({ status: options.listStatus, contentType: 'application/json', body: '{}' });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agendas) });
    }
    const archive = url.pathname.match(/^\/api\/admin\/agendas\/([^/]+)\/archive$/);
    if (archive && req.method() === 'PUT') {
      const agenda = agendas.find((a) => a._id === archive[1])!;
      agenda.isArchived = !agenda.isArchived;
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agenda) });
    }
    const del = url.pathname.match(/^\/api\/admin\/agendas\/([^/]+)$/);
    if (del && req.method() === 'DELETE') {
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: del[1] }) });
    }
    if (url.pathname === '/api/admin/change-password') {
      if (body?.oldPassword !== 'admin123') {
        return route.fulfill({ status: 400, contentType: 'application/json', body: JSON.stringify({ message: 'Das aktuelle Admin-Passwort ist falsch' }) });
      }
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ token: 'new-token' }) });
    }
    return route.fulfill({ status: 404, body: '{}' });
  });

  return { calls };
}

const row = (page: Page, title: string) => page.locator('tbody tr', { hasText: title });

test.describe('FlashAgenda - Admin Dashboard actions', () => {
  test('lists agendas with creator, counts and status', async ({ page }) => {
    const { calls } = await setup(page);
    await page.goto('/admin');

    await expect(page).toHaveTitle(/Admin-Verwaltung/);
    await expect(page.getByText('Gesamt: 2 Agenden')).toBeVisible();
    const alpha = row(page, 'Team Sync Alpha');
    await expect(alpha).toContainText('Max');
    await expect(alpha).toContainText('Aktiv');
    await expect(alpha.locator('td').nth(3)).toHaveText('3');
    await expect(alpha.locator('td').nth(4)).toHaveText('2');
    // Without createdBy the first attendee is shown; without createdAt "Unbekannt"
    const beta = row(page, 'Projekt Review Beta');
    await expect(beta).toContainText('Erika');
    await expect(beta).toContainText('Unbekannt');
    await expect(beta).toContainText('Archiviert');
    expect(calls[0].auth).toBe(`Bearer ${TOKEN}`);
  });

  test('filters by title and by creator', async ({ page }) => {
    await setup(page);
    await page.goto('/admin');
    const search = page.getByPlaceholder('Agenda suchen nach Titel oder Ersteller...');

    await search.fill('beta');
    await expect(page.getByText('Gesamt: 1 Agenden')).toBeVisible();
    await expect(row(page, 'Projekt Review Beta')).toBeVisible();
    await expect(row(page, 'Team Sync Alpha')).toHaveCount(0);

    await search.fill('max');
    await expect(row(page, 'Team Sync Alpha')).toBeVisible();
    await expect(row(page, 'Projekt Review Beta')).toHaveCount(0);

    await search.fill('gibt es nicht');
    await expect(page.getByText('Keine Agenden gefunden.')).toBeVisible();
  });

  test('archives and reactivates an agenda', async ({ page }) => {
    const { calls } = await setup(page);
    await page.goto('/admin');
    const alpha = row(page, 'Team Sync Alpha');

    await alpha.getByRole('button', { name: 'Archivieren' }).click();
    await expect(alpha).toContainText('Archiviert');
    await expect(alpha.getByRole('button', { name: 'Aktivieren' })).toBeVisible();
    expect(calls.some((c) => c.method === 'PUT' && c.url === '/api/admin/agendas/agenda-1/archive')).toBe(true);

    await alpha.getByRole('button', { name: 'Aktivieren' }).click();
    await expect(alpha).toContainText('Aktiv');
  });

  test('deletes an agenda only after confirmation', async ({ page }) => {
    const { calls } = await setup(page);
    await page.goto('/admin');
    const beta = row(page, 'Projekt Review Beta');

    await beta.getByRole('button', { name: 'Löschen' }).click();
    const dialog = page.locator('.p-confirm-dialog');
    await expect(dialog).toContainText('Projekt Review Beta');
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(beta).toBeVisible();
    expect(calls.some((c) => c.method === 'DELETE')).toBe(false);

    await beta.getByRole('button', { name: 'Löschen' }).click();
    await page.locator('.p-confirm-dialog').getByRole('button', { name: 'Ja, dauerhaft löschen' }).click();
    await expect(beta).toHaveCount(0);
    await expect(page.getByText('Gesamt: 1 Agenden')).toBeVisible();
    expect(calls.some((c) => c.method === 'DELETE' && c.url === '/api/admin/agendas/agenda-2')).toBe(true);
  });

  test('shows an error for a wrong current password', async ({ page }) => {
    await setup(page);
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Passwort ändern' }).click();
    const dialog = page.locator('.p-dialog', { hasText: 'Admin-Passwort ändern' });
    await dialog.getByPlaceholder('Aktuelles Passwort').fill('falsch');
    await dialog.getByPlaceholder('Neues Passwort (min. 4 Zeichen)').fill('neu-1234');
    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await expect(dialog).toContainText('Das aktuelle Admin-Passwort ist falsch');
    expect(await page.evaluate(() => localStorage.getItem('flashagenda_admin_token'))).toBe(TOKEN);
  });

  test('changes the password and stores the new token', async ({ page }) => {
    const { calls } = await setup(page);
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Passwort ändern' }).click();
    const dialog = page.locator('.p-dialog', { hasText: 'Admin-Passwort ändern' });
    await dialog.getByPlaceholder('Aktuelles Passwort').fill('admin123');
    await dialog.getByPlaceholder('Neues Passwort (min. 4 Zeichen)').fill('neu-1234');
    await dialog.getByRole('button', { name: 'Speichern' }).click();

    await expect(dialog).toContainText('Passwort wurde erfolgreich geändert!');
    expect(calls.find((c) => c.url === '/api/admin/change-password')?.body).toEqual({ oldPassword: 'admin123', newPassword: 'neu-1234' });
    expect(await page.evaluate(() => localStorage.getItem('flashagenda_admin_token'))).toBe('new-token');
    await expect(dialog).toBeHidden({ timeout: 5000 });
  });

  test('logs out and returns to the home page', async ({ page }) => {
    await setup(page);
    await page.goto('/admin');
    await page.getByRole('button', { name: 'Abmelden' }).click();
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => localStorage.getItem('flashagenda_admin_token'))).toBeNull();
  });

  test('an invalid token sends the admin back home', async ({ page }) => {
    await setup(page, { listStatus: 403 });
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
    expect(await page.evaluate(() => localStorage.getItem('flashagenda_admin_token'))).toBeNull();
  });

  test('server errors are shown in the dashboard', async ({ page }) => {
    await setup(page, { listStatus: 500 });
    await page.goto('/admin');
    await expect(page.getByText('Fehler beim Laden der Agenden')).toBeVisible();
  });

  test('without token the dashboard redirects home', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('flashagenda_admin_token_set', '1'));
    await page.route('**/api/**', (route) => route.fulfill({ status: 200, contentType: 'application/json', body: '[]' }));
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/$/);
  });
});
