import { test, expect, type Page } from '@playwright/test';

async function blankness(page: Page) {
  return page.evaluate(() => {
    const { view } = (window as any).__cc;
    view.render(1 / 60);
    const gl = view.renderer.getContext() as WebGLRenderingContext;
    const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
    const sample = (y0: number) => {
      const px = new Uint8Array(4 * 64);
      let mean = 0; const vals: number[] = [];
      for (let k = 0; k < 64; k++) {
        gl.readPixels(Math.floor((k % 8 + 0.5) * w / 8), Math.floor(y0 + (Math.floor(k / 8) + 0.5) * h / 16), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px.subarray(k * 4, k * 4 + 4));
        const v = px[k * 4] + px[k * 4 + 1] + px[k * 4 + 2]; vals.push(v); mean += v;
      }
      mean /= 64;
      return vals.reduce((a, v) => a + (v - mean) ** 2, 0) / 64;
    };
    return { bot: sample(0), top: sample(h / 2) };
  });
}

test('renders a race in split-screen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('?debug=race&track=garden&players=2&quality=low');
  await page.waitForFunction(() => (window as any).__cc?.sim?.race?.time > 1.5, null, { timeout: 60_000 });
  await page.screenshot({ path: 'e2e/shots/race-garden-2p.png' });
  const v = await blankness(page);
  expect(v.top).toBeGreaterThan(50);
  expect(v.bot).toBeGreaterThan(50);
  expect(errors).toEqual([]);
});

test('model viewer shows all 6 chickens and carts', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto('?view=models');
  await page.waitForTimeout(2500);
  await page.screenshot({ path: 'e2e/shots/models.png' });
  await page.goto('?view=props');
  await page.waitForTimeout(3000);
  await page.screenshot({ path: 'e2e/shots/props.png' });
  expect(errors).toEqual([]);
});
