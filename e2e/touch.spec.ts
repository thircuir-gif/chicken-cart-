import { test, expect, devices } from '@playwright/test';

// iPhone sizes in Chromium (webkit isn't installed here): touch, mobile viewport, coarse pointer.
const phone = (name: 'iPhone 13' | 'iPhone 13 landscape') => {
  const d = devices[name];
  return { viewport: d.viewport, deviceScaleFactor: 1, isMobile: true, hasTouch: true, userAgent: d.userAgent };
};

test.describe('phone, landscape', () => {
  test.use(phone('iPhone 13 landscape'));
  test('tap through to a race and steer with the touch buttons', async ({ page }) => {
    test.setTimeout(300_000);
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto('?quality=low&lang=en');
    await page.locator('.cc-title').waitFor({ timeout: 60_000 });
    await expect(page.locator('.cc-rotate')).toBeHidden();
    await page.locator('.cc-title').tap();
    const two = page.getByRole('button', { name: /2 Players/ });
    await expect(two).toBeDisabled();
    await expect(two).toContainText('One player per phone');
    await page.getByRole('button', { name: '1 Player' }).tap();
    await page.getByRole('button', { name: /Single Race/ }).tap();
    await page.getByRole('button', { name: /Vegetable Garden/ }).tap();
    await page.getByRole('button', { name: /Henrietta/ }).tap();
    await page.waitForFunction(() => (window as any).__cc?.sim?.race?.phase === 'racing', null, { timeout: 90_000 });
    await expect(page.locator('.cc-touch')).toBeVisible();
    expect(await page.evaluate(() => (window as any).__cc.view.quality)).toBe('low');
    // auto-gas: the kart moves without touching anything
    await page.waitForFunction(() => (window as any).__cc.sim.race.racers[0].kart.speed > 100, null, { timeout: 30_000 });
    const h0 = await page.evaluate(() => (window as any).__cc.sim.race.racers[0].kart.heading);
    const right = page.locator('[data-k="right"]');
    await right.dispatchEvent('pointerdown', { pointerId: 7 });
    await page.waitForFunction((h0) => Math.abs((window as any).__cc.sim.race.racers[0].kart.heading - h0) > 0.3, h0, { timeout: 30_000 });
    await right.dispatchEvent('pointerup', { pointerId: 7 });
    await page.screenshot({ path: 'e2e/shots/phone-race.png' });
    // pause button
    await page.locator('[data-k="pause"]').dispatchEvent('pointerdown', { pointerId: 8 });
    await expect(page.getByRole('button', { name: 'Resume' })).toBeVisible({ timeout: 10_000 });
    expect(errors).toEqual([]);
  });
});

test.describe('phone, upright', () => {
  test.use(phone('iPhone 13'));
  test('asks to turn the phone sideways', async ({ page }) => {
    await page.goto('?quality=low&lang=en');
    await page.locator('.cc-title').waitFor({ timeout: 60_000 });
    await expect(page.locator('.cc-rotate')).toBeVisible();
    await expect(page.locator('.cc-rotate')).toContainText('Turn your phone sideways');
  });
});
