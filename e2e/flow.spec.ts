import { test, expect, type Page } from '@playwright/test';

// ?fast=1: one lap, computer drives the humans, sim runs faster. quality=low keeps swiftshader quick.
const FAST = '?fast=1&quality=low&lang=en';

async function startSingleRace(page: Page) {
  await page.goto(FAST);
  await page.locator('.cc-title').waitFor({ timeout: 60_000 });
  await page.keyboard.press('Enter'); // title
  await page.getByRole('button', { name: '1 Player' }).click();
  await page.getByRole('button', { name: /Single Race/ }).click();
  await page.getByRole('button', { name: /Vegetable Garden/ }).click();
  await page.keyboard.press('Enter'); // P1 takes the highlighted chicken
  await page.waitForFunction(() => (window as any).__cc?.sim?.race?.phase === 'racing', null, { timeout: 60_000 });
}

test('full single race flow reaches results', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await startSingleRace(page);
  await expect(page.locator('.cc-results')).toBeVisible({ timeout: 240_000 });
  await expect(page.locator('.cc-results')).toContainText('Henrietta');
  await page.screenshot({ path: 'e2e/shots/results.png' });
  expect(errors).toEqual([]);
});

test('grand prix reaches podium after 3 races', async ({ page }) => {
  test.setTimeout(900_000);
  await page.goto(FAST);
  await page.locator('.cc-title').waitFor({ timeout: 60_000 });
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: '1 Player' }).click();
  await page.getByRole('button', { name: /Grand Prix/ }).click();
  await page.keyboard.press('Enter');
  for (let race = 1; race <= 3; race++) {
    await expect(page.locator('.cc-results')).toBeVisible({ timeout: 280_000 });
    await expect(page.locator('.cc-results')).toContainText(`Race ${race} of 3`);
    await page.getByRole('button', { name: race < 3 ? 'Next race' : 'To the podium!' }).click();
  }
  await expect(page.locator('.cc-podium')).toBeVisible({ timeout: 30_000 });
  await expect(page.locator('.cc-podium')).toContainText('golden egg');
  await page.waitForTimeout(1500);
  await page.screenshot({ path: 'e2e/shots/podium.png' });
});

test('auto-pause on hidden', async ({ page }) => {
  await startSingleRace(page);
  await page.evaluate(() => {
    Object.defineProperty(document, 'visibilityState', { value: 'hidden', configurable: true });
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await expect(page.locator('.cc-pause')).toBeVisible();
  const t1 = await page.evaluate(() => (window as any).__cc.sim.race.time);
  await page.waitForTimeout(1200);
  const t2 = await page.evaluate(() => (window as any).__cc.sim.race.time);
  expect(t2).toBe(t1);
});

test('language switch in pause updates HUD', async ({ page }) => {
  await startSingleRace(page);
  await page.keyboard.press('Escape');
  await expect(page.locator('.cc-pause')).toBeVisible();
  await page.getByRole('button', { name: '中文' }).click();
  await expect(page.locator('.cc-lap').first()).toContainText('圈');
  await expect(page.locator('.cc-pause')).toContainText('继续');
  await page.screenshot({ path: 'e2e/shots/pause-zh.png' });
});
