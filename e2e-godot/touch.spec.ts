import { test, expect, devices, CDPSession } from '@playwright/test';
import { open, waitFor } from './util';

const iphone = devices['iPhone 13'];
test.use({ ...iphone, defaultBrowserType: 'chromium', browserName: 'chromium' });

async function touches(cdp: CDPSession, type: string, pts: { x: number; y: number }[]) {
  await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map((p, i) => ({ x: p.x, y: p.y, id: i })) });
}

test('landscape: two fingers steer and accelerate together', async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  const errors = await open(page, '?quick&touch=1');
  const s0 = await waitFor(page, (s) => s.scene === 'race' && s.touch === true && s.state === 1, 180_000);
  expect(s0.rotate).toBe(false);
  await waitFor(page, (s) => s.state === 2);
  const cdp = await page.context().newCDPSession(page);
  const r = 390 * 0.1, bottom = 390 - r * 1.45;
  const left = { x: r * 1.55, y: bottom }, gas = { x: 844 - r * 1.6, y: bottom };
  const h0 = (await waitFor(page, () => true)).heading ?? 0;
  await touches(cdp, 'touchStart', [left, gas]);
  const moving = await waitFor(page, (s) => (s.speed ?? 0) > 6 && (s.steer ?? 0) < -0.5 && (s.throttle ?? 0) > 0.5, 30_000);
  expect(moving.heading).not.toBeCloseTo(h0, 1);
  await touches(cdp, 'touchEnd', []);
  await waitFor(page, (s) => (s.throttle ?? 1) === 0 && (s.steer ?? 1) === 0);
  expect(errors).toEqual([]);
});

test('portrait asks to turn the phone', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const errors = await open(page, '?quick&touch=1');
  await waitFor(page, (s) => s.scene === 'race' && s.rotate === true, 180_000);
  expect(errors).toEqual([]);
});
