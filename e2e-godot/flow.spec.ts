import { test, expect } from '@playwright/test';
import { open, waitFor } from './util';

test('title → select → race → pause → quit', async ({ page }) => {
  const errors = await open(page);
  await waitFor(page, (s) => s.scene === 'title');
  await page.locator('canvas').focus();
  await page.keyboard.press('Enter');                    // 1 Player (focused)
  await waitFor(page, (s) => s.scene === 'select');
  await page.keyboard.press('Enter');                    // Race! (focused)
  await waitFor(page, (s) => s.scene === 'race' && s.state === 1, 180_000);
  await page.keyboard.down('ArrowUp');
  const racing = await waitFor(page, (s) => s.state === 2 && (s.speed ?? 0) > 5);
  expect(racing.throttle).toBe(1);
  await page.keyboard.up('ArrowUp');
  await page.keyboard.press('Escape');
  await waitFor(page, (s) => s.paused);
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowDown');   // Resume, Camera, Language → Quit
  await page.keyboard.press('Enter');
  await waitFor(page, (s) => s.scene === 'title' && !s.paused);
  expect(errors).toEqual([]);
});
