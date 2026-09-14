import { test, expect } from '@playwright/test';

for (const timezoneId of ['America/Argentina/Buenos_Aires', 'Asia/Tokyo', 'America/Los_Angeles']) {
  test(`horario del comercio independiente del cliente en ${timezoneId}`, async ({ browser }) => {
    const context = await browser.newContext({ timezoneId });
    const page = await context.newPage();
    await page.goto('http://127.0.0.1:4173/');
    const result = await page.evaluate(async () => {
      const { isMenuItemAvailableNow } = await import('/src/lib/itemAvailability.js');
      const { commerceZone } = await import('/src/lib/commerceTime.js');
      const item = { horarios: [{ dia: 'lunes', hora: '09:00 10:00' }] };
      const now = new Date('2026-09-14T12:30:00Z');
      return [isMenuItemAvailableNow(item, { now }), isMenuItemAvailableNow(item, { now, timeZone: commerceZone({ pais: 'PE' }) })];
    });
    expect(result).toEqual([true, false]);
    await context.close();
  });
}
