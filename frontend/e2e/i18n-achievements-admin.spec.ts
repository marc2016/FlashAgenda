import { test, expect } from '@playwright/test';

// English UI (browser language en-US): achievement texts are translated by id even though the
// backend still sends German titles/descriptions; the admin page follows the language too.
test.use({ locale: 'en-US' });

const mockUserId = 'test-user-i18n-1';
const mockUserName = 'Super Mario';
const agendaId = 'mock-agenda-i18n-1';

const ach = (over: Record<string, unknown>) => ({
  icon: 'mdi-trophy',
  target: 1,
  xp: 50,
  current: 1,
  unlocked: true,
  progressPercent: 100,
  ...over
});

const mockGlobalAchievements = {
  achievements: [
    ach({ id: 'creator_first', title: 'Pionier', description: 'Erste eigene Agenda ins Leben gerufen', category: 'creation' }),
    ach({ id: 'items_10', title: 'Ideenfeuerwerk', description: '10 Agendapunkte insgesamt beigesteuert', category: 'contributions' }),
    ach({ id: 'security_totp', title: 'Fort Knox', description: 'Mit Sicherheits-PIN oder dynamischem TOTP-Code geschützt', category: 'identity' }),
    // Unknown id (e.g. from a newer backend): the backend text is the fallback
    ach({ id: 'future_trophy', title: 'Zukunftspokal', description: 'Noch unbekannter Erfolg', category: 'community', unlocked: false, current: 0, progressPercent: 0 })
  ],
  unlockedCount: 3,
  totalCount: 4,
  totalXp: 200,
  rank: 'Planer',
  level: 2,
  nextRankAt: 6,
  pinnedAchievements: ['creator_first']
};

const mockAgendaAchievements = {
  agendaId,
  teamMilestones: [],
  personalAchievements: [
    ach({
      id: 'session_item_creator',
      title: 'Agenda-Impulsgeber',
      description: 'Mindestens einen Punkt zu dieser Agenda beigesteuert',
      category: 'session_personal',
      leaderboard: [{ userId: mockUserId, userName: mockUserName, count: 2, rank: 1, isCurrentUser: true, unlocked: true }]
    })
  ],
  dynamicLeaders: [
    ach({
      id: 'leader_points',
      title: 'Punkte-König',
      description: 'Hält aktuell die meisten eingereichten Agendapunkte in dieser Agenda',
      category: 'dynamic_leader',
      target: 3,
      current: 3,
      isDynamic: true,
      isCurrentUserLeader: true,
      leader: { userId: mockUserId, userName: mockUserName, count: 3 },
      gapToLeader: 0,
      leaderboard: [
        { userId: mockUserId, userName: mockUserName, count: 3, rank: 1, isCurrentUser: true, unlocked: true },
        { userId: 'other-user', userName: 'Luigi', count: 1, rank: 2, isCurrentUser: false, unlocked: true }
      ]
    })
  ],
  milestonesUnlocked: 0,
  totalMilestones: 0
};

const mockAgendaData = {
  _id: agendaId,
  title: 'Comic Hero Meeting',
  date: '2026-09-15T14:00:00.000Z',
  time: '14:00',
  attendees: [
    { id: mockUserId, name: mockUserName, cardColor: '#8b0000', attendanceStatus: 'present', pinnedAchievements: ['creator_first'] },
    { id: 'other-user', name: 'Luigi', attendanceStatus: 'present', cardColor: '#006400' }
  ],
  items: []
};

const json = (body: unknown) => ({ status: 200, contentType: 'application/json', body: JSON.stringify(body) });

