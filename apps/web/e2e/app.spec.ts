import { expect, test, type Page } from '@playwright/test';

const API = 'http://127.0.0.1:4000';

/** These tests replace the sample chats only. Chats you imported yourself are left alone. */
async function openWithSamples(page: Page) {
  await page.request.post(`${API}/chats/samples`);
  const queued = async () => {
    const cases = (await (await page.request.get(`${API}/cases`)).json()) as { state: string }[];
    return cases.filter((item) => item.state === 'queued').length;
  };
  await expect.poll(queued, { timeout: 30_000 }).toBe(0);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('your attention');
}

test('shows broken promises first, with proof', async ({ page }) => {
  await openWithSamples(page);
  const first = page.getByRole('list', { name: 'Cases' }).getByRole('listitem').first();
  await expect(first).toContainText('Broken');
  await first.getByRole('button').click();
  await expect(first.getByRole('heading', { name: 'Shop records' })).toBeVisible();
  await expect(first.locator('mark')).toBeVisible();
});

test('filters by verdict and by search', async ({ page }) => {
  await openWithSamples(page);
  const rows = page.getByRole('list', { name: 'Cases' }).locator(':scope > li');
  const filters = page.getByRole('region', { name: 'Filter by verdict' });
  const group = filters.getByRole('button', { name: /Paid too much/ });
  const count = parseInt(await group.innerText(), 10);
  await group.click();
  await expect(rows).toHaveCount(count);

  await page.getByRole('searchbox').fill('nothing matches this');
  await expect(page.getByText(/No chats match/)).toBeVisible();
});

test('marks a case as handled and undoes it', async ({ page }) => {
  await openWithSamples(page);
  const heading = page.getByRole('heading', { level: 1 });
  const before = parseInt(await heading.innerText(), 10);
  await page.getByRole('list', { name: 'Cases' }).getByRole('button').first().click();
  await page.getByRole('button', { name: 'Mark as handled' }).click();
  await expect(heading).toContainText(`${before - 1} promise`);
  await page.getByRole('button', { name: 'Undo' }).click();
  await expect(heading).toContainText(`${before} promise`);
});

test('explains an import file that is not valid', async ({ page }) => {
  await openWithSamples(page);
  const input = page.getByLabel('JSON file with chats');
  await input.setInputFiles({
    name: 'a.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{'),
  });
  await expect(page.getByText('This file is not valid JSON.')).toBeVisible();
  await input.setInputFiles({
    name: 'b.json',
    mimeType: 'application/json',
    buffer: Buffer.from('{"chats":[{"id":"x"}]}'),
  });
  await expect(page.getByText(/chats\.0\.orderNumber/)).toBeVisible();
});

test('checks one chat', async ({ page }) => {
  await page.goto('/try');
  const result = page.getByRole('region', { name: 'Result' });
  await page.getByRole('button', { name: 'Check this chat' }).click();
  await expect(result).toContainText('Broken');
  await page.getByLabel(/Refund really sent/).fill('40');
  await page.getByRole('button', { name: 'Check this chat' }).click();
  await expect(result).toContainText('Kept');
});

test('writes the settings for Ollama', async ({ page }) => {
  await page.goto('/setup');
  await expect(page.getByText('Connected.', { exact: true })).toBeVisible();
  await page.getByLabel(/Ollama on your computer/).check();
  await expect(page.locator('pre')).toContainText('AI_PROVIDER=ollama');
});

test('nothing overflows on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await openWithSamples(page);
  for (const path of ['/', '/try', '/setup']) {
    await page.goto(path);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    const extra = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(extra, path).toBe(0);
  }
});
