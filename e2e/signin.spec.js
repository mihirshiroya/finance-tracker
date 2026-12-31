const { test, expect } = require('@playwright/test');
const { signUp, readCode } = require('./session');
const { randomUUID } = require('node:crypto');

test('verified sign-in, profile preferences, passkey and password recovery', async ({ page }) => {
  test.setTimeout(90000);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  await cdp.send('WebAuthn.addVirtualAuthenticator', { options: {
    protocol: 'ctap2', transport: 'internal', hasResidentKey: true,
    hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true,
  } });
  const button = name => page.getByRole('button', { name, exact: true });
  const { email } = await signUp(page);
  await page.goto('/settings');
  await page.getByLabel('Currency').selectOption('EUR');
  await page.getByLabel('Time zone').selectOption('Europe/Paris');
  await button('Save changes').click();
  await expect(page.getByText('Preferences saved.')).toBeVisible();
  await page.reload();
  await expect(page.getByLabel('Currency')).toHaveValue('EUR');
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.getByLabel('Passkey name').fill('Test device');
  await button('Add passkey').click();
  await expect(page.getByText('Test device', { exact: true })).toBeVisible();
  await button('Sign out').click();
  await button('Sign in with a passkey').click();
  await button('Remove').click();
  await expect(page.getByText('Test device', { exact: true })).toHaveCount(0);
  await button('Sign out all devices').click();
  await button('Forgot password?').click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await button('Send reset code').click();
  await expect(page.getByLabel('Verification code')).toBeVisible();
  await page.getByLabel('Verification code').fill(await readCode(page.request, email, /reset/i));
  const newPassword = randomUUID();
  await page.getByLabel('Password', { exact: true }).fill(newPassword);
  await button('Reset password').click();
  await expect(button('Sign in')).toBeVisible();
  await page.getByLabel('Password', { exact: true }).fill(newPassword);
  await button('Sign in').click();
  await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
});
