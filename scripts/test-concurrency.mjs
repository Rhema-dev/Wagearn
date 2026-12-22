import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { bootstrapSql, migrationSources } from './database.mjs';

const url = new URL(
  process.env.WAGEARN_RACE_DB_URL || 'postgresql://localhost/',
);
if (
  !['127.0.0.1', 'localhost'].includes(url.hostname) ||
  url.pathname !== '/wagearn_race'
) {
  throw new Error(
    'Set WAGEARN_RACE_DB_URL to a fresh local PostgreSQL database named wagearn_race.',
  );
}

function psql(statement) {
  return new Promise((resolve, reject) => {
    const process = spawn(
      'psql',
      ['-X', '-A', '-t', '-q', '-v', 'ON_ERROR_STOP=1', '-d', url.toString()],
      { stdio: 'pipe' },
    );
    let stdout = '',
      stderr = '';
    process.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    process.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    process.on('error', reject);
    process.on('close', (code) =>
      code === 0 ? resolve(stdout.trim()) : reject(new Error(stderr.trim())),
    );
    process.stdin.on('error', reject);
    process.stdin.end(statement);
  });
}

const people = ['01', '02', '03', '04'].map(
  (suffix) => `10000000-0000-4000-8000-0000000000${suffix}`,
);
const [owner, bob, carol, referee] = people;
const as = (id, query) =>
  `set role authenticated; set request.jwt.claim.sub='${id}'; ${query};`;
const uuid = (value) => {
  assert.match(value, /^[a-f0-9-]{36}$/);
  return value;
};
const hex = (value) => {
  assert.match(value, /^[a-f0-9]{64}$/);
  return value;
};

if ((await psql("select to_regclass('public.competitions') is null;")) !== 't')
  throw new Error('Use an empty isolated database for the concurrency test.');
await psql(bootstrapSql);
for (const { sql } of await migrationSources()) await psql(sql);
for (const [index, id] of people.entries()) {
  await psql(
    `insert into auth.users(id) values('${id}'); insert into public.profiles(id,username,display_name,onboarding_completed) values('${id}','race_${index}','Race fixture ${index}',true);`,
  );
}
const cid = uuid(
  await psql(
    as(
      owner,
      `select public.save_competition(jsonb_build_object('name','Concurrent approvals','competition_type','duel',
  'starts_at',now()+interval '1 hour','ends_at',now()+interval '2 hours','timezone','UTC','base_currency','USD','scoring_type','gross','grace_hours',1,
  'eligible_expense_categories','[]'::jsonb,'allowed_income_categories','["freelance"]'::jsonb,'proof_required',false,'refund_policy',true,'sharing_policy','aggregate','verification_mode','verified'))`,
    ),
  ),
);
const token = hex(
  await psql(as(owner, `select public.create_invitation('${cid}')`)),
);
const judge = hex(
  await psql(
    as(owner, `select public.create_invitation('${cid}','race_3',true)`),
  ),
);
await psql(as(referee, `select public.accept_invitation('${judge}',null,1)`));
await psql(as(owner, `select public.publish_competition('${cid}')`));

const joiners = [bob, carol];
const racers = await Promise.allSettled(
  joiners.map((person) =>
    psql(
      as(
        person,
        `begin; select public.accept_invitation('${token}',null,1); select pg_sleep(.25); commit`,
      ),
    ),
  ),
);
assert.equal(racers.filter((r) => r.status === 'fulfilled').length, 1);
assert.match(
  racers.find((r) => r.status === 'rejected').reason.message,
  /closed|full/i,
);
const winner = joiners[racers.findIndex((r) => r.status === 'fulfilled')];
assert.equal(
  await psql(
    `select use_count from public.invitations where token_hash=extensions.digest('${token}','sha256');`,
  ),
  '1',
);
console.log(
  '✓ Concurrent invitation redemption grants the final place exactly once',
);

await psql(
  `update public.competitions set starts_at=now()-interval '2 hours' where id='${cid}';`,
);
const tx = uuid(
  await psql(
    as(
      owner,
      `select public.save_transaction(jsonb_build_object('title','Fixture payment','transaction_type','income','amount_minor',10000,'currency','USD','category','Freelance','occurred_at',now()-interval '1 hour'))`,
    ),
  ),
);
const submission = uuid(
  await psql(
    as(owner, `select public.submit_transaction('${cid}','${tx}','{}'::jsonb)`),
  ),
);
const approvals = await Promise.allSettled(
  [winner, referee].map((person) =>
    psql(
      as(
        person,
        `begin; select public.review_submission('${submission}','approve'); select pg_sleep(.25); commit`,
      ),
    ),
  ),
);
assert.equal(approvals.filter((r) => r.status === 'fulfilled').length, 1);
assert.match(
  approvals.find((r) => r.status === 'rejected').reason.message,
  /already been reviewed/i,
);
assert.equal(
  await psql(
    `select count(*) from public.submission_reviews where submission_id='${submission}';`,
  ),
  '1',
);
console.log(
  '✓ Concurrent independent reviewers record one approval and one contribution',
);

await psql(
  `update public.competitions set ends_at=now()-interval '30 minutes',submission_deadline=now()-interval '15 minutes',review_deadline=now()-interval '1 minute' where id='${cid}';`,
);
await Promise.all([
  psql(
    `begin; select private.finalize_competition('${cid}'); select pg_sleep(.25); commit;`,
  ),
  psql(`select private.finalize_competition('${cid}');`),
]);
assert.equal(
  await psql(
    `select count(*) from public.leaderboard_snapshots where competition_id='${cid}' and is_final;`,
  ),
  '2',
);
assert.equal(
  await psql(
    `select count(*) from public.wrapped_reports where competition_id='${cid}';`,
  ),
  '3',
);
assert.equal(
  await psql(
    `select score_amount_minor from public.leaderboard_snapshots where competition_id='${cid}' and user_id='${owner}' and is_final;`,
  ),
  '10000',
);
console.log(
  '✓ Concurrent finalization preserves one authoritative set of standings and Wrapped reports',
);
