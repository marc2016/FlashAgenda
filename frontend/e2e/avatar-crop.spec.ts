import { test, expect, type Page } from '@playwright/test';

// Profile picture crop step: move and zoom the image before it is saved.
const AGENDA_ID = 'avatar-agenda-505';
const ME = { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', securityCode: '1234', secretGuid: '550e8400-e29b-41d4-a716-446655440000', isRegistered: true };

async function setup(page: Page) {
  let agenda: any = {
    _id: AGENDA_ID,
    title: 'Profilbild-Test',
    isArchived: false,
    createdBy: 'user-1',
    items: [],
    attendees: [
      { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', cardColor: '#0a4b7c', isRegistered: true },
      { id: 'user-2', _id: 'user-2', name: 'Anna Schmidt', cardColor: '#8b0000' }
    ]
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

  return { puts };
}

/** A 400×200 PNG: left half red, right half blue. */
async function makeTestImage(page: Page): Promise<Buffer> {
  const dataUrl = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 200;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = '#ff0000';
    ctx.fillRect(0, 0, 200, 200);
    ctx.fillStyle = '#0000ff';
    ctx.fillRect(200, 0, 200, 200);
    return c.toDataURL('image/png');
  });
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

/** Colour at a relative position of an image data URL, decoded in the browser. */
async function colorAt(page: Page, dataUrl: string, fx: number, fy: number) {
  return page.evaluate(async ([src, x, y]) => {
    const img = new Image();
    img.src = src as string;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d')!;
    ctx.drawImage(img, 0, 0);
    const [r, g, b] = ctx.getImageData(Math.floor(c.width * (x as number)), Math.floor(c.height * (y as number)), 1, 1).data;
    return { r, g, b, w: c.width, h: c.height };
  }, [dataUrl, fx, fy] as const);
}

async function openAvatarDialog(page: Page) {
  await page.goto(`/agenda/${AGENDA_ID}`);
  const camera = page.locator('button[title="Profilbild ändern"]').first();
  await camera.scrollIntoViewIfNeeded();
  await camera.click();
  const dialog = page.locator('.p-dialog', { hasText: 'Profilbild ändern' });
  await expect(dialog).toBeVisible();
  return dialog;
}

async function drag(page: Page, dx: number, dy: number) {
  const box = (await page.getByTestId('avatar-crop-area').boundingBox())!;
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + dx / 2, cy + dy / 2, { steps: 4 });
  await page.mouse.move(cx + dx, cy + dy, { steps: 4 });
  await page.mouse.up();
}

test.describe('FlashAgenda - Profile picture crop', () => {
  test('uploading opens the crop step; dragging chooses the visible part', async ({ page }) => {
    const { puts } = await setup(page);
    const dialog = await openAvatarDialog(page);

    await dialog.locator('#attendee-avatar-upload').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: await makeTestImage(page) });
    await expect(page.getByTestId('avatar-cropper')).toBeVisible();
    await expect(page.getByTestId('avatar-crop-image')).toBeVisible();

    // Move the image fully to the right → the left (red) half fills the circle
    await drag(page, 300, 0);
    await page.getByTestId('avatar-crop-apply').click();

    const preview = page.getByTestId('avatar-preview');
    await expect(preview).toBeVisible();
    const src = (await preview.getAttribute('src'))!;
    expect(src.startsWith('data:image/jpeg')).toBe(true);
    const center = await colorAt(page, src, 0.5, 0.5);
    expect(center.w).toBe(320);
    expect(center.h).toBe(320);
    expect(center.r).toBeGreaterThan(200);
    expect(center.b).toBeLessThan(60);

    await dialog.getByRole('button', { name: 'Speichern' }).click();
    await expect(dialog).toBeHidden();
    await expect.poll(() => puts.length).toBeGreaterThan(0);
    const me = puts.at(-1).attendees.find((a: any) => a.id === 'user-1');
    expect(me.avatarUrl).toBe(src);
  });

  test('dragging the other way shows the right part; zoom keeps a square result', async ({ page }) => {
    await setup(page);
    const dialog = await openAvatarDialog(page);
    await dialog.locator('#attendee-avatar-upload').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: await makeTestImage(page) });

    const image = page.getByTestId('avatar-crop-image');
    await expect(image).toBeVisible();
    const before = (await image.boundingBox())!;
    await page.getByTestId('avatar-crop-zoom').fill('2');
    await expect.poll(async () => (await image.boundingBox())!.width).toBeGreaterThan(before.width * 1.9);

    await drag(page, -400, 0);
    await page.getByTestId('avatar-crop-apply').click();
    const src = (await page.getByTestId('avatar-preview').getAttribute('src'))!;
    const center = await colorAt(page, src, 0.5, 0.5);
    expect(center.b).toBeGreaterThan(200);
    expect(center.r).toBeLessThan(60);
    expect(center.w).toBe(center.h);
  });

  test('cancelling the crop keeps the previous picture', async ({ page }) => {
    await setup(page);
    const dialog = await openAvatarDialog(page);
    await dialog.locator('#attendee-avatar-upload').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: await makeTestImage(page) });
    await expect(page.getByTestId('avatar-cropper')).toBeVisible();
    await dialog.getByRole('button', { name: 'Abbrechen' }).click();
    await expect(page.getByTestId('avatar-cropper')).toBeHidden();
    await expect(page.getByTestId('avatar-preview')).toHaveCount(0);
  });

  test('an existing picture can be re-cropped and moved with the keyboard', async ({ page }) => {
    await setup(page);
    const dialog = await openAvatarDialog(page);
    await dialog.locator('#attendee-avatar-upload').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: await makeTestImage(page) });
    await page.getByTestId('avatar-crop-apply').click();

    await page.getByTestId('avatar-adjust-crop-btn').click();
    const area = page.getByTestId('avatar-crop-area');
    const image = page.getByTestId('avatar-crop-image');
    await expect(image).toBeVisible();
    await area.focus();
    await page.keyboard.press('+');
    await page.keyboard.press('+');
    const start = (await image.boundingBox())!;
    await page.keyboard.press('ArrowLeft');
    await expect.poll(async () => (await image.boundingBox())!.x).toBeGreaterThan(start.x);
    await page.getByTestId('avatar-crop-apply').click();
    await expect(page.getByTestId('avatar-preview')).toBeVisible();
  });
});
