import { test } from '@playwright/test';
import { open, waitFor, state } from './util';

// Records the frame rate of a one-player race at 1280×720, medium quality (informational).
test('frame time at 1280×720 medium', async ({ page }) => {
  await open(page, '?quick&quality=1');
  await waitFor(page, (s) => s.scene === 'race' && s.state === 2, 180_000);
  await page.keyboard.down('ArrowUp');
  const fps: number[] = [];
  for (let i = 0; i < 10; i++) { await page.waitForTimeout(1000); fps.push((await state(page))?.fps ?? 0); }
  await page.keyboard.up('ArrowUp');
  const avg = fps.reduce((a, b) => a + b, 0) / fps.length;
  console.log(`PERF fps=${avg.toFixed(1)} frame=${(1000 / Math.max(avg, 0.1)).toFixed(1)}ms samples=${fps.join(',')}`);
});
