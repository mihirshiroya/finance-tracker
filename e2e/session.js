const { randomUUID } = require('node:crypto');
const { expect } = require('@playwright/test');

const mailbox = process.env.MAIL_URL || 'http://127.0.0.1:8025';

async function readCode(request, email, subject) {
  let mail;
  await expect.poll(async () => {
    const query = encodeURIComponent('to:' + email);
    const result = await request.get(mailbox + '/api/v1/search?query=' + query);
    const { messages } = await result.json();
    mail = messages.find(item => subject.test(item.Subject));
    return Boolean(mail);
  }, { timeout: 20000 }).toBe(true);
  const detail = await request.get(mailbox + '/api/v1/message/' + mail.ID);
  const { Text } = await detail.json();
  const match = Text.match(/[\w-]{32,}/);
  if (!match) throw Error('Missing email code');
  return match[0];
}

async function signUp(page) {
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  const button = name => page.getByRole('button', { name, exact: true });
  await page.goto('/');
  await button('Create account').click();
  await page.getByLabel('Email', { exact: true }).fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await button('Create account').click();
  await expect(page.getByRole('heading',{ name: 'Verify your email' })).toBeVisible();
  const code = await readCode(page.request, email, /verif/i);
  await page.getByLabel('Verification code').fill(code);
  await button('Verify email').click();
  await page.getByLabel('Password', { exact: true }).fill(password);
  await button('Sign in').click();
  await expect(page.getByRole('heading', { name: 'Overview', exact: true })).toBeVisible();
  return { email, password };
}

module.exports = { signUp, readCode };
