import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { createClient } from '@supabase/supabase-js';
import { expect, test, type Page } from '@playwright/test';

const enabled = process.env.WAGEARN_E2E_SUPABASE === '1';
const apiUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY ?? '';
const dbUrl = process.env.WAGEARN_TEST_DB_URL ?? '';

test('two accounts complete a challenge, review a proof, dispute an entry, and rematch', async ({
  browser,
}) => {
  test.skip(
    !enabled,
    'Set WAGEARN_E2E_SUPABASE=1 and configure an isolated local Supabase instance.',
  );
  test.setTimeout(150000);
  const api = new URL(apiUrl),
    pg = new URL(dbUrl);
  if (
    !['127.0.0.1', 'localhost'].includes(api.hostname) ||
    !['127.0.0.1', 'localhost'].includes(pg.hostname) ||
    !serviceKey
  )
    throw new Error(
      'This test requires localhost Supabase, its isolated PostgreSQL URL, and the local service key.',
    );
  const admin = createClient(apiUrl, serviceKey, {
    auth: { persistSession: false },
  });
  const sql = (statement: string) =>
    execFileSync(
      'psql',
      ['-X', '-v', 'ON_ERROR_STOP=1', '-d', dbUrl, '-c', statement],
      { stdio: 'pipe' },
    );
  const stamp = randomUUID().slice(0, 8);
  const password = `Wagearn-fixture-${stamp}!`;
  const aliceName = `alice_${stamp}`,
    bobName = `bob_${stamp}`;
  const aliceContext = await browser.newContext(),
    bobContext = await browser.newContext();
  const alice = await aliceContext.newPage(),
    bob = await bobContext.newPage();

  async function register(page: Page, username: string, display: string) {
    const email = `${username}@example.com`;
    await page.goto('/signup');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(
      page.getByText('Check your inbox', { exact: false }),
    ).toBeVisible();
    const { data, error } = await admin.auth.admin.listUsers({
      page: 1,
      perPage: 1000,
    });
    const user = data?.users.find((user) => user.email === email);
    if (error || !user)
      throw new Error('Local Auth did not create the test account.');
    const verification = await admin.auth.admin.updateUserById(user.id, {
      email_confirm: true,
    });
    if (verification.error) throw new Error(verification.error.message);
    await page.goto('/login?next=/competitions/new');
    await page.getByLabel('Email').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByRole('button', { name: 'Log in', exact: true }).click();
    await page.getByLabel('Display name').fill(display);
    await page.getByLabel('Username', { exact: false }).fill(username);
    await page.getByRole('button', { name: 'Create a challenge' }).click();
    await expect(
      page.getByRole('heading', { name: 'Create a challenge' }),
    ).toBeVisible();
  }

  try {
    await register(alice, aliceName, 'Alice Test');
    await register(bob, bobName, 'Bob Test');
    await alice.goto(`/friends?username=${bobName}`);
    await alice.getByRole('link', { name: 'Start a head-to-head' }).click();
    await expect(
      alice.getByRole('heading', { name: 'Create a head-to-head' }),
    ).toBeVisible();
    await alice.getByLabel('Challenge name').fill(`Fixture Challenge ${stamp}`);
    for (let step = 0; step < 6; step++)
      await alice
        .getByRole('button', { name: 'Continue', exact: true })
        .click();
    await alice.getByRole('button', { name: 'Publish challenge' }).click();
    await expect(alice).toHaveURL(
      new RegExp(
        `/competitions/[a-f0-9-]+/participants\\?opponent=${bobName}$`,
      ),
    );
    const challenge = /\/competitions\/([a-f0-9-]+)\/participants/.exec(
      alice.url(),
    )?.[1];
    if (!challenge || !/^[a-f0-9-]{36}$/.test(challenge))
      throw new Error('No local fixture challenge was created.');
    await expect(alice.getByLabel('Exact username')).toHaveValue(bobName);
    await alice.getByRole('button', { name: 'Create invitation' }).click();
    await expect(
      alice.getByText('Invitation sent to their Wagearn inbox.'),
    ).toBeVisible();
    await bob.goto('/notifications');
    await bob.getByRole('link', { name: 'You’re invited' }).click();
    await bob.getByRole('checkbox', { name: /I accept these rules/ }).check();
    await bob.getByRole('button', { name: 'Accept and join' }).click();
    await expect(bob).toHaveURL(new RegExp(`${challenge}$`));
    sql(
      `update public.competitions set starts_at=now()-interval '2 hours' where id='${challenge}'; select private.process_competition_lifecycle()`,
    );

    await alice.goto('/ledger/new');
    await alice.getByLabel('Title').fill('Fictional client payment');
    await alice.getByLabel('Amount', { exact: true }).fill('825.00');
    await alice.getByRole('button', { name: 'Save transaction' }).click();
    await expect(
      alice.getByRole('heading', { name: 'Fictional client payment' }),
    ).toBeVisible();
    const image = await sharp({
      create: { width: 24, height: 20, channels: 3, background: '#6aae60' },
    })
      .png()
      .toBuffer();
    await alice.getByLabel('Select evidence').setInputFiles({
      name: 'synthetic-payment.png',
      mimeType: 'image/png',
      buffer: image,
    });
    await alice.getByRole('button', { name: 'Upload evidence' }).click();
    await expect(
      alice.getByRole('link', { name: 'synthetic-payment.png' }),
    ).toBeVisible();
    await alice.getByRole('checkbox', { name: /I agree to share/ }).check();
    await alice.getByRole('button', { name: 'Submit to challenge' }).click();
    await expect(alice.getByText('Entry submitted.')).toBeVisible();

    await bob.goto(`/competitions/${challenge}/verification`);
    await expect(
      bob.getByRole('link', { name: 'synthetic-payment.png' }),
    ).toBeVisible();
    await bob.getByLabel('Review action').selectOption('approve');
    await bob.getByRole('button', { name: 'Record decision' }).click();
    await bob.goto(`/competitions/${challenge}/leaderboard`);
    await expect(
      bob
        .getByRole('table', { name: 'Leaderboard' })
        .getByText('$825.00')
        .first(),
    ).toBeVisible();
    await bob.getByRole('link', { name: 'Earning days', exact: true }).click();
    await expect(
      bob
        .getByRole('table', { name: 'Earning days standings' })
        .getByRole('row', { name: /#1 Alice Test/ }),
    ).toBeVisible();
    await bob.goto(`/competitions/${challenge}/verification`);
    await bob.getByLabel('Review action').selectOption('flag');
    await bob
      .getByLabel('Reason')
      .fill('Requesting a second look at the proof.');
    await bob.getByRole('button', { name: 'Record decision' }).click();
    await expect(bob.getByText('Open dispute')).toBeVisible();

    sql(
      `update public.competitions set ends_at=now()-interval '3 minutes',submission_deadline=now()-interval '2 minutes',review_deadline=now()-interval '1 minute' where id='${challenge}'; select private.process_competition_lifecycle()`,
    );
    await alice.goto(`/competitions/${challenge}/wrapped`);
    await expect(alice.getByText('The round in review')).toBeVisible();
    await alice.getByRole('button', { name: 'Create rematch draft' }).click();
    await expect(
      alice.getByRole('heading', { name: 'Publish draft' }),
    ).toBeVisible();
    expect(alice.url()).not.toContain(challenge);
  } finally {
    await Promise.all([aliceContext.close(), bobContext.close()]);
  }
});
