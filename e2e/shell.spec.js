const { test, expect } = require('@playwright/test');
const { signUp } = require('./session');

test('overview reaches the database through the same-origin API', async ({ page }) => {
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const response = page.waitForResponse(res => res.url().endsWith('/api/v1/status'));
  await signUp(page);
  expect(await (await response).json()).toEqual({ status: 'ok' });
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  await expect(page.getByText('Connected', { exact: true }).first()).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(errors).toEqual([]);
});
