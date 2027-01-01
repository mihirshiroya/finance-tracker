const { test, expect } = require('@playwright/test');
const { signUp } = require('./session');

test('personal export and confirmed removal of a disposable account', async ({ page }) => {
  const {email, password} = await signUp(page);
  await page.goto('/settings');
  const button = name => page.getByRole('button', {name, exact: true});
  const download = page.waitForEvent('download');
  await button('Download my data').click();
  const file = await download;
  const content = await require('node:fs/promises').readFile(await file.path(), 'utf8');
  expect(content.includes(email)).toBe(true);
  expect(content).not.toMatch(/password_hash|session_id|credential_id/);
  expect((await page.request.get('/api/v1/operations')).status()).toBe(404);
  await button('Delete account').click();
  await page.getByLabel('Current password').fill(password);
  await page.getByLabel('Type DELETE to confirm').fill('DELETE');
  await button('Permanently delete my account').click();
  await expect(page.getByRole('heading',{name:'Sign in'})).toBeVisible();
  expect((await page.request.get('/api/v1/me')).status()).toBe(401);
});
