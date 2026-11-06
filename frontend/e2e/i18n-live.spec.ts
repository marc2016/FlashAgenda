import { test, expect } from '@playwright/test';

// The live presentation follows the UI language; user content stays as written.
test.use({ locale: 'en-US' });

test.describe('i18n - live presentation in English', () => {
  const baseAgenda = {
    _id: 'i18n-live-agenda',
    title: 'Stammtisch Panels',
    date: '2026-06-01T10:00:00.000Z',
    location: { name: 'Brauhaus am Markt, Köln', lat: 50.94, lng: 6.96 },
    isArchived: false,
    liveMeetingActive: true,
    liveMeetingStatus: 'in_progress',
    liveMeetingPhase: 'agenda_items',
    liveMeetingCurrentItemIndex: 0,
    liveMeetingCurrentAttendeeIndex: 0,
    liveMeetingElapsedSeconds: 30,
    liveMeetingPaused: false,
    items: [
      {
        _id: 'item-1',
        title: 'Architektur & Sync-Konzept',
        description: 'Diskussion der neuen Architektur.',
        author: 'Max Mustermann',
        createdBy: 'user-1',
        durationSeconds: 0,
        completed: false,
        pinned: false,
        upvotes: ['user-1'],
        poll: {
          question: 'Architektur freigeben?',
          options: [
            { id: 'opt-1', text: 'Ja', votes: ['user-1'] },
            { id: 'opt-2', text: 'Nein', votes: [] }
          ]
        },
        comments: [
          { id: 'c-1', author: 'Anna Schmidt', createdBy: 'user-2', text: 'Sieht gut aus!', createdAt: new Date().toISOString() }
        ]
      },
      {
        _id: 'item-2',
        title: 'Zweiter Punkt',
        author: 'Anna Schmidt',
        createdBy: 'user-2',
        durationSeconds: 0,
        completed: true,
        pinned: false,
        upvotes: []
      }
    ],
    attendees: [
      { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', email: 'max@flashagenda.de', cardColor: '#0a4b7c', attendanceStatus: 'present', lastSeen: new Date().toISOString() },
      { id: 'user-2', _id: 'user-2', name: 'Anna Schmidt', cardColor: '#8b0000', attendanceStatus: 'absent' }
    ]
  };

  const setupMock = async (page: any, overrides: Record<string, unknown> = {}) => {
    let agendaState = JSON.parse(JSON.stringify({ ...baseAgenda, ...overrides }));

    await page.route('**/api/**', async (route: any) => {
      const url = route.request().url();
      const method = route.request().method();

      if (url.includes('/audits') || url.includes('/audit-log')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([]) });
      } else if (url.includes('/user-stats')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ agendasCount: 1, totalItemsContributed: 1 }) });
      } else if (url.includes('/user-agendas')) {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([agendaState]) });
      } else if (method === 'PATCH' || method === 'PUT') {
        const postData = route.request().postDataJSON() || {};
        agendaState = { ...agendaState, ...postData };
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agendaState) });
      } else {
        await route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agendaState) });
      }
    });

    await page.addInitScript(() => {
      const user = JSON.stringify({ id: 'user-1', _id: 'user-1', name: 'Max Mustermann' });
      localStorage.setItem('flashagenda_last_user', user);
      localStorage.setItem('flashagenda_i18n-live-agenda_user', user);
    });
  };

  const openPresentation = async (page: any) => {
    await page.goto('/agenda/i18n-live-agenda');
    const dialog = page.locator('.live-meeting-dialog');
    await expect(dialog).toBeVisible();
    return dialog;
  };

  test('agenda item phase: header, controls and panels are English, content unchanged', async ({ page }) => {
    await setupMock(page);
    const dialog = await openPresentation(page);

    await expect(page.getByTestId('item-timer-display')).toContainText('Item');
    await expect(page.getByTestId('session-timer-display')).toContainText('Total');
    await expect(page.getByTestId('session-timer-display')).not.toContainText('Gesamt');
    await expect(dialog.getByText('Item 1 of 2')).toBeVisible();
    await expect(dialog.getByText('TOP 1 von 2')).toHaveCount(0);

    await expect(page.getByTestId('open-all-tops-drawer-btn')).toHaveText(/All items/);
    await expect(page.getByTestId('next-top-btn')).toHaveText(/Done & next/);
    await expect(page.getByTestId('toggle-session-timer-btn')).toHaveText(/Pause/);
    await expect(page.getByTestId('prev-top-btn')).toHaveAttribute('aria-label', 'Previous item');
    await expect(page.getByTestId('close-live-meeting-btn')).toHaveAttribute('aria-label', 'Leave meeting mode');
    await expect(page.getByTestId('item-likes-container')).toContainText('Thumbs up from:');
    await expect(dialog.getByText('Meeting decision / note')).toBeVisible();
    await expect(dialog.locator('textarea[placeholder*="Write a short decision"]')).toBeVisible();
    await expect(dialog.getByText('1 vote (100%)')).toBeVisible();
    await expect(dialog.getByText('0 votes (0%)')).toBeVisible();
    await expect(dialog.getByText('Comments (1)')).toBeVisible();

    for (const german of ['Abhaken & Weiter', 'Alle TOPs', 'Daumen hoch von:', 'Sitzungsbeschluss / Notiz', '1 Stimme', 'Kommentare (1)']) {
      await expect(dialog.getByText(german)).toHaveCount(0);
    }

    // User content stays as written
    await expect(dialog.locator('h2', { hasText: 'Architektur & Sync-Konzept' })).toBeVisible();
    await expect(dialog.getByText('Diskussion der neuen Architektur.')).toBeVisible();
    await expect(dialog.getByText('Architektur freigeben?')).toBeVisible();
    await expect(dialog.getByText('Sieht gut aus!')).toBeVisible();

    await page.getByTestId('toggle-session-timer-btn').click();
    await expect(page.getByTestId('paused-indicator')).toContainText('PAUSED');
    await expect(page.getByTestId('toggle-session-timer-btn')).toHaveText(/Resume/);
  });

  test('intro and roll call phases are English', async ({ page }) => {
    await setupMock(page, { liveMeetingPhase: 'intro' });
    const dialog = await openPresentation(page);

    await expect(page.getByTestId('start-rollcall-btn')).toHaveText(/Check attendance/);
    await expect(page.getByTestId('start-items-direct-btn')).toHaveText(/Go straight to items/);
    await expect(dialog.getByText('Agenda items', { exact: true })).toBeVisible();
    // en-GB date format instead of German dots
    await expect(dialog.getByText(/01\/06\/2026 · \d\d:\d\d/)).toBeVisible();
    await expect(dialog.getByText('Anwesenheit prüfen')).toHaveCount(0);

    await page.getByTestId('start-rollcall-btn').click();
    await expect(dialog.getByText('Roll call')).toBeVisible();
    await expect(dialog.getByText('Person 1 of 2')).toBeVisible();
    await expect(page.getByTestId('attendance-present-btn')).toHaveText(/Present/);
    await expect(dialog.getByText('Last online')).toBeVisible();
    await expect(dialog.getByText('Online now')).toBeVisible();
    await expect(dialog.getByText('1 item', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Anwesenheitsabfrage')).toHaveCount(0);
    await expect(dialog.getByText('Zuletzt online')).toHaveCount(0);
  });

  test('roll call overview and summary are English', async ({ page }) => {
    await setupMock(page, { liveMeetingPhase: 'roll_call_summary' });
    const dialog = await openPresentation(page);

    await expect(dialog.getByText('Attendance overview')).toBeVisible();
    await expect(dialog.getByText('1 present')).toBeVisible();
    await expect(dialog.getByText('1 absent')).toBeVisible();
    await expect(dialog.getByText('Rate: 50%')).toBeVisible();
    await expect(page.getByTestId('start-agenda-items-btn')).toHaveText(/Start agenda/);
    await expect(dialog.getByText('Anwesenheits-Übersicht')).toHaveCount(0);

  });

  test('summary phase is English', async ({ page }) => {
    await setupMock(page, { liveMeetingPhase: 'summary' });
    const dialog = await openPresentation(page);

    await expect(dialog.getByText('Meeting completed!')).toBeVisible();
    await expect(dialog.getByText('Time per agenda item')).toBeVisible();
    await expect(dialog.locator('th', { hasText: 'Duration' })).toBeVisible();
    await expect(page.getByTestId('copy-protocol-btn')).toHaveText(/Copy minutes/);
    await expect(page.getByTestId('finish-live-meeting-btn')).toHaveText(/Finish meeting for good/);
    await expect(page.getByTestId('return-from-meeting-btn')).toHaveText(/Back to agenda/);
    await expect(dialog.getByText('Sitzung abgeschlossen!')).toHaveCount(0);
    await expect(dialog.getByText('Besprochen')).toHaveCount(0);
    // Item titles stay unchanged
    await expect(dialog.locator('td', { hasText: 'Zweiter Punkt' })).toBeVisible();
  });
});
