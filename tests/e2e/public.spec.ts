import { expect, test } from '@playwright/test';

test('marketing demo toggles between rankings and earnings trend', async ({
  page,
}) => {
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Make money. Make it competitive.' }),
  ).toBeVisible();
  const preview = page.getByLabel('Interactive product preview with demo data');
  await expect(preview.getByText('Alex Morgan')).toBeVisible();
  await preview.getByRole('button', { name: 'Earnings trend' }).click();
  await expect(preview.getByLabel('Recorded income over time')).toBeVisible();
  await preview.getByRole('button', { name: 'Leaderboard' }).click();
  await expect(preview.getByText('$8,240', { exact: true })).toBeVisible();
  await page
    .getByText('Who can see my proof of payment?', { exact: true })
    .click();
  await expect(
    page.getByText('Your payment files are private.', { exact: false }),
  ).toBeVisible();
  await page.getByRole('link', { name: 'Explore the demo' }).click();
  await expect(
    page.getByRole('heading', { name: 'Welcome, Alex.' }),
  ).toBeVisible();
});

test('Wrapped supports keyboard navigation, mode switching, and PNG downloads', async ({
  page,
}) => {
  await page.goto('/demo?view=wrapped');
  await page.getByRole('button', { name: 'Full screen' }).click();
  await expect(
    page.getByRole('button', { name: 'Exit full screen' }),
  ).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(
    page.getByText('Eligible earnings', { exact: true }),
  ).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('button', { name: 'Full screen' })).toBeVisible();
  await expect(
    page.getByRole('checkbox', { name: 'My amounts' }),
  ).not.toBeChecked();
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download PNG' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe('wagearn-wrapped.png');
  await page.getByRole('button', { name: 'Competition', exact: true }).click();
  await expect(page.getByText('Participants', { exact: true })).toBeVisible();
});

test('the demo shows streak milestones and the separate earning days standings', async ({
  page,
}) => {
  await page.goto('/demo');
  await expect(
    page.getByRole('heading', { name: 'Your earning streak' }),
  ).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Streak milestones' }),
  ).toContainText('3-day streak, earned');
  await page.getByRole('link', { name: 'Compare earning days' }).click();
  const standings = page.getByRole('table', { name: 'Earning days standings' });
  await expect(
    standings.getByRole('row', { name: /#1 Sam Rivera/ }),
  ).toBeVisible();
  await expect(
    standings.getByRole('row', { name: /#2 Alex Morgan You/ }),
  ).toBeVisible();
  await expect(
    standings.getByRole('row', { name: /#2 Jordan Lee/ }),
  ).toBeVisible();
});

test('mobile pages fit the viewport and the workspace menu works', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of [
    '/',
    '/demo',
    '/demo?view=ledger',
    '/demo?view=earning-days',
    '/demo?view=wrapped',
    '/login',
  ]) {
    await page.goto(route);
    await expect(page.locator('h1')).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBeLessThanOrEqual(390);
  }
  await page.goto('/demo');
  await page.getByRole('button', { name: 'Open navigation' }).click();
  await page
    .getByRole('navigation', { name: 'Workspace navigation' })
    .getByRole('link', { name: 'Ledger' })
    .click();
  await expect(
    page.getByRole('heading', { name: 'Personal ledger' }),
  ).toBeVisible();
});

test('the private workspace and data endpoints require a session', async ({
  page,
  request,
}) => {
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);
  await expect(
    page.getByRole('heading', { name: 'Welcome back.' }),
  ).toBeVisible();
  expect((await request.get('/api/ledger/export')).status()).toBe(401);
  expect(
    (
      await request.get('/api/proofs/00000000-0000-4000-8000-000000000005')
    ).status(),
  ).toBe(404);
  expect((await request.get('/api/maintenance')).status()).toBe(404);
});