test.describe('i18n - achievements in English', () => {
  test.beforeEach(async ({ context, page }) => {
    await context.route(/\/socket\.io/, (route) => route.abort());
    await context.route(/\/api\/agendas\/.*\/ping/, (route) => route.fulfill(json({ success: true })));
    await context.route(/\/api\/agendas\/.*\/audits/, (route) => route.fulfill(json([])));
    await context.route(/\/api\/agendas\/user-stats/, (route) => route.fulfill(json({ agendasCount: 1, totalItemsContributed: 0 })));
    await context.route(/\/api\/agendas\/user-agendas/, (route) => route.fulfill(json([mockAgendaData])));
    await context.route(/\/api\/agendas\/user-achievements/, (route) => route.fulfill(json(mockGlobalAchievements)));
    await context.route(/\/api\/agendas\/[^/]+\/achievements/, (route) => route.fulfill(json(mockAgendaAchievements)));
    await context.route(new RegExp(`/api/agendas/${agendaId}(\\?.*)?$`), (route) => route.fulfill(json(mockAgendaData)));
    await context.route(/\/api\/agendas\/user-profile/, (route) => route.fulfill(json({ success: true })));

    await page.addInitScript(({ uid, name, id }) => {
      const userObj = { id: uid, name, cardColor: '#8b0000', pinnedAchievements: ['creator_first'] };
      localStorage.setItem('flashagenda_last_user', JSON.stringify(userObj));
      localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(userObj));
      localStorage.setItem('flashagenda_pwa_banner_dismissed', 'true');
      // Keep unlock toasts out of the way
      localStorage.setItem(`flashagenda_seen_${uid}_${id}`, JSON.stringify(['leader_points', 'session_item_creator']));
      localStorage.setItem(`flashagenda_seen_${uid}_global`, JSON.stringify(['creator_first', 'items_10', 'security_totp']));
    }, { uid: mockUserId, name: mockUserName, id: agendaId });
  });

  test('global achievements modal shows English titles, categories and rank', async ({ page }) => {
    await page.goto('/');
    await page.locator('#trophy-header-btn').click();

    const dialog = page.getByRole('dialog');
    await expect(dialog.getByText('TROPHY CABINET & ACHIEVEMENTS')).toBeVisible();
    await expect(dialog.getByText('Level 2 • Planner')).toBeVisible();
    await expect(dialog.getByText('Pioneer', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Brought your very first agenda to life')).toBeVisible();
    await expect(dialog.getByText('Idea Fireworks', { exact: true })).toBeVisible();
    await expect(dialog.getByText('3 of 4 achievements unlocked')).toBeVisible();
    // Unknown id falls back to the backend text
    await expect(dialog.getByText('Zukunftspokal')).toBeVisible();

    await expect(dialog.getByRole('button', { name: 'All', exact: true })).toBeVisible();
    await dialog.getByRole('button', { name: 'Contributions', exact: true }).click();
    await expect(dialog.getByText('Idea Fireworks', { exact: true })).toBeVisible();
    await expect(dialog.getByText('Pioneer', { exact: true })).toHaveCount(0);

    for (const german of ['TROPHÄENSAMMLUNG & ERFOLGE', 'Pionier', 'Ideenfeuerwerk', 'Erste eigene Agenda ins Leben gerufen', 'Beiträge', 'Planer']) {
      await expect(dialog.getByText(german, { exact: true })).toHaveCount(0);
    }
    await expect(dialog.getByRole('button', { name: 'Close', exact: true })).toBeVisible();
  });

  test('agenda banner and leaderboard show English texts', async ({ page }) => {
    await page.goto(`/agenda/${agendaId}`);

    await expect(page.getByText('Agenda Achievements & Challenge Trophies')).toBeVisible();
    await expect(page.getByText('Item King').first()).toBeVisible();
    await expect(page.getByText('Currently holds the most submitted items in this agenda').first()).toBeVisible();
    await expect(page.getByText('Agenda Spark').first()).toBeVisible();
    await expect(page.getByText('Your achievements in this agenda')).toBeVisible();
    await expect(page.getByText('Punkte-König')).toHaveCount(0);
    await expect(page.getByText('Agenda-Impulsgeber')).toHaveCount(0);
    await expect(page.getByText('Agenda-Erfolge & Wanderpokale')).toHaveCount(0);

    await page.getByText('Item King').first().click();
    const leaderboard = page.locator('.p-dialog:has-text("Item King")');
    await expect(leaderboard).toBeVisible();
    await expect(leaderboard.getByText('Leaderboard', { exact: true })).toBeVisible();
    await expect(leaderboard.getByText('Leader: Super Mario (3 items)')).toBeVisible();
    await expect(leaderboard.getByText('1 item', { exact: true })).toBeVisible();
    await expect(leaderboard.getByText('Rangliste')).toHaveCount(0);
    await expect(leaderboard.getByText(/Spitzenreiter|Punkte/)).toHaveCount(0);
  });

  test('pinned badge tooltip is English', async ({ page }) => {
    await page.goto(`/agenda/${agendaId}`);
    const badge = page.locator('[data-testid="pinned-badge-creator_first"]').first();
    await expect(badge).toBeVisible();
    await expect(badge).toHaveAttribute('title', 'Pioneer (click for details)');
    await badge.click();
    await expect(page.locator('.comic-achievement-tooltip').getByText('Brought your very first agenda to life')).toBeVisible();
  });
});

test.describe('i18n - admin page in English', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('flashagenda_pwa_banner_dismissed', 'true');
      localStorage.setItem('flashagenda_admin_token', 'mock-admin-jwt-token');
    });
    await page.route('**/api/admin/agendas**', (route) =>
      route.fulfill(json([
        { _id: 'agenda-1', title: 'Team Sync Alpha', isArchived: false, items: [], attendees: [{ name: 'Max' }], createdAt: '2026-07-31T12:00:00.000Z' },
        { _id: 'agenda-2', title: 'Projekt Review Beta', isArchived: true, items: [], attendees: [{ name: 'Erika' }] }
      ]))
    );
  });

  test('admin dashboard texts are English', async ({ page }) => {
    await page.goto('/admin');

    await expect(page.getByText('FlashAgenda Admin')).toBeVisible();
    await expect(page.getByText('Overview and management of all stored agendas')).toBeVisible();
    await expect(page.getByPlaceholder('Search agendas by title or creator...')).toBeVisible();
    await expect(page.getByText('Total: 2 agendas')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Change password' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Log out' })).toBeVisible();
    await expect(page.getByText('Archived', { exact: true })).toBeVisible();
    await expect(page.getByText('Active', { exact: true })).toBeVisible();
    await expect(page.getByText('Unknown', { exact: true })).toBeVisible();
    // User content stays as it is
    await expect(page.getByText('Projekt Review Beta')).toBeVisible();
    await expect(page).toHaveTitle('Admin | FlashAgenda');

    for (const german of ['Übersicht und Verwaltung aller gespeicherten Agenden', 'Gesamt: 2 Agenden', 'Archiviert', 'Aktiv', 'Abmelden', 'Passwort ändern', 'Unbekannt']) {
      await expect(page.getByText(german, { exact: true })).toHaveCount(0);
    }

    await page.getByRole('button', { name: 'Delete' }).first().click();
    await expect(page.getByText('Delete agenda', { exact: true })).toBeVisible();
    await expect(page.getByText('Are you sure you want to permanently delete the agenda "Team Sync Alpha"? This cannot be undone.')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Yes, delete permanently' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel' }).click();

    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Change admin password')).toBeVisible();
    await expect(page.getByPlaceholder('New password (min. 4 characters)')).toBeVisible();
    await expect(page.getByText('Aktuelles Admin-Passwort')).toHaveCount(0);
  });
});

test.describe('i18n - browser notifications in English', () => {
  test('new item notification follows the UI language', async ({ page }) => {
    await page.addInitScript(() => {
      const calls: Array<{ title: string; body?: string }> = [];
      (window as any).__notifications = calls;
      class FakeNotification {
        static permission = 'granted';
        static requestPermission = async () => 'granted';
        constructor(title: string, options?: NotificationOptions) {
          calls.push({ title, body: options?.body });
        }
      }
      (window as any).Notification = FakeNotification;
    });
    await page.route('**/api/agendas/user-agendas**', (route) => route.fulfill(json([])));
    await page.goto('/');

    const calls = await page.evaluate(async () => {
      // Vite dev server serves the source module directly
      const mod = await import('/src/services/notificationService.ts');
      mod.notifyNewItem('Pizza bestellen', 'Luigi');
      mod.notifyNewItem('Pizza bestellen');
      return (window as any).__notifications;
    });

    expect(calls).toEqual([
      { title: 'FlashAgenda: New agenda item ⚡', body: '"Pizza bestellen" by Luigi' },
      { title: 'FlashAgenda: New agenda item ⚡', body: '"Pizza bestellen" was added.' }
    ]);
  });
});
