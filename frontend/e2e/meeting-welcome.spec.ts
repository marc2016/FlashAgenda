import { test, expect, type Page } from '@playwright/test';

// Every presentation opens with a fixed welcome step before the roll call:
// welcome, when we start, where we are, the weather there.
const AGENDA_ID = 'welcome-agenda-707';
const ME = { id: 'user-1', _id: 'user-1', name: 'Max Mustermann', securityCode: '1111', secretGuid: '550e8400-e29b-41d4-a716-446655440001', isRegistered: true };

const WEATHER = {
  current: { temperature_2m: 18.4, apparent_temperature: 16.6, weather_code: 2, wind_speed_10m: 12.2, is_day: 1 },
};

interface Options {
  location?: any;
  weather?: 'ok' | 'error';
}

async function setup(page: Page, { location, weather = 'ok' }: Options = {}) {
  const startIso = new Date(Date.now() - 60 * 1000).toISOString();
  let agenda: any = {
    _id: AGENDA_ID,
    title: 'Vereinsabend Dezember',
    date: startIso,
    isArchived: false,
    createdBy: 'user-1',
    location,
    items: [
      { _id: 'i1', title: 'Kassenbericht', createdBy: 'user-1', author: 'Max Mustermann', upvotes: [] },
      { _id: 'i2', title: 'Weihnachtsfeier', createdBy: 'user-2', author: 'Anna Schmidt', upvotes: [] },
    ],
    attendees: [
      { id: 'user-1', name: 'Max Mustermann', cardColor: '#0a4b7c', attendanceStatus: 'unconfirmed' },
      { id: 'user-2', name: 'Anna Schmidt', cardColor: '#8b0000', attendanceStatus: 'unconfirmed' },
    ],
  };

  await page.route('**/api/**', async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes('/audits')) return route.fulfill({ status: 200, contentType: 'application/json', body: '[]' });
    if (url.includes('/user-agendas')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify([agenda]) });
    if (url.includes('/user-stats')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{"agendasCount":1,"totalItemsContributed":0}' });
    if (url.includes('/verify')) return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ success: true, user: ME }) });
    if (req.method() === 'PUT') agenda = { ...agenda, ...(req.postDataJSON() || {}) };
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(agenda) });
  });

  const weatherRequests: string[] = [];
  await page.route('https://api.open-meteo.com/**', async (route) => {
    weatherRequests.push(route.request().url());
    if (weather === 'error') return route.fulfill({ status: 503, body: 'down' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(WEATHER) });
  });
  // Map tiles are not needed for the checks
  await page.route('https://*.tile.openstreetmap.org/**', (route) => route.abort());

  await page.addInitScript(([me, id]) => {
    localStorage.setItem('flashagenda_pwa_banner_dismissed', 'true');
    localStorage.setItem('flashagenda_last_user', JSON.stringify(me));
    localStorage.setItem(`flashagenda_${id}_user`, JSON.stringify(me));
  }, [ME, AGENDA_ID] as const);

  await page.goto(`/agenda/${AGENDA_ID}`);
  const start = page.getByTestId('start-live-meeting-btn');
  await start.scrollIntoViewIfNeeded();
  await start.click();
  const welcome = page.getByTestId('meeting-welcome');
  await expect(welcome).toBeVisible();

  const expectedTime = await page.evaluate((iso) => {
    const d = new Date(iso);
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')} Uhr`;
  }, startIso);
  return { welcome, weatherRequests, expectedTime };
}

const LOCATION = { name: 'Vereinsheim, Lindenstraße 12, Köln', lat: 50.933312, lng: 6.950187 };

test.describe('FlashAgenda - Welcome step of the presentation', () => {
  test('opens with the welcome: start time, place with map, weather, then the roll call', async ({ page }) => {
    const { welcome, weatherRequests, expectedTime } = await setup(page, { location: LOCATION });

    await expect(welcome.getByTestId('welcome-greeting')).toHaveText('Herzlich willkommen!');
    await expect(welcome.locator('h1')).toHaveText('Vereinsabend Dezember');

    const start = welcome.getByTestId('welcome-start');
    await expect(start).toContainText(expectedTime);
    await expect(start).toContainText('Beginn');
    await expect(start).toContainText(/(Montag|Dienstag|Mittwoch|Donnerstag|Freitag|Samstag|Sonntag), \d{2}\.\d{2}\.\d{4}/);

    const place = welcome.getByTestId('welcome-location');
    await expect(place).toContainText('Vereinsheim, Lindenstraße 12, Köln');
    await expect(place).toContainText('Wo wir sind');
    await place.scrollIntoViewIfNeeded();
    await expect(place.locator('.leaflet-container')).toBeVisible();

    const weather = welcome.getByTestId('welcome-weather');
    await expect(weather).toContainText('18°C');
    await expect(weather).toContainText('Teilweise bewölkt');
    await expect(weather).toContainText('gefühlt 17°');
    await expect(weather).toContainText('Wind 12 km/h');

    // Only rounded coordinates leave the browser (dev mode may ask twice: React StrictMode)
    expect(weatherRequests.length).toBeGreaterThan(0);
    for (const request of weatherRequests) {
      const url = new URL(request);
      expect(url.searchParams.get('latitude')).toBe('50.93');
      expect(url.searchParams.get('longitude')).toBe('6.95');
      expect(request).not.toContain('Vereinsheim');
    }

    // Nothing overflows sideways on small screens
    const overflow = await page.evaluate(() => {
      const el = document.querySelector('[data-testid="meeting-welcome"]') as HTMLElement;
      return el.scrollWidth - el.clientWidth;
    });
    expect(overflow).toBeLessThanOrEqual(1);

    // The welcome comes before the roll call
    await welcome.getByTestId('start-rollcall-btn').click();
    await expect(page.locator('text=Person 1 von 2')).toBeVisible();
    await expect(page.getByTestId('meeting-welcome')).toHaveCount(0);
  });

  test('without the weather service the welcome still shows everything else', async ({ page }) => {
    const { welcome, weatherRequests } = await setup(page, { location: LOCATION, weather: 'error' });
    await expect.poll(() => weatherRequests.length).toBeGreaterThan(0);
    await expect(welcome.getByTestId('welcome-weather')).toHaveCount(0);
    await expect(welcome.getByTestId('welcome-weather-loading')).toHaveCount(0);
    await expect(welcome.getByTestId('welcome-location')).toBeVisible();
    await expect(welcome.getByTestId('welcome-start')).toBeVisible();
  });

  test('without a place there is no map and no weather request', async ({ page }) => {
    const { welcome, weatherRequests } = await setup(page);
    await expect(welcome.getByTestId('welcome-greeting')).toBeVisible();
    await expect(welcome.getByTestId('welcome-start')).toBeVisible();
    await expect(welcome.getByTestId('welcome-location')).toHaveCount(0);
    await expect(welcome.getByTestId('welcome-weather')).toHaveCount(0);
    expect(weatherRequests).toHaveLength(0);
  });
});
