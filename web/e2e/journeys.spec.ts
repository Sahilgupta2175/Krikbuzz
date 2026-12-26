import { expect, test, type Page } from '@playwright/test';

/** Makes a new account from the page a visitor was sent to, and comes back to where they were */
async function signUp(page: Page, name: string) {
  await page.getByRole('link', { name: 'Create an account' }).click();
  await expect(page.getByRole('heading', { name: 'Create your account' })).toBeVisible();
  await page.getByLabel('Name', { exact: true }).fill(name);
  await page.getByLabel('Email').fill(`${name.toLowerCase()}-${Date.now()}@test.local`);
  await page.getByLabel('Password', { exact: true }).fill('browser-tests');
  await page.getByRole('button', { name: 'Create account' }).click();
}

test('a visitor follows the live match', async ({ page }) => {
  const problems: string[] = [];
  page.on('pageerror', (e) => problems.push(e.message));
  page.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  await page.goto('/');
  await page.getByRole('main').getByRole('link', { name: /match/i }).first().click();
  await expect(page).toHaveURL(/\/match\//);

  // the title holds the score, so it changes with the balls that arrive
  await expect(page).toHaveTitle(/\d+\/\d+/);
  const before = await page.title();
  await expect(page).not.toHaveTitle(before, { timeout: 30_000 });
  expect(problems).toEqual([]);
});

test('a fan makes an account and predicts the next over', async ({ page }) => {
  await page.goto('/match/demo?tab=predict');
  const answer = page.getByRole('main').getByRole('button', { name: /6–10/ }).or(page.getByRole('radio', { name: /6–10/ })).first();
  await answer.click(); // a visitor is sent to log in, and back
  await signUp(page, 'Priya');
  await expect(page).toHaveURL(/\/match\/demo\?tab=predict/);
  await answer.click();
  await expect(page.getByText(/Locked in: 6–10/).first()).toBeVisible();

  await page.reload();
  await expect(page.getByRole('link', { name: /^Over \d+ you said 6–10/ })).toBeVisible(); // it is in the database, not only on the page
});

test('a fan signs in with MyAuth and comes back to where they were', async ({ page }) => {
  await page.goto('/match/demo?tab=chat');
  await page.getByRole('link', { name: 'Log in to chat' }).click();
  await page.getByRole('button', { name: 'Sign in with MyAuth' }).click();
  await expect(page).toHaveURL(/\/match\/demo\?tab=chat$/); // and no code is left in the address
  await expect(page.getByRole('button', { name: /Account.*Riya/ })).toBeVisible();
  await expect(page.getByRole('textbox', { name: /message/i })).toBeVisible();
});

test('a fan chats, and is told to wait when it is too much', async ({ page, browser }) => {
  await page.goto('/match/demo?tab=chat');
  await page.getByRole('link', { name: 'Log in to chat' }).click();
  await signUp(page, 'Arjun');
  const other = await browser.newPage();
  await other.goto('/match/demo?tab=chat');

  const run = Date.now(); // the messages of an earlier run are still there
  const text = `Great over ${run}`;
  const box = page.getByRole('textbox', { name: /message/i });
  await box.fill(text);
  await box.press('Enter');
  await expect(other.getByText(text)).toBeVisible(); // everybody else sees it, without a reload

  for (let i = 0; i < 6 && !(await page.getByRole('button', { name: /^Wait \d+s$/ }).isVisible()); i++) {
    await box.fill(`Again ${run} ${i}`);
    await box.press('Enter');
    await expect(page.getByText(`Again ${run} ${i}`).or(page.getByText('You are sending messages too fast.'))).toBeVisible();
  }
  await expect(page.getByText('You are sending messages too fast.')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Wait \d+s$/ })).toBeDisabled();
  await expect(box).toHaveValue(/Again/); // the message that was refused is not lost
});
