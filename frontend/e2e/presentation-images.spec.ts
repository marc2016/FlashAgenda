import { test, expect, type Page } from '@playwright/test';

// Images in the presentation can be enlarged: tap to open, page through, close.
const AGENDA_ID = 'presentation-images-909';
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


const RED = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="red"/></svg>');
const BLUE = 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="400"><rect width="300" height="400" fill="blue"/></svg>');
const GREEN_PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';

function imageAgenda() {
  const agenda: any = baseAgenda({ liveMeetingPhase: 'agenda_items' });
  // Legacy single image that is also in the list: shown once
  agenda.items[0].imageUrl = RED;
  agenda.items[0].imageUrls = [RED, BLUE];
  agenda.items[0].comments = [
    { id: 'c1', author: 'Anna Schmidt', text: 'Foto vom Platz', createdAt: new Date().toISOString(), attachments: [
      { name: 'platz.png', url: GREEN_PNG, type: 'image/png', size: 70 },
      { name: 'plan.pdf', url: 'data:application/pdf;base64,JVBERi0=', type: 'application/pdf', size: 5 },
    ] },
  ];
  return agenda;
}

const lightbox = (page: Page) => page.locator('.image-lightbox');

test.describe('FlashAgenda - Enlarge images in the presentation', () => {
  test('tapping an image opens it large; arrows page through; Escape closes', async ({ page }) => {
    await setup(page, imageAgenda());
    await page.goto(`/agenda/${AGENDA_ID}`);
    await expect(page.locator('.live-meeting-dialog h2')).toHaveText('Erster Punkt');

    await expect(page.locator('[data-testid^="item-image-"]')).toHaveCount(2);
    const first = page.getByTestId('item-image-0');
    await first.scrollIntoViewIfNeeded();
    await first.click();

    await expect(lightbox(page)).toBeVisible();
    await expect(page.getByTestId('lightbox-title')).toHaveText('Bild 1 von 2');
    await expect(page.getByTestId('lightbox-image')).toHaveAttribute('src', RED);
    // Larger than the thumbnail (measured once the opening animation is done)
    const small = (await first.boundingBox())!;
    await expect.poll(async () => {
      const big = (await page.getByTestId('lightbox-image').boundingBox())!;
      return big.width * big.height;
    }).toBeGreaterThan(small.width * small.height * 1.3);

    await page.getByTestId('lightbox-next').click();
    await expect(page.getByTestId('lightbox-title')).toHaveText('Bild 2 von 2');
    await expect(page.getByTestId('lightbox-image')).toHaveAttribute('src', BLUE);
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('lightbox-title')).toHaveText('Bild 1 von 2');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('lightbox-title')).toHaveText('Bild 2 von 2');

    await page.keyboard.press('Escape');
    await expect(lightbox(page)).toHaveCount(0);
    // The presentation stays open
    await expect(page.locator('.live-meeting-dialog')).toBeVisible();
    await expect(page.locator('.live-meeting-dialog h2')).toHaveText('Erster Punkt');
  });

  test('the close button ends the view; image attachments in comments enlarge too', async ({ page }) => {
    await setup(page, imageAgenda());
    await page.goto(`/agenda/${AGENDA_ID}`);

    const attachment = page.getByTestId('comment-image-attachment');
    await attachment.scrollIntoViewIfNeeded();
    await expect(attachment).toHaveCount(1);
    await attachment.click();
    await expect(lightbox(page)).toBeVisible();
    await expect(page.getByTestId('lightbox-title')).toHaveText('Bildansicht');
    await expect(page.getByTestId('lightbox-image')).toHaveAttribute('src', GREEN_PNG);
    await expect(page.getByTestId('lightbox-next')).toHaveCount(0);

    await lightbox(page).locator('.p-dialog-header-close').click();
    await expect(lightbox(page)).toHaveCount(0);
    await expect(page.locator('.live-meeting-dialog')).toBeVisible();

    // Non-image attachments stay links
    await expect(page.locator('.live-meeting-dialog a', { hasText: 'plan.pdf' })).toBeVisible();
  });
});
