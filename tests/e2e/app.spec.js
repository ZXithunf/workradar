import { test, expect } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.errors = errors;
  await page.goto('/');
  await page.evaluate(() => localStorage.clear());
  await page.reload();
});

test.afterEach(async ({ page }) => {
  expect(page.errors, 'no uncaught errors').toEqual([]);
});

test('dashboard shows the brief, stats and top work', async ({ page }) => {
  await expect(page.locator('.hero h1')).toContainText('Priya');
  await expect(page.locator('.brief-headline')).toContainText('Checkout fails');
  await expect(page.locator('.stat')).toHaveCount(4);
  await expect(page.locator('.toplist li').first()).toContainText('Checkout fails');
});

test('mark done from the feed, then undo', async ({ page }) => {
  await page.goto('/#/feed');
  const rows = page.locator('.row');
  const before = await rows.count();
  const first = await rows.first().locator('.row-title').innerText();
  await rows.first().hover();
  await rows.first().getByRole('button', { name: /mark done/i }).click();
  await expect(rows).toHaveCount(before - 1);
  await page.locator('.toast-undo').click();
  await expect(rows).toHaveCount(before);
  await expect(rows.first().locator('.row-title')).toHaveText(first);
});

test('search understands operators', async ({ page }) => {
  await page.goto('/#/search?q=p0%20from%3Ajira');
  await expect(page.locator('.chip-filter').first()).toBeVisible();
  const rows = page.locator('.row');
  await expect(rows.first()).toBeVisible();
  for (const t of await rows.locator('.sev').allInnerTexts()) expect(t).toBe('P0');
});

test('detail page explains the score', async ({ page }) => {
  await page.goto('/#/item/PAY-412');
  await expect(page.locator('.detail-head h1')).toContainText('Checkout fails');
  await expect(page.locator('.reasons li').first()).toContainText('P0 severity');
});

test('command palette opens with Ctrl+K and navigates', async ({ page }) => {
  await expect(page.locator('.hero h1')).toBeVisible();
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('Control+k');
  await page.locator('.palette-in input').fill('tls');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#\/item\/OPS-57/);
});

test('dark mode toggles and persists', async ({ page }) => {
  const html = page.locator('html');
  const start = await html.getAttribute('data-theme');
  await page.getByRole('button', { name: 'Toggle dark mode' }).click();
  await expect(html).not.toHaveAttribute('data-theme', start);
  const flipped = await html.getAttribute('data-theme');
  await page.reload();
  await expect(html).toHaveAttribute('data-theme', flipped);
});

test('live feed delivers an update', async ({ page }) => {
  await expect(page.locator('.live-pill')).toHaveClass(/is-on/);
  await expect(page.locator('.bell-n')).toBeVisible({ timeout: 15_000 });
  await expect(page.locator('.live-ticker')).toContainText(/approved|merged|alert/i);
});
