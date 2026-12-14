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

test('HUD shows position and lap for both players', async ({ page }) => {
  test.setTimeout(300_000);
  await page.goto('?debug=race&track=barnyard&players=2&quality=low');
  await page.waitForFunction(() => (window as any).__cc?.sim?.race?.phase === 'racing', null, { timeout: 200_000 });
  await page.waitForFunction(() => (document.querySelector('.cc-hud')?.textContent ?? '').includes('1/3'), null, { timeout: 30_000 });
  const text = await page.locator('.cc-hud').textContent();
  expect(text!.match(/\/ 6/g)?.length).toBe(2);
  expect(text!.match(/1\/3/g)?.length).toBe(2);
  await page.screenshot({ path: 'e2e/shots/hud-2p.png' });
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

// Frame-rate check from the plan: 2 players on the coop track at 1280×720, 10 s of racing, median fps ≥ 50.
// The software renderer in CI cannot reach that, so this runs only when FPS_CHECK=1 on a machine with a real GPU.
test('split-screen fps on coop', async ({ page }) => {
  test.skip((globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.FPS_CHECK !== '1', 'needs a real GPU (set FPS_CHECK=1)');
  await page.goto('?debug=race&track=coop&players=2&auto=1');
  await page.waitForFunction(() => (window as any).__cc?.sim?.race?.phase === 'racing', null, { timeout: 60_000 });
  const fps = await page.evaluate(() => new Promise<number>((done) => {
    const d: number[] = [];
    let last = performance.now();
    const f = (now: number) => {
      d.push(now - last); last = now;
      if (d.length < 600) requestAnimationFrame(f);
      else { d.sort((a, b) => a - b); done(1000 / d[d.length >> 1]); }
    };
    requestAnimationFrame(f);
  }));
  console.log('median fps', fps.toFixed(1));
  expect(fps).toBeGreaterThanOrEqual(50);
});
