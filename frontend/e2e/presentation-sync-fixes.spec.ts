import { test, expect, type Page } from '@playwright/test';

// Regression tests for the presentation:
// - the total time is not counted twice on every step
// - changes made offline arrive as one update, no replay of single steps
// - a running presentation is shown even with open item transfers
// - each item shows when it was created
const AGENDA_ID = 'presentation-sync-808';
const ME = { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', securityCode: '1111', secretGuid: '550e8400-e29b-41d4-a716-446655440001', isRegistered: true };

function baseAgenda(overrides: any = {}) {
  const now = Date.now();
  return {
    _id: AGENDA_ID,
    title: 'Sync-Test',
    date: new Date(now - 5 * 60 * 1000).toISOString(),
    isArchived: false,
    createdBy: 'user-1',
    liveMeetingActive: true,
    liveMeetingStatus: 'in_progress',
    liveMeetingPhase: 'intro',
    liveMeetingPaused: false,
    liveMeetingElapsedSeconds: 0,
    liveMeetingStartedAt: new Date(now).toISOString(),
    liveMeetingCurrentItemIndex: 0,
    items: [
      { _id: 'i1', title: 'Erster Punkt', createdBy: 'user-1', author: 'Max Mustermann', upvotes: [], createdAt: '2026-11-28T18:30:00.000Z' },
      { _id: 'i2', title: 'Zweiter Punkt', createdBy: 'user-2', author: 'Anna Schmidt', upvotes: [] },
      { _id: 'i3', title: 'Dritter Punkt', createdBy: 'user-2', author: 'Anna Schmidt', upvotes: [] },
      { _id: 'i4', title: 'Vierter Punkt', createdBy: 'user-2', author: 'Anna Schmidt', upvotes: [] },
    ],
    attendees: [
      { id: 'user-1', name: 'Max Mustermann', cardColor: '#0a4b7c', attendanceStatus: 'unconfirmed' },
      { id: 'user-2', name: 'Anna Schmidt', cardColor: '#8b0000', attendanceStatus: 'unconfirmed' },
    ],
    ...overrides,
  };
}

async function setup(page: Page, agendaInit: any) {
  let agenda = agendaInit;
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
  return { puts, getAgenda: () => agenda };
}

const sessionSeconds = async (page: Page) => {
  const text = (await page.getByTestId('session-timer-display').innerText()).trim();
  const [m, s] = text.split(/\s+/).pop()!.split(':').map(Number);
  return m * 60 + s;
};

test.describe('FlashAgenda - Presentation sync fixes', () => {
  test('the total time is not counted twice when moving through the meeting', async ({ page }) => {
    await page.clock.install({ time: Date.now() });
    const { puts } = await setup(page, baseAgenda());
    await page.goto(`/agenda/${AGENDA_ID}`);
    await expect(page.getByTestId('meeting-welcome')).toBeVisible();

    await page.clock.fastForward(60_000);
    await page.getByTestId('start-rollcall-btn').click();
    await page.clock.fastForward(60_000);
    await page.getByTestId('attendance-present-btn').click();
    await page.clock.fastForward(60_000);
    await page.getByTestId('attendance-present-btn').click();
    await page.clock.fastForward(60_000);

    // Four minutes passed; before the fix every step added the running time once more
    await expect.poll(() => sessionSeconds(page)).toBeGreaterThanOrEqual(238);
    expect(await sessionSeconds(page)).toBeLessThanOrEqual(245);

    // Every saved checkpoint comes with a fresh start mark
    const clockWrites = puts.filter((p) => p.liveMeetingElapsedSeconds !== undefined);
    expect(clockWrites.length).toBeGreaterThan(0);
    for (const p of clockWrites) {
      if (p.liveMeetingPaused === true || p.liveMeetingActive === false) continue;
      expect(p.liveMeetingStartedAt).toBeTruthy();
    }
    const last = clockWrites.at(-1);
    expect(last.liveMeetingElapsedSeconds).toBeGreaterThanOrEqual(175);
    expect(last.liveMeetingElapsedSeconds).toBeLessThanOrEqual(185);
  });

  test('items changed offline are sent as one update, without replaying single steps', async ({ page, context }) => {
    const { puts } = await setup(page, baseAgenda({ liveMeetingPhase: 'agenda_items' }));
    await page.goto(`/agenda/${AGENDA_ID}`);
    const heading = page.locator('.live-meeting-dialog h2');
    await expect(heading).toHaveText('Erster Punkt');
    const before = puts.length;

    await context.setOffline(true);
    const next = page.getByTestId('next-top-btn');
    for (const title of ['Zweiter Punkt', 'Dritter Punkt', 'Vierter Punkt']) {
      await next.click();
      await expect(heading).toHaveText(title);
    }
    expect(puts.length).toBe(before);

    // Record every heading the presentation shows after going online
    await page.evaluate(() => {
      (window as any).__titles = [];
      const record = () => {
        const t = document.querySelector('.live-meeting-dialog h2')?.textContent || '';
        const list = (window as any).__titles as string[];
        if (list[list.length - 1] !== t) list.push(t);
      };
      new MutationObserver(record).observe(document.body, { subtree: true, childList: true, characterData: true });
    });
    await context.setOffline(false);

    await expect.poll(() => puts.length - before, { timeout: 10_000 }).toBeGreaterThan(0);
    await page.waitForTimeout(1500);
    const synced = puts.slice(before);
    expect(synced).toHaveLength(1);
    expect(synced[0].liveMeetingCurrentItemIndex).toBe(3);
    expect(synced[0].items.filter((i: any) => i.completed).map((i: any) => i._id)).toEqual(['i1', 'i2', 'i3']);

    await expect(heading).toHaveText('Vierter Punkt');
    const titles: string[] = await page.evaluate(() => (window as any).__titles);
    expect(titles.filter((t) => t && t !== 'Vierter Punkt')).toEqual([]);
  });

  test('a running presentation opens before open transfers, also on a closed agenda', async ({ page }) => {
    const agenda = baseAgenda({
      liveMeetingPhase: 'agenda_items',
      isManuallyClosed: true,
    });
    agenda.items[1].transferredTo = { toUserId: 'user-1', toUserName: 'Max Mustermann', fromUserId: 'user-2', fromUserName: 'Anna Schmidt', status: 'pending' };
    await setup(page, agenda);
    await page.goto(`/agenda/${AGENDA_ID}`);

    await expect(page.locator('.live-meeting-dialog')).toBeVisible();
    await expect(page.locator('.p-dialog', { hasText: 'Übertragene Agendapunkte' })).toHaveCount(0);

    // Leaving the presentation shows the transfers
    await page.locator('.live-meeting-dialog button[aria-label="Close"], .live-meeting-dialog .p-dialog-header-close, .live-meeting-dialog button:has(.pi-times)').first().click();
    await expect(page.locator('.live-meeting-dialog')).toHaveCount(0);
    await expect(page.locator('.p-dialog', { hasText: 'Übertragene Agendapunkte' })).toBeVisible();
  });

  test('the presentation shows when an item was created', async ({ page }) => {
    await setup(page, baseAgenda({ liveMeetingPhase: 'agenda_items' }));
    await page.goto(`/agenda/${AGENDA_ID}`);
    const created = page.getByTestId('item-created-at');
    await expect(created).toBeVisible();
    const expected = await page.evaluate(() => {
      const d = new Date('2026-11-28T18:30:00.000Z');
      const p = (n: number) => String(n).padStart(2, '0');
      return `${p(d.getDate())}.${p(d.getMonth() + 1)}.${d.getFullYear()} · ${p(d.getHours())}:${p(d.getMinutes())} Uhr`;
    });
    await expect(created).toHaveText(expected);

    // Items without a creation date show no empty line
    await page.getByTestId('next-top-btn').click();
    await expect(page.locator('.live-meeting-dialog h2')).toHaveText('Zweiter Punkt');
    await expect(page.getByTestId('item-created-at')).toHaveCount(0);
  });
});
