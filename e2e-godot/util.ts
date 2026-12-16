import { Page, expect } from '@playwright/test';

export type CCState = { scene: string; paused: boolean; lang: string; state?: number; speed?: number; steer?: number;
  throttle?: number; heading?: number; touch?: boolean; rotate?: boolean; results?: boolean };

/** Opens the game and collects page errors. */
export async function open(page: Page, query = ''): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error' && /SCRIPT ERROR/.test(m.text())) errors.push(m.text()); });
  await page.goto(query);
  return errors;
}

export async function state(page: Page): Promise<CCState | null> {
  return page.evaluate(() => (window as unknown as { ccState?: CCState }).ccState ?? null);
}

/** Waits until the game's published state matches `pred`. */
export async function waitFor(page: Page, pred: (s: CCState) => boolean, timeout = 120_000): Promise<CCState> {
  let last: CCState | null = null;
  await expect.poll(async () => { last = await state(page); return last !== null && pred(last); }, { timeout, intervals: [500] }).toBe(true);
  return last as unknown as CCState;
}
